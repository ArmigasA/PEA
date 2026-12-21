import { auth, db, appCheck } from './firebase-config.js';
import { EmailAuthProvider, onAuthStateChanged, reauthenticateWithCredential } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getToken as getAppCheckToken } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js';
import {isAuthorizedDeveloper,OWNER_UID} from './developer-access.js';
import {normalizeEditorBlocks} from './editor-format.js';
import './system-test.js';

const DEV_UID = 'Jj7pIHpuqBNzaRT5i9FSoqRWTnD3';
const STANDARD_RANKS = ['Usuario','Estudiante','Profesor','Adulto'];
const functions = getFunctions();
const $ = id => document.getElementById(id);
const panels = [...document.querySelectorAll('[data-system-panel]')];
const workspace = $('system-workspace');
const guard = $('system-guard');
let actor = null;
let authorized = false;
let codeMode = false;
let currentPage = null;
let latestVotes = [];
let latestAudit = [];
let draftTimer;
let userSearchMode = 'uid';
let selectedUser = null;
let deletionTimer = null;

function announce(id, message, error = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('is-error', error);
}

function showPanel(name) {
  panels.forEach(button => button.setAttribute('aria-selected', String(button.dataset.systemPanel === name)));
  ['users', 'reports', 'votes', 'notifications', 'editor', 'test', 'security', 'bot'].forEach(id => { $(`system-${id}`).hidden = id !== name; });
}

function lock(message) {
  authorized = false;
  workspace.hidden = true;
  guard.hidden = false;
  announce('system-status', message, true);
}

onAuthStateChanged(auth, async current => {
  actor = current;
  if (!current || current.isAnonymous) {
    sessionStorage.removeItem('pea-system-unlocked');
    lock('Acceso reservado al Equipo de Desarrollo. Inicia sesión con tu cuenta autorizada.');
    return;
  }
  if (sessionStorage.getItem('pea-system-unlocked') !== 'true') {
    lock('Abre SYSTEM desde la insignia de tu perfil para iniciar la verificación de acceso.');
    return;
  }
  try {
    const profile = await getDoc(doc(db, 'publicProfiles', current.uid));
    const data = profile.data();
    if (!(await isAuthorizedDeveloper(current.uid)) || !profile.exists() || data.rank !== 'Equipo de Desarrollo' || data.developerBadge !== true) {
      lock('Esta cuenta no está autorizada para utilizar SYSTEM.');
      return;
    }
    authorized = true;
    guard.hidden = true;
    workspace.hidden = false;
    $('system-user-name').textContent = data.visibleName || current.displayName || 'Equipo de Desarrollo';
    showPanel('users');
    refreshGlobalMode();
  } catch (error) {
    lock(`No se pudieron verificar los permisos (${error.code || 'error'}).`);
  }
});

panels.forEach(button => button.addEventListener('click', () => {
  if (authorized) showPanel(button.dataset.systemPanel);
}));

$('load-profile-reports')?.addEventListener('click', async () => {
  if (!authorized) return;
  const button = $('load-profile-reports'), list = $('profile-report-list');
  button.disabled = true;
  list.replaceChildren(Object.assign(document.createElement('p'), { textContent: 'Consultando reportes…' }));
  try {
    const reports = await getDocs(query(collection(db, 'profileReports'), orderBy('createdAt', 'desc'), limit(100)));
    if (reports.empty) {
      list.replaceChildren(Object.assign(document.createElement('p'), { textContent: 'No hay reportes registrados.' }));
      announce('profile-reports-status', 'Consulta completada.');
      return;
    }
    const cards = await Promise.all(reports.docs.map(async reportDoc => {
      const item = reportDoc.data();
      const [reporter, target] = await Promise.all([
        getDoc(doc(db, 'publicProfiles', item.reporterUid)),
        getDoc(doc(db, 'publicProfiles', item.targetUid))
      ]);
      const article = document.createElement('article'); article.className = 'system-profile-report';
      const heading = document.createElement('h3'); heading.textContent = item.reason || 'Reporte'; article.append(heading);
      const summary = document.createElement('p'); summary.textContent = item.detail || 'Sin detalle adicional.'; article.append(summary);
      const meta = document.createElement('p'); meta.className = 'system-report-meta';
      meta.textContent = `Reportó: ${reporter.exists() ? reporter.data().visibleName : 'Perfil no disponible'} · Perfil señalado: ${target.exists() ? target.data().visibleName : 'Perfil no disponible'} · ${item.createdAt?.toDate?.().toLocaleString('es-AR') || 'Fecha no disponible'}`;
      article.append(meta);
      if (item.targetUid) {
        const link = document.createElement('a'); link.href = `perfil-publico/?uid=${encodeURIComponent(item.targetUid)}`; link.textContent = 'ABRIR PERFIL'; article.append(link);
      }
      const reporterUid = document.createElement('code'); reporterUid.textContent = `UID denunciante: ${item.reporterUid}`; article.append(reporterUid);
      return article;
    }));
    list.replaceChildren(...cards);
    announce('profile-reports-status', `${cards.length} reporte(s) cargado(s).`);
  } catch (error) {
    list.replaceChildren(Object.assign(document.createElement('p'), { textContent: `No se pudieron cargar los reportes. Código: ${error.code || 'error'}` }));
  } finally { button.disabled = false; }
});

