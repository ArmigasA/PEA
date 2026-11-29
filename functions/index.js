const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();
const auth = getAuth();
const DEVELOPER_UID = 'Jj7pIHpuqBNzaRT5i9FSoqRWTnD3';
const STANDARD_RANKS = ['Usuario', 'Estudiante', 'Profesor', 'Adulto', 'Padre'];

exports.syncPublicFollowCounts = onDocumentWritten('profileFollows/{followId}', async event => {
  const before = event.data?.before;
  const after = event.data?.after;
  if (!before || !after || before.exists === after.exists) return;
  const changed = after.exists ? after.data() : before.data();
  const followerUid = changed.followerUid;
  const targetUid = changed.targetUid;
  if (!followerUid || !targetUid || followerUid === targetUid) return;
  const active = after.exists;
  const eventTime = Timestamp.fromDate(new Date(event.time));
  const ledgerRef = db.doc(`profileFollowLedger/${event.params.followId}`);
  const followerRef = db.doc(`publicProfiles/${followerUid}`);
  const targetRef = db.doc(`publicProfiles/${targetUid}`);
  await db.runTransaction(async tx => {
    const [ledger, follower, target] = await Promise.all([tx.get(ledgerRef), tx.get(followerRef), tx.get(targetRef)]);
    const previous = ledger.exists ? ledger.data() : null;
    if (previous?.eventTime && previous.eventTime.toMillis() >= eventTime.toMillis()) return;
    if (Boolean(previous?.active) !== active) {
      const delta = active ? 1 : -1;
      if (follower.exists) tx.set(followerRef, { followingCount: Math.max(0, Number(follower.data().followingCount || 0) + delta) }, { merge: true });
      if (target.exists) tx.set(targetRef, { followersCount: Math.max(0, Number(target.data().followersCount || 0) + delta) }, { merge: true });
    }
    tx.set(ledgerRef, { followerUid, targetUid, active, eventTime, updatedAt: FieldValue.serverTimestamp() });
  });
});

exports.cleanupDeletedProfileFollows = onDocumentWritten('publicProfiles/{uid}', async event => {
  if (!event.data?.before?.exists || event.data?.after?.exists) return;
  const uid = event.params.uid;
  const [asFollower, asTarget] = await Promise.all([
    db.collection('profileFollows').where('followerUid', '==', uid).get(),
    db.collection('profileFollows').where('targetUid', '==', uid).get()
  ]);
  const refs = new Map([...asFollower.docs, ...asTarget.docs].map(item => [item.id, item.ref]));
  const list = [...refs.values()];
  for (let offset = 0; offset < list.length; offset += 450) {
    const batch = db.batch();
    list.slice(offset, offset + 450).forEach(ref => batch.delete(ref));
    await batch.commit();
  }
});

function requireDeveloper(request) {
  if (!request.auth || request.auth.uid !== DEVELOPER_UID || request.auth.token.firebase?.sign_in_provider === 'anonymous') {
    throw new HttpsError('permission-denied', 'Acceso reservado al Equipo de Desarrollo.');
  }
}

function requireRecentAuthentication(request) {
  const authTime = Number(request.auth?.token?.auth_time || 0);
  if (!authTime || Date.now() / 1000 - authTime > 300) {
    throw new HttpsError('failed-precondition', 'Vuelve a confirmar tu contraseña e inténtalo de nuevo.');
  }
}

exports.syncAdminUserDirectory = onDocumentWritten('publicProfiles/{uid}', async event => {
  const after = event.data?.after;
  if (!after?.exists) return;
  const uid = event.params.uid;
  const profile = after.data();
  let account;
  try { account = await auth.getUser(uid); } catch { return; }
  await syncDirectoryForUid(uid, profile, account);
});

// Allows a signed-in user to repair their own missing public ID without granting
// clients access to the administrative directory or its counter.
exports.ensureOwnPublicId = onCall(async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Inicia sesión para consultar tu identificador.');
  const uid = request.auth.uid;
  const profileRef = db.doc(`publicProfiles/${uid}`);
  const profileSnap = await profileRef.get();
  if (!profileSnap.exists) throw new HttpsError('not-found', 'Primero completa y guarda tu perfil.');
  const account = await auth.getUser(uid);
  await syncDirectoryForUid(uid, profileSnap.data(), account);
  const updated = await profileRef.get();
  return { publicId: updated.data()?.publicId || null };
});

exports.syncAdminUserEmail = onDocumentWritten('users/{uid}', async event => {
  const before = event.data?.before;
  const after = event.data?.after;
  if (!after?.exists || (before?.exists && before.data()?.email === after.data()?.email)) return;
  const uid = event.params.uid;
  const profile = await db.doc(`publicProfiles/${uid}`).get();
  if (!profile.exists) return;
  try { await syncDirectoryForUid(uid, profile.data(), await auth.getUser(uid)); } catch {}
});

exports.backfillAdminUserDirectory = onCall(async request => {
  requireDeveloper(request);
  let pageToken;
  let processed = 0;
  do {
    const page = await auth.listUsers(500, pageToken);
    for (const account of page.users) {
      const profileRef = db.doc(`publicProfiles/${account.uid}`);
      const profileSnap = await profileRef.get();
      if (!profileSnap.exists) continue;
      const directoryRef = db.doc(`adminUserDirectory/${account.uid}`);
      const existing = await directoryRef.get();
      if (existing.exists && existing.data().publicId) continue;
      await syncDirectoryForUid(account.uid, profileSnap.data(), account);
      processed += 1;
    }
    pageToken = page.pageToken;
  } while (pageToken);
  return { processed };
});

async function syncDirectoryForUid(uid, profile, account) {
  const directoryRef = db.doc(`adminUserDirectory/${uid}`);
  const counterRef = db.doc('systemCounters/publicUsers');
  const email = (account.email || '').toLowerCase();
  const publicId = await db.runTransaction(async tx => {
    const existing = await tx.get(directoryRef);
    const counter = await tx.get(counterRef);
    const id = existing.data()?.publicId || profile.publicId || `${String(Number(counter.data()?.next || 1)).padStart(4, '0')}-ID`;
    if (!existing.data()?.publicId && !profile.publicId) tx.set(counterRef, { next: Number(counter.data()?.next || 1) + 1, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(directoryRef, {
      uid, email, emailLower: email,
      visibleName: String(profile.visibleName || 'Sin nombre visible').slice(0, 50),
      rank: String(profile.rank || 'Usuario').slice(0, 40), publicId: id,
      bio: String(profile.bio || '').slice(0, 300),
      socialLinks: Array.isArray(profile.socialLinks) ? profile.socialLinks.slice(0, 3) : [],
      createdAt: existing.data()?.createdAt || (account.metadata.creationTime ? Timestamp.fromDate(new Date(account.metadata.creationTime)) : FieldValue.serverTimestamp()),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    return id;
  });
  if (profile.publicId !== publicId) await db.doc(`publicProfiles/${uid}`).set({ publicId, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
}

exports.scheduleAccountDeletion = onCall(async request => {
  requireDeveloper(request);
  requireRecentAuthentication(request);
  const targetUid = String(request.data?.targetUid || '');
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(targetUid) || targetUid === DEVELOPER_UID) throw new HttpsError('invalid-argument', 'La cuenta indicada no puede eliminarse.');
  await auth.getUser(targetUid);
  const ref = db.doc(`accountDeletionRequests/${targetUid}`);
  const executeAt = Timestamp.fromMillis(Date.now() + 5 * 60 * 1000);
  await db.runTransaction(async tx => {
    const current = await tx.get(ref);
    if (current.exists && current.data().status === 'pending') throw new HttpsError('already-exists', 'Ya existe una eliminación pendiente para esta cuenta.');
    tx.set(ref, { targetUid, requestedBy: request.auth.uid, status: 'pending', createdAt: FieldValue.serverTimestamp(), executeAt });
    tx.create(db.collection('systemAudit').doc(), { actorUid: request.auth.uid, action: 'schedule_account_deletion', targetUid, createdAt: FieldValue.serverTimestamp() });
  });
  return { executeAt: executeAt.toMillis() };
});

exports.cancelAccountDeletion = onCall(async request => {
  requireDeveloper(request);
  const targetUid = String(request.data?.targetUid || '');
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(targetUid) || targetUid === DEVELOPER_UID) throw new HttpsError('invalid-argument', 'La cuenta indicada no es válida.');
  const ref = db.doc(`accountDeletionRequests/${targetUid}`);
  await db.runTransaction(async tx => {
    const pending = await tx.get(ref);
    if (!pending.exists || pending.data().status !== 'pending') throw new HttpsError('failed-precondition', 'La eliminación ya no está pendiente.');
    tx.update(ref, { status: 'cancelled', cancelledAt: FieldValue.serverTimestamp(), cancelledBy: request.auth.uid });
    tx.create(db.collection('systemAudit').doc(), { actorUid: request.auth.uid, action: 'cancel_account_deletion', targetUid, createdAt: FieldValue.serverTimestamp() });
  });
  return { cancelled: true };
});

exports.processAccountDeletions = onSchedule('every 1 minutes', async () => {
  const due = await db.collection('accountDeletionRequests').where('status', '==', 'pending').where('executeAt', '<=', Timestamp.now()).limit(25).get();
  for (const requestDoc of due.docs) {
    const claimed = await db.runTransaction(async tx => {
      const current = await tx.get(requestDoc.ref);
      if (!current.exists || current.data().status !== 'pending' || current.data().executeAt.toMillis() > Date.now()) return false;
      tx.update(requestDoc.ref, { status: 'deleting', startedAt: FieldValue.serverTimestamp() });
      return true;
    });
    if (!claimed) continue;
    const uid = requestDoc.id;
    try {
      const [asStudent, asParent] = await Promise.all([
        db.collection('parentLinks').where('studentUid', '==', uid).get(),
        db.collection('parentLinks').where('parentUid', '==', uid).get()
      ]);
      const links = new Map([...asStudent.docs, ...asParent.docs].map(item => [item.id, item]));
      for (const item of links.values()) {
        const studentUid = item.data().studentUid;
        await item.ref.delete();
        const slot = db.doc(`parentLinkSlots/${studentUid}`);
        const slotSnap = await slot.get();
        if (slotSnap.exists && slotSnap.data().linkId === item.id) await slot.delete();
      }
      for (const contentId of ['update-1-27-11', 'update-1-28-11', 'news-project-pea']) {
        await db.recursiveDelete(db.doc(`votes/${contentId}/ballots/${uid}`));
      }
      await Promise.all([
        db.recursiveDelete(db.doc(`users/${uid}`)),
        db.recursiveDelete(db.doc(`publicProfiles/${uid}`)),
        db.doc(`adminRoles/${uid}`).delete().catch(() => {}),
        db.doc(`adminUserDirectory/${uid}`).delete().catch(() => {})
      ]);
      await auth.deleteUser(uid);
      await db.collection('systemAudit').add({ actorUid: requestDoc.data().requestedBy, action: 'delete_account', targetUid: uid, createdAt: FieldValue.serverTimestamp() });
      await requestDoc.ref.update({ status: 'completed', completedAt: FieldValue.serverTimestamp() });
    } catch (error) {
      await requestDoc.ref.update({ status: 'failed', failureCode: String(error.code || 'unknown').slice(0, 80), failedAt: FieldValue.serverTimestamp() });
    }
  }
});