$('run-security-check').addEventListener('click', async () => {
  if (!authorized || !actor) return;
  const result = $('security-results');
  result.replaceChildren(Object.assign(document.createElement('p'), { textContent: 'Revisando sesión y configuración local…' }));
  const lines = [
    `Autenticación Firebase: activa (${actor.providerData.map(item => item.providerId).join(', ') || 'proveedor no identificado'}).`,
    `Correo de la cuenta: ${actor.emailVerified ? 'verificado' : 'sin verificar o no aplicable'}.`,
    `Cuenta autorizada para SYSTEM: ${authorized ? 'sí' : 'no'}.`,
    `App Check configurado en este cliente: ${appCheck ? 'sí' : 'no; falta la clave pública de reCAPTCHA Enterprise en firebase-config.js'}.`
  ];
  if (appCheck) {
    try { await getAppCheckToken(appCheck, true); lines.push('Token App Check: obtenido. La aplicación forzosa del servicio se confirma aparte en Firebase Console.'); }
    catch (error) { lines.push(`Token App Check: error (${error.code || 'revisar registro de la aplicación'}).`); }
  }
  lines.push('Reglas Firestore publicadas: no verificable desde el navegador; confirmar en Firebase Console → Firestore → Rules.');
  result.replaceChildren(...lines.map(line => Object.assign(document.createElement('p'), { textContent: line })));
  try {
    const batch = writeBatch(db), audit = doc(collection(db, 'systemAudit'));
    batch.set(audit, makeAudit('security_review'));
    await batch.commit();
    announce('security-status', 'Revisión del navegador registrada en el historial.');
  } catch (error) { announce('security-status', `La revisión se completó, pero no se registró (${error.code || 'Rules'}).`, true); }
});

function csvDownload(filename, rows) {
  const csv = rows.map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function makeAudit(action, fields = {}) {
  return { actorUid: actor.uid, action, ...fields, createdAt: serverTimestamp() };
}

$('load-votes').addEventListener('click', async () => {
  if (!authorized) return;
  const survey = $('vote-survey').value;
  $('vote-results').replaceChildren(Object.assign(document.createElement('p'), { className: 'system-empty', textContent: 'Consultando votos…' }));
  try {
    const snap = await getDocs(collection(db, 'votes', survey, 'ballots'));
    const tally = { like: 0, neutral: 0, dislike: 0 };
    snap.forEach(item => {
      const ballot = item.data();
      if (Object.hasOwn(tally, ballot.choice)) tally[ballot.choice]++;
    });
    const labels = [['like', 'Me gusta'], ['neutral', 'Neutral'], ['dislike', 'No me gusta']];
    latestVotes = labels.filter(([key]) => survey === 'news-project-pea' || key !== 'neutral').map(([key, label]) => [label, tally[key]]);
    const box = $('vote-results');
    box.replaceChildren();
    const cards = document.createElement('div'); cards.className = 'vote-summary';
    labels.filter(([key]) => survey === 'news-project-pea' || key !== 'neutral').forEach(([key, label]) => {
      const card = document.createElement('article');
      const count = document.createElement('strong'); count.textContent = tally[key];
      const name = document.createElement('span'); name.textContent = label;
      const progress = document.createElement('progress'); progress.max = Math.max(snap.size, 1); progress.value = tally[key]; progress.setAttribute('aria-label', `${label}: ${tally[key]} votos`);
      const percent=snap.size?Math.round(tally[key]*100/snap.size):0;
      const header=document.createElement('div');header.className='vote-meter-heading';header.append(name,count);
      const caption=document.createElement('small');caption.textContent=percent+' % del total';
      card.dataset.choice=key;card.append(header,progress,caption);cards.append(card);
    });
    const total = document.createElement('p'); total.textContent = `Total de votos vigentes: ${snap.size}. Los votos se muestran agregados, sin correos ni nombres.`;
    cards.append(total); box.append(cards);
    $('export-votes').disabled = snap.empty;
    const batch = writeBatch(db);
    const audit = doc(collection(db, 'systemAudit'));
    batch.set(audit, makeAudit('read_votes', { contentId: survey }));
    await batch.commit();
  } catch (error) {
    announce('vote-results', `No se pudieron consultar los votos (${error.code || 'revisa Firestore Rules'}).`, true);
  }
});

$('export-votes').addEventListener('click', () => {
  if (!authorized || !latestVotes.length) return;
  csvDownload(`pea-votos-${$('vote-survey').value}.csv`, [['Opción', 'Cantidad'], ...latestVotes]);
});

function directoryRow(item) {
  const data = item.data();
  const row = document.createElement('article'); row.className = 'system-user-row';
  for (const value of [data.visibleName || data.displayName || data.email || 'Sin nombre visible', data.rank || 'Usuario']) {
    const cell = document.createElement('strong'); cell.textContent = value; row.append(cell);
  }
  const view = document.createElement('button'); view.type = 'button'; view.textContent = 'VER PERFIL'; view.addEventListener('click', () => showUser(item.id));
  const options = document.createElement('button'); options.type = 'button'; options.className = 'secondary-system-button'; options.textContent = 'MÁS OPCIONES'; options.addEventListener('click', async () => { await showUser(item.id); const menu = $('user-more-options'); menu.focus(); try { menu.showPicker?.(); } catch {} });
  row.append(view, options); return row;
}

async function showUser(uid) {
  if (!authorized) return;
  try {
    const [account, profile, deletion] = await Promise.all([getDoc(doc(db, 'users', uid)), getDoc(doc(db, 'publicProfiles', uid)), getDoc(doc(db, 'accountDeletionRequests', uid))]);
    if (!account.exists() && !profile.exists()) throw new Error('No se encontró el registro de esa cuenta.');
    const data = { ...(account.exists() ? account.data() : {}), ...(profile.exists() ? profile.data() : {}), deletion: deletion.exists() && deletion.data().status === 'pending' ? deletion.data() : null };
    selectedUser = { uid, ...data };
    $('target-name').textContent = data.visibleName || 'Sin nombre visible';
    $('target-rank').textContent = data.rank === 'GOB' ? 'Usuario' : data.rank || 'Usuario';
    $('target-bio').textContent = data.bio || 'Sin biografía.';
    $('target-uid-display').textContent = uid;
    $('view-user-profile').dataset.uid = uid;
    $('user-action-panel').hidden = true; $('user-action-panel').replaceChildren(); $('user-more-options').value = '';
    $('user-result').hidden = false;
    if (data.deletion) { $('user-more-options').value = 'delete'; $('user-action-panel').hidden = false; renderDeletionCountdown(data.deletion.executeAt.toMillis()); }
    announce('user-status', `Registro abierto${data.email ? ` · ${data.email}` : ''}.`);
  } catch (error) { $('user-result').hidden = true; announce('user-status', `No se pudo abrir el registro (${error.code || error.message || 'error'}).`, true); }
}

async function searchDirectory() {
  if (!authorized) return;
  const term = $('target-uid').value.trim();
  if (userSearchMode === 'list') {
    $('system-user-list').textContent = 'Cargando lista…';
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      const host = $('system-user-list'); host.replaceChildren();
      const heading = document.createElement('div'); heading.className = 'system-user-row system-user-row-heading';
      ['NOMBRE VISIBLE', 'RANGO', 'PERFIL', 'OPCIONES'].forEach(text => { const cell = document.createElement('span'); cell.textContent = text; heading.append(cell); }); host.append(heading);
      const rows = await Promise.all(snap.docs.map(async account => { const profile = await getDoc(doc(db, 'publicProfiles', account.id)); return { id: account.id, data: () => ({ ...account.data(), ...(profile.exists() ? profile.data() : {}) }) }; }));
      rows.sort((a,b)=>String(a.data().visibleName||a.data().displayName||a.data().email||'').localeCompare(String(b.data().visibleName||b.data().displayName||b.data().email||''),'es'));
      rows.forEach(item => host.append(directoryRow(item)));
      if (snap.empty) host.textContent = 'No hay cuentas registradas.';
      announce('user-status', `Se muestran ${snap.size} registros (máximo 100 por consulta).`);
    } catch (error) { announce('user-status', `No se pudo cargar la lista (${error.code || 'revisa las reglas de Firestore'}).`, true); }
    return;
  }
  if (!term) return announce('user-status', 'Escribe un criterio de búsqueda.', true);
  $('system-user-list').textContent = 'Buscando…';
  try {
    if (userSearchMode === 'uid') {
      if (!/^[A-Za-z0-9_-]{8,128}$/.test(term)) throw new Error('El UID no tiene un formato válido.');
      const snap = await getDoc(doc(db, 'users', term));
      $('system-user-list').replaceChildren();
      if (snap.exists()) { const profile = await getDoc(doc(db, 'publicProfiles', term)); const item = { id: term, data: () => ({ ...snap.data(), ...(profile.exists() ? profile.data() : {}) }) }; $('system-user-list').append(directoryRow(item)); } else $('system-user-list').textContent = 'No se encontró el UID.';
      if (snap.exists()) await showUser(snap.id);
    } else {
      const value = term.toLocaleLowerCase('es');
      const snap = await getDocs(query(collection(db, 'users'), where('email', '==', value), limit(20)));
      const host = $('system-user-list'); host.replaceChildren();
      if (snap.empty) host.textContent = 'No se encontraron coincidencias.';
      else { const heading = document.createElement('div'); heading.className = 'system-user-row system-user-row-heading'; ['NOMBRE VISIBLE', 'RANGO', 'PERFIL', 'OPCIONES'].forEach(text => { const cell = document.createElement('span'); cell.textContent = text; heading.append(cell); }); host.append(heading); for (const item of snap.docs) { const publicProfile = await getDoc(doc(db, 'publicProfiles', item.id)); if (publicProfile.exists()) host.append(directoryRow(publicProfile)); } }
    }
  } catch (error) { announce('user-status', `No se pudo completar la búsqueda (${error.code || error.message || 'error'}).`, true); }
}

document.querySelectorAll('[data-user-search]').forEach(button => button.addEventListener('click', () => {
  userSearchMode = button.dataset.userSearch;
  document.querySelectorAll('[data-user-search]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  const input = $('target-uid'), label = $('user-search-label');
  const names = { uid: ['UID', 'UID de Firebase Authentication'], email: ['CE', 'Correo electrónico exacto'] };
  $('user-lookup-form').hidden = false; $('user-search-label').hidden = userSearchMode === 'list'; $('user-lookup-form').querySelector('button[type="submit"]').hidden = userSearchMode === 'list'; input.value = '';
  if (names[userSearchMode]) { label.firstChild.textContent = names[userSearchMode][0]; input.placeholder = names[userSearchMode][1]; input.type = userSearchMode === 'email' ? 'email' : 'search'; }
  if (userSearchMode === 'list') searchDirectory();
}));
$('user-lookup-form').addEventListener('submit', event => { event.preventDefault(); searchDirectory(); });
$('backfill-users').textContent = 'ACTUALIZAR LISTA';
$('backfill-users').addEventListener('click', async () => {
  if (!authorized) return;
  announce('user-status', 'Actualizando perfiles desde Firestore…');
  await searchDirectory();
});
$('view-user-profile').addEventListener('click', () => {
  if (!selectedUser) return;
  if (selectedUser.deletion) { $('user-more-options').value = 'delete'; renderDeletionCountdown(selectedUser.deletion.executeAtMillis || selectedUser.deletion.executeAt.toMillis()); return; }
  const panel = $('user-action-panel'); panel.replaceChildren(Object.assign(document.createElement('h3'), { textContent: `Perfil de ${selectedUser.visibleName || 'usuario'}` }));
  const bio = document.createElement('p'); bio.textContent = selectedUser.bio || 'Sin biografía.'; panel.append(bio);
  const social = Array.isArray(selectedUser.socialLinks) ? selectedUser.socialLinks : [];
  social.forEach((value, index) => { try { const url = new URL(value); if (url.protocol === 'https:' || url.protocol === 'http:') { const link = document.createElement('a'); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = `Red social ${index + 1}`; panel.append(link); } } catch {} });
  panel.hidden = false;
});

$('user-more-options').addEventListener('change', async event => {
  if (!selectedUser || !authorized) return;
  if (selectedUser.deletion && event.target.value !== 'delete') { event.target.value = 'delete'; renderDeletionCountdown(selectedUser.deletion.executeAtMillis || selectedUser.deletion.executeAt.toMillis()); return; }
  const panel = $('user-action-panel'); panel.replaceChildren(); panel.hidden = false;
  const choice = event.target.value;
  if (choice === 'movements') {
    panel.append(Object.assign(document.createElement('h3'), { textContent: 'Movimientos de la cuenta' }));
    const entries = [];
    for (const survey of ['update-1-27-11', 'update-1-28-11', 'update-1-29-11', 'update-1-30a', 'news-project-pea']) {
      const ballot = await getDoc(doc(db, 'votes', survey, 'ballots', selectedUser.uid));
      if (ballot.exists()) entries.push(`${survey}: ${ballot.data().choice} · ${ballot.data().updatedAt?.toDate?.().toLocaleString('es-AR') || 'fecha pendiente'}`);
    }
    const text = document.createElement('p'); text.textContent = entries.length ? entries.join(' · ') : 'No hay votos identificados para esta cuenta. Los votos realizados como usuario anónimo no pueden vincularse al perfil. Todavía no existe un sistema de comentarios.'; panel.append(text);
  } else if (choice === 'rank') {
    const label = document.createElement('label'); label.textContent = 'Nuevo rango ';
    const select = document.createElement('select'); select.id = 'target-rank-select';
    STANDARD_RANKS.forEach(rank => select.add(new Option(rank, rank)));
    select.value = STANDARD_RANKS.includes(selectedUser.rank) ? selectedUser.rank : 'Usuario';
    const save = document.createElement('button'); save.type = 'button'; save.textContent = 'GUARDAR RANGO'; save.addEventListener('click', setUserRank);
    label.append(select); panel.append(label, save);
    if (selectedUser.rank === 'Equipo de Desarrollo') { save.disabled = true; panel.append(Object.assign(document.createElement('p'), { textContent: 'El rango del Equipo de Desarrollo está protegido y no puede asignarse ni modificarse aquí.' })); }
  } else if (choice === 'delete') renderDeleteConfirmation(panel);
});

async function setUserRank() {
  const uid = selectedUser?.uid, rank = $('target-rank-select')?.value;
  if (!uid || !rank || uid === DEV_UID || selectedUser.rank === 'Equipo de Desarrollo') return announce('user-status', 'No se puede cambiar el rango de esta cuenta.', true);
  const profileRef = doc(db, 'publicProfiles', uid), auditRef = doc(collection(db, 'systemAudit'));
  try {
    const profile = await getDoc(profileRef);
    if (!profile.exists()) throw new Error('No existe el perfil.');
    const batch = writeBatch(db), currentRank = profile.data().rank || 'Usuario';
    {
      if (!STANDARD_RANKS.includes(rank)) throw new Error('Rango no permitido.');
      batch.update(profileRef, { rank, developerBadge: false, ...(currentRank==='GOB'?{badges:[]}:{}), updatedAt: serverTimestamp() });
      batch.set(auditRef, makeAudit('set_rank', { targetUid: uid }));
    }
    await batch.commit(); await showUser(uid); announce('user-status', `Rango actualizado: ${rank}. El cambio quedó en el registro de actividad.`);
  } catch (error) { announce('user-status', `No se pudo actualizar el rango (${error.code || error.message || 'error'}).`, true); }
}

function renderDeleteConfirmation(panel) {
  panel.append(Object.assign(document.createElement('h3'), { textContent: 'Eliminar cuenta con espera de seguridad' }));
  panel.append(Object.assign(document.createElement('p'), { textContent: 'La cuenta y sus datos se eliminarán después de cinco minutos. Para programarlo, confirma nuevamente la contraseña de tu cuenta de desarrollo. Podrás cancelar mientras la solicitud siga pendiente.' }));
  const status = document.createElement('p'); status.id = 'deletion-countdown'; status.setAttribute('role', 'status'); panel.append(status);
  const password = document.createElement('input'); password.id = 'deletion-password'; password.type = 'password'; password.autocomplete = 'current-password'; password.placeholder = 'Contraseña de la cuenta de desarrollo';
  const schedule = document.createElement('button'); schedule.type = 'button'; schedule.textContent = 'CONFIRMAR Y PROGRAMAR';
  schedule.addEventListener('click', async () => {
    try {
      if (!actor?.email || !password.value) throw new Error('La cuenta de desarrollo debe iniciar con correo y contraseña.');
      await reauthenticateWithCredential(actor, EmailAuthProvider.credential(actor.email, password.value)); password.value = '';
      const result = await httpsCallable(functions, 'scheduleAccountDeletion')({ targetUid: selectedUser.uid });
      selectedUser.deletion = { executeAtMillis: result.data.executeAt };
      beginDeletionCountdown(result.data.executeAt); announce('user-status', 'Eliminación programada. Puedes cancelarla durante la cuenta regresiva.');
    } catch (error) { announce('user-status', `No se programó la eliminación (${error.code || error.message || 'error'}).`, true); }
  });
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'secondary-system-button'; cancel.textContent = 'CANCELAR ELIMINACIÓN'; cancel.hidden = true;
  cancel.addEventListener('click', async () => { try { await httpsCallable(functions, 'cancelAccountDeletion')({ targetUid: selectedUser.uid }); clearInterval(deletionTimer); status.textContent = 'Eliminación cancelada.'; cancel.hidden = true; selectedUser.deletion = null; } catch (error) { announce('user-status', `No se pudo cancelar (${error.code || error.message}).`, true); } });
  panel.append(password, schedule, cancel); panel.dataset.cancelButton = 'true'; panel._cancelButton = cancel; panel._countdown = status;
}

function beginDeletionCountdown(executeAt) {
  const panel = $('user-action-panel'), status = panel._countdown || $('deletion-countdown'), cancel = panel._cancelButton || $('cancel-pending-deletion');
  if (cancel) cancel.hidden = false; clearInterval(deletionTimer);
  const tick = () => { const seconds = Math.max(0, Math.ceil((executeAt - Date.now()) / 1000)); status.textContent = seconds ? `La cuenta se eliminará en ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}.` : 'Solicitud vencida; el proceso de eliminación del servidor ya puede ejecutarse.'; if (!seconds) clearInterval(deletionTimer); };
  tick(); deletionTimer = setInterval(tick, 1000);
}

function renderDeletionCountdown(executeAt) {
  const panel = $('user-action-panel'); panel.replaceChildren(Object.assign(document.createElement('h3'), { textContent: 'Eliminación pendiente' }));
  const status = document.createElement('p'); status.id = 'deletion-countdown'; status.setAttribute('role', 'status');
  const cancel = document.createElement('button'); cancel.id = 'cancel-pending-deletion'; cancel.type = 'button'; cancel.textContent = 'CANCELAR ELIMINACIÓN'; cancel.className = 'secondary-system-button';
  cancel.addEventListener('click', async () => { try { await httpsCallable(functions, 'cancelAccountDeletion')({ targetUid: selectedUser.uid }); clearInterval(deletionTimer); status.textContent = 'Eliminación cancelada.'; cancel.hidden = true; selectedUser.deletion = null; } catch (error) { announce('user-status', `No se pudo cancelar (${error.code || error.message}).`, true); } });
  panel.append(status, cancel); panel._countdown = status; panel._cancelButton = cancel; beginDeletionCountdown(executeAt);
}

const editor = $('visual-editor');
const editorHtml = () => codeMode ? $('code-editor').value : editor.innerHTML;
const draftKey = id => `pea-system-draft-${id}`;

// Insert new releases with the same structure used by the update register.
const versionButton = document.createElement('button');
versionButton.type = 'button'; versionButton.className = 'secondary-system-button';
versionButton.textContent = 'NUEVA VERSIÓN';
$('editor-insert-tools').after(versionButton);
versionButton.addEventListener('click', () => {
  if (!authorized || currentPage !== 'actualizacion') {
    announce('editor-status', 'Abre primero la página U. Actualización para crear una versión.', true); return;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'version-dialog';
  const form = document.createElement('form'); form.method = 'dialog';
  const heading = document.createElement('h2'); heading.textContent = 'Nueva versión';
  const titleLabel = document.createElement('label'); titleLabel.textContent = 'Título de la versión';
  const title = document.createElement('input'); title.required = true; title.maxLength = 120; title.placeholder = 'Versión 1.31 Alpha'; titleLabel.append(title);
  const textLabel = document.createElement('label'); textLabel.textContent = 'Contenido';
  const body = document.createElement('textarea'); body.required = true; body.rows = 9; body.maxLength = 30000; textLabel.append(body);
  const add = document.createElement('button'); add.type = 'submit'; add.textContent = 'AGREGAR AL BORRADOR';
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'CANCELAR';
  cancel.addEventListener('click', () => dialog.close());
  form.append(heading,titleLabel,textLabel,add,cancel); dialog.append(form); document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  form.addEventListener('submit', event => {
    event.preventDefault();
    const card = document.createElement('details'); card.className = 'update-card update-card-current'; card.open = true;
    const summary = document.createElement('summary'), name = document.createElement('strong');
    name.textContent = title.value.trim(); summary.append(name); card.append(summary);
    const content = document.createElement('div'); content.className = 'update-body';
    body.value.trim().split(/\n\s*\n/).forEach(text => {const p=document.createElement('p');p.textContent=text;content.append(p);});
    card.append(content);
    if (codeMode) {const code=$('code-editor');code.value=card.outerHTML+'\n'+code.value;code.dispatchEvent(new Event('input'));}
    else {editor.prepend(card);editor.dispatchEvent(new Event('input'));}
    dialog.close();
  });
  dialog.showModal(); title.focus();
});

function sanitizeHtml(source) {
  const parsed = new DOMParser().parseFromString(`<main>${source}</main>`, 'text/html');
  const allowed = new Set('MAIN SECTION ARTICLE DIV P SPAN STRONG B EM I U H1 H2 H3 H4 UL OL LI BLOCKQUOTE HR BR A BUTTON IMG FIGURE FIGCAPTION TABLE THEAD TBODY TR TH TD DETAILS SUMMARY'.split(' '));
  parsed.querySelectorAll('script,style,iframe,object,embed,form,input,textarea,select,svg,math,link,meta,video,audio,source').forEach(node => node.remove());
  [...parsed.body.querySelectorAll('*')].forEach(node => {
    if (!allowed.has(node.tagName)) { node.replaceWith(...node.childNodes); return; }
    [...node.attributes].forEach(attribute => {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on') || !['class','id','title','role','aria-label','aria-labelledby','href','target','rel','src','alt','type','open','data-action','data-target','data-href','data-vote','data-survey-id','data-news-vote','width','height','colspan','rowspan'].includes(name)) { node.removeAttribute(attribute.name); return; }
      if (name === 'href' || name === 'src') {
        try { const url = new URL(attribute.value, location.href); if (name === 'href' && !['http:','https:','mailto:','#'].some(protocol => protocol === url.protocol || attribute.value.startsWith(protocol))) node.removeAttribute(name); if (name === 'src' && !['http:','https:','data:'].includes(url.protocol)) node.removeAttribute(name); }
        catch { node.removeAttribute(name); }
      }
    });
    if (node.tagName === 'A' && node.target === '_blank') node.rel = 'noopener noreferrer';
    if (node.tagName === 'IMG' && node.getAttribute('src')?.startsWith('data:') && !/^data:image\/(png|jpeg|webp);base64,/i.test(node.getAttribute('src'))) node.remove();
  });
  return normalizeEditorBlocks(parsed.body.querySelector('main')).innerHTML;
}

function sanitizeCss(source, pageId) {
  const properties = new Set('color background background-color font-family font-size font-weight font-style line-height letter-spacing text-align text-decoration margin margin-top margin-bottom padding border border-color border-radius max-width width height display gap box-shadow'.split(' '));
  const prefix = `body[data-cms-page="${pageId}"] main`;
  const output = [];
  if (source.length > 16000) throw new Error('El CSS supera el límite de 16 KB.');
  for (const block of source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = block[1].split(',').map(selector => selector.trim());
    if (!selectors.length || selectors.some(selector => !selector || selector.startsWith('@') || /[<>\\]|:has\s*\(|:root|body|html|\*|\[/.test(selector))) continue;
    const declarations = [];
    for (const declaration of block[2].split(';')) {
      const colon = declaration.indexOf(':'); if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const value = declaration.slice(colon + 1).trim();
      if (!properties.has(property) || !value || value.length > 180 || /url\s*\(|var\s*\(|expression|javascript:|@import|!important|[<>\\]|\b(?:fixed|sticky)\b/i.test(value)) continue;
      declarations.push(`${property}:${value}`);
    }
    if (declarations.length) output.push(`${selectors.map(selector => `${prefix} ${selector}`).join(',')}{${declarations.join(';')}}`);
  }
  return output.join('\n');
}

function unscopeCss(css, pageId) {
  const escaped = pageId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.replace(new RegExp(`body\\[data-cms-page=["']${escaped}["']\\]\\s+main\\s+`, 'g'), '');
}

function saveDraft() {
  if (!authorized || !currentPage) return;
  clearTimeout(draftTimer);
  const page=currentPage,html=editorHtml(),css=$('css-editor').value;
  $('draft-status').textContent = 'Guardando borrador local…';
  draftTimer = setTimeout(() => {
    localStorage.setItem(draftKey(page), JSON.stringify({ html, css, savedAt: new Date().toISOString() }));
    $('draft-status').textContent = 'Borrador guardado en este navegador.';
  }, 450);
}
document.addEventListener('pea-discard-draft',()=>clearTimeout(draftTimer));

editor.addEventListener('input', saveDraft);
$('code-editor').addEventListener('input', saveDraft);
$('css-editor').addEventListener('input', saveDraft);

async function loadHistory(pageId) {
  const select = $('history-select'); select.replaceChildren(new Option('Cargando historial…', '')); select.disabled = true; $('load-version').disabled = true;
  const historyQuery = query(collection(db, 'sitePageRevisions', pageId, 'versions'), orderBy('snapshotAt', 'desc'), limit(25));
  const snapshot = await getDocs(historyQuery);
  select.replaceChildren(new Option(snapshot.empty ? 'Sin versiones anteriores' : 'Selecciona una versión…', ''));
  snapshot.forEach(item => {
    const data = item.data(); const date = data.snapshotAt?.toDate?.().toLocaleString('es-AR') || 'fecha no disponible';
    select.add(new Option(`${date} · ${item.id.slice(0, 8)}`, item.id));
  });
  select.disabled = snapshot.empty;
  $('load-version').disabled = snapshot.empty;
}

$('history-select').addEventListener('change', () => { $('load-version').disabled = !$('history-select').value; });
$('load-version').addEventListener('click', async () => {
  if (!authorized || !currentPage || !$('history-select').value) return;
  try {
    const version = await getDoc(doc(db, 'sitePageRevisions', currentPage, 'versions', $('history-select').value));
    if (!version.exists()) throw new Error('La versión ya no está disponible.');
    editor.innerHTML = sanitizeHtml(version.data().mainHtml || ''); $('code-editor').value = editor.innerHTML;
    $('css-editor').value = unscopeCss(version.data().customCss || '', currentPage);
    announce('editor-status', 'Versión cargada en el editor. Revisa el contenido antes de publicar.');
  } catch (error) { announce('editor-status', `No se pudo cargar la versión (${error.code || error.message || 'error'}).`, true); }
});

$('load-page').addEventListener('click', async () => {
  if (!authorized) return;
  const pageId = $('page-select').value; currentPage = pageId;
  announce('editor-status', 'Cargando contenido publicado e historial…');
  try {
    const [published, source] = await Promise.all([getDoc(doc(db, 'sitePages', pageId)), pageId.startsWith('custom-') ? Promise.resolve(null) : fetch(`${pageId}.html`, { cache: 'no-store' })]);
    let html;
    if (published.exists()) {
      const content = published.data(); html = content.mainHtml || ''; $('css-editor').value = unscopeCss(content.customCss || '', pageId); $('published-state').textContent = `PUBLICADO · ${content.updatedAt?.toDate?.().toLocaleString('es-AR') || 'fecha no disponible'}`;
    } else if (source?.ok) {
      const parsed = new DOMParser().parseFromString(await source.text(), 'text/html');
      html = parsed.querySelector('main')?.innerHTML || parsed.body.innerHTML; $('css-editor').value = ''; $('published-state').textContent = 'HTML ORIGINAL';
    } else throw new Error('No se pudo leer el HTML. Usa IMPORTAR HTML como alternativa.');
    const draft = localStorage.getItem(draftKey(pageId));
    if (draft && confirm('Hay un borrador local de esta página. ¿Quieres cargarlo en lugar del contenido publicado?')) {
      const saved = JSON.parse(draft); html = saved.html; $('css-editor').value = saved.css || '';
    }
    editor.innerHTML = sanitizeHtml(html); $('code-editor').value = editor.innerHTML; codeMode = false; editor.hidden = false; $('code-editor').hidden = true;
    await loadHistory(pageId);
    announce('editor-status', published.exists() ? 'Publicación cargada. El historial conserva hasta 25 versiones.' : 'HTML original cargado. Al guardar, se publicará una copia segura en Firestore.');
  } catch (error) { announce('editor-status', `No se pudo abrir la página: ${error.message || error.code || 'error'}`, true); }
});

$('import-html').addEventListener('change', async () => {
  const file = $('import-html').files[0]; if (!file || !authorized) return;
  if (file.size > 650000) return announce('editor-status', 'El HTML supera el límite de 650 KB.', true);
  try {
    const parsed = new DOMParser().parseFromString(await file.text(), 'text/html');
    editor.innerHTML = sanitizeHtml(parsed.querySelector('main')?.innerHTML || parsed.body.innerHTML);
    $('code-editor').value = editor.innerHTML; codeMode = false; editor.hidden = false; $('code-editor').hidden = true; saveDraft();
    announce('editor-status', 'HTML importado y limpiado. Revisa los cambios y usa Vista previa.');
  } catch (error) { announce('editor-status', `No se pudo importar el archivo (${error.message}).`, true); }
  $('import-html').value = '';
});

$('editor-visual-mode').addEventListener('click', () => {
  if (!codeMode) return;
  editor.innerHTML = sanitizeHtml($('code-editor').value); codeMode = false; editor.hidden = false; $('code-editor').hidden = true;
  $('editor-visual-mode').setAttribute('aria-pressed', 'true'); $('editor-code-mode').setAttribute('aria-pressed', 'false'); saveDraft();
});
$('editor-code-mode').addEventListener('click', () => {
  if (codeMode) return;
  $('code-editor').value = editor.innerHTML; codeMode = true; editor.hidden = true; $('code-editor').hidden = false;
  $('editor-code-mode').setAttribute('aria-pressed', 'true'); $('editor-visual-mode').setAttribute('aria-pressed', 'false');
});
document.querySelectorAll('[data-command]').forEach(button => {
  button.addEventListener('mousedown', event => event.preventDefault());
  button.addEventListener('click', () => {
  if (!authorized || codeMode) return;
  editor.focus(); document.execCommand(button.dataset.command, false, button.dataset.value || null); saveDraft();
  });
});
$('editor-image').addEventListener('change', () => {
  const file = $('editor-image').files[0]; if (!file || !authorized) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 160000) { announce('editor-status', 'Usa una imagen PNG, JPEG o WebP de hasta 160 KB.', true); return; }
  const reader = new FileReader(); reader.onload = () => { const image = document.createElement('img'); image.src = reader.result; image.alt = 'Ilustración añadida por el equipo editorial'; image.style.maxWidth = '100%'; editor.append(image); saveDraft(); }; reader.readAsDataURL(file); $('editor-image').value = '';
});

$('preview-page').addEventListener('click', () => {
  if (!authorized || !currentPage) return announce('editor-status', 'Abre primero una página.', true);
  try {
    const html = sanitizeHtml(editorHtml()); const css = sanitizeCss($('css-editor').value, currentPage);
    const frame = $('editor-preview'); frame.hidden = false; frame.srcdoc = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="${new URL('styles.css', document.baseURI).href}"><style>${css}</style></head><body data-cms-page="${currentPage}"><main>${html}</main></body></html>`;
    announce('editor-status', 'Vista previa aislada. Los scripts y estilos no permitidos fueron descartados.');
  } catch (error) { announce('editor-status', error.message, true); }
});

async function savePage(reset = false) {
  if (!authorized || !currentPage) return announce('editor-status', 'Abre primero una página.', true);
  if (!confirm(reset ? '¿Retirar la publicación de Firestore para volver al HTML original? Se guardará una copia en el historial.' : '¿Confirmas publicar los cambios de esta página? Se guardará una copia de seguridad.')) return;
  announce('editor-status', reset ? 'Restaurando HTML original…' : 'Guardando y publicando…');
  try {
    const ref = doc(db, 'sitePages', currentPage); const existing = await getDoc(ref);
    let html = ''; let css = '';
    if (!reset) {
      html = sanitizeHtml(editorHtml()); css = sanitizeCss($('css-editor').value, currentPage);
      if (html.length > 650000) throw new Error('El HTML supera el límite de 650 KB.');
      if (existing.exists() && existing.data().mainHtml === html && (existing.data().customCss || '') === css) {
        announce('editor-status', 'No hay cambios nuevos; no se generó una publicación ni una notificación.'); return;
      }
    } else if (!existing.exists()) {
      $('published-state').textContent = 'HTML ORIGINAL';
      announce('editor-status', 'La página ya muestra el HTML original; no hay cambios para restaurar.'); return;
    }
    const batch = writeBatch(db);
    if (existing.exists()) {
      const current = existing.data();
      const revision = doc(collection(db, 'sitePageRevisions', currentPage, 'versions'));
      batch.set(revision, { mainHtml: current.mainHtml || '', customCss: current.customCss || '', snapshotBy: actor.uid, snapshotAt: serverTimestamp() });
    }
    batch.set(doc(collection(db, 'systemAudit')), makeAudit(reset ? 'reset_page' : 'publish_page', { pageId: currentPage }));
    if (reset) batch.delete(ref);
    else batch.set(ref, { mainHtml: html, customCss: css, updatedBy: actor.uid, updatedAt: serverTimestamp() });
    await batch.commit();
    localStorage.removeItem(draftKey(currentPage)); $('draft-status').textContent = 'Borrador local eliminado tras publicar.';
    if (reset) { $('published-state').textContent = 'HTML ORIGINAL'; announce('editor-status', 'Publicación retirada; se muestra nuevamente el HTML original.'); }
    else { $('published-state').textContent = `PUBLICADO · ${new Date().toLocaleString('es-AR')}`; announce('editor-status', 'Publicación guardada. La versión anterior quedó en el historial.'); }
    await loadHistory(currentPage);
  } catch (error) { announce('editor-status', `No se pudo guardar (${error.code || error.message || 'revisa Firestore Rules'}).`, true); }
}
$('save-page').addEventListener('click', () => savePage(false));
$('reset-page').addEventListener('click', () => savePage(true));

function renderSystemNotifications(snapshot) {
  const host = $('system-notification-results'); host.replaceChildren();
  if (snapshot.empty) { const note = document.createElement('p'); note.className = 'system-empty'; note.textContent = 'Todavía no se publicaron notificaciones.'; host.append(note); return; }
  const list = document.createElement('div'); list.className = 'system-announcement-list';
  snapshot.forEach(item => {
    const data = item.data(); const card = document.createElement('article'); card.className = 'system-announcement-card';
    const heading = document.createElement('h3'); heading.textContent = data.title || 'Aviso del portal';
    const body = document.createElement('p'); body.textContent = data.body || '';
    const meta = document.createElement('small'); meta.textContent = `${data.pageId || 'Portal'} · ${data.createdAt?.toDate?.().toLocaleString('es-AR') || 'Fecha pendiente'}`;
    const linkInfo = document.createElement('small'); linkInfo.textContent = data.targetPath ? `Enlace interno: ${data.targetPath}` : 'Sin enlace interno';
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'secondary-system-button'; edit.textContent = 'EDITAR AVISO';
    edit.addEventListener('click', () => {
      $('notification-id').value = item.id; $('notification-title').value = data.title || ''; $('notification-body').value = data.body || '';
      $('notification-page').value = data.pageId || 'system'; $('notification-target').value = data.targetPath || '';
      $('notification-link-label').value = data.linkLabel || 'VER MÁS'; $('save-notification').textContent = 'GUARDAR CAMBIOS';
      $('notification-title').focus();
    });
    card.append(heading, body, meta, linkInfo, edit); list.append(card);
  });
  host.append(list);
}
$('load-notifications').addEventListener('click', async () => {
  if (!authorized) return;
  $('system-notification-results').textContent = 'Cargando notificaciones…';
  try { renderSystemNotifications(await getDocs(query(collection(db, 'siteNotifications'), orderBy('createdAt', 'desc'), limit(100)))); }
  catch (error) { announce('system-notification-results', `No se pudieron cargar los avisos (${error.code || 'error'}).`, true); }
});

$('clear-notification').addEventListener('click', () => { $('notification-form').reset(); $('notification-id').value = ''; $('notification-link-label').value = 'VER MÁS'; $('save-notification').textContent = 'PUBLICAR AVISO'; });
$('notification-form').addEventListener('submit', async event => {
  event.preventDefault(); if (!authorized || !actor) return;
  const id = $('notification-id').value;
  const notification = {
    title: $('notification-title').value.trim(), body: $('notification-body').value.trim(),
    pageId: $('notification-page').value, targetPath: $('notification-target').value,
    linkLabel: $('notification-link-label').value.trim() || 'VER MÁS'
  };
  if (!notification.title || !notification.body) return announce('system-notification-results', 'Completa un título y un texto.', true);
  try {
    const batch = writeBatch(db), audit = doc(collection(db, 'systemAudit'));
    if (id) batch.update(doc(db, 'siteNotifications', id), { ...notification, updatedAt: serverTimestamp(), updatedBy: actor.uid });
    else batch.set(doc(collection(db, 'siteNotifications')), { ...notification, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: actor.uid });
    batch.set(audit, makeAudit(id ? 'update_notification' : 'create_notification', { pageId: notification.pageId }));
    await batch.commit(); $('clear-notification').click(); $('load-notifications').click();
    announce('system-notification-results', id ? 'Aviso actualizado y registrado.' : 'Aviso publicado y registrado.');
  } catch (error) { announce('system-notification-results', `No se pudo guardar el aviso (${error.code || 'revisa Firestore Rules'}).`, true); }
});

const globalModeButtons = [...document.querySelectorAll('[data-global-mode]')];
async function refreshGlobalMode() {
  if (!authorized) return;
  try {
    const snap = await getDoc(doc(db, 'siteStatus', 'global'));
    const mode = snap.exists() ? snap.data().mode || 'normal' : 'normal';
    $('global-mode-status').textContent = `Modo global actual: ${({ normal: 'Normal', shielded: 'Blindado', update: 'Update', lockdown: 'Lockdown' })[mode] || mode}.`;
    globalModeButtons.forEach(button => { const active = button.dataset.globalMode === mode; button.setAttribute('aria-pressed', String(active)); button.classList.toggle('is-active', active); });
  } catch (error) { announce('global-mode-status', `No se pudo consultar el estado global (${error.code || 'Rules'}).`, true); }
}
globalModeButtons.forEach(button => button.addEventListener('click', async () => {
  if (!authorized || !actor) return;
  const requested = button.dataset.globalMode;
  const currentSnap = await getDoc(doc(db, 'siteStatus', 'global'));
  const currentMode = currentSnap.exists() ? currentSnap.data().mode : 'normal';
  const nextMode = currentMode === requested ? 'normal' : requested;
  const confirmation = nextMode === 'lockdown' ? 'LOCKDOWN cerrará la sesión de las demás cuentas del sitio y bloqueará su acceso hasta desactivarlo. ¿Confirmas esta acción crítica?' : nextMode === 'update' ? 'El Modo Update mostrará una pantalla de mantenimiento a todos excepto al Equipo de Desarrollo. ¿Confirmas?' : nextMode === 'shielded' ? 'El Modo Blindado bloqueará temporalmente la interacción y las funciones del portal. ¿Confirmas?' : '¿Desactivar el modo global y volver a Normal?';
  if (!confirm(confirmation)) return;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'siteStatus', 'global'), { mode: nextMode, changedBy: actor.uid, updatedAt: serverTimestamp() });
    batch.set(doc(collection(db, 'systemAudit')), makeAudit('mode_change', { mode: nextMode }));
    await batch.commit(); await refreshGlobalMode();
  } catch (error) { announce('global-mode-status', `No se pudo cambiar el modo (${error.code || 'Rules'}).`, true); }
}));

$('load-audit').addEventListener('click', async () => {
  if (!authorized) return;
  const box = $('audit-results'); box.textContent = 'Cargando actividad…';
  try {
    const auditQuery = query(collection(db, 'systemAudit'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(auditQuery); latestAudit = [];
    const table = document.createElement('table'); table.className = 'system-audit-table';
    const head = table.createTHead().insertRow(); ['Fecha', 'Acción', 'Destino', 'Cuenta de origen'].forEach(label => { const th = document.createElement('th'); th.textContent = label; head.append(th); });
    const body = table.createTBody();
    snap.forEach(item => {
      const data = item.data(); const date = data.createdAt?.toDate?.().toLocaleString('es-AR') || 'Pendiente';
      const target = data.pageId || data.contentId || (data.targetUid ? `${data.targetUid.slice(0, 6)}…` : '—');
      const row = [date, data.action || '—', target, data.actorUid || '—']; latestAudit.push(row);
      const tr = body.insertRow(); row.forEach(value => { const td = tr.insertCell(); td.textContent = value; });
    });
    box.replaceChildren(table); $('export-audit').disabled = latestAudit.length === 0;
  } catch (error) { box.textContent = `No se pudo cargar la actividad (${error.code || 'error'}).`; }
});
$('export-audit').addEventListener('click', () => { if (authorized && latestAudit.length) csvDownload('pea-registro-system.csv', [['Fecha', 'Acción', 'Destino', 'UID de origen'], ...latestAudit]); });

$('system-signout').addEventListener('click', async () => {
  sessionStorage.removeItem('pea-system-unlocked');
  const button = $('system-signout'); button.disabled = true; button.setAttribute('aria-busy', 'true'); button.innerHTML = '<span aria-hidden="true">…</span> CERRANDO SESIÓN';
  try { const { signOut } = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'); await signOut(auth); location.replace(new URL('login/', document.baseURI).href); }
  catch (error) { button.disabled = false; button.removeAttribute('aria-busy'); button.innerHTML = '<span aria-hidden="true">↪</span> CERRAR SESIÓN'; announce('system-signout-status', `No se pudo cerrar la sesión (${error.code || 'error'}).`, true); }
});
