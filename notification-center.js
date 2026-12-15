import { auth, db } from './firebase-config.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getMessaging, isSupported, onMessage } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js';

const $ = id => document.getElementById(id);
let user = null;
let settings = {};
let announcements = [];
let stopAnnouncements = null;
let stopForeground = null;
let seeded = false;
let wrapper = null;
let feedError = '';
let markingRead = false;

function setReadStatus(message, error = false) {
  let status = $('notification-read-status');
  if (!status) {
    status = document.createElement('p');
    status.id = 'notification-read-status'; status.className = 'profile-status';
    status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    const button = $('notification-log-read');
    const panel = wrapper?.querySelector('.notification-panel');
    if (button) button.insertAdjacentElement('afterend', status);
    else if (panel) panel.append(status);
  }
  status.textContent = message;
  status.classList.toggle('is-error', error);
}

function announcementLink(item) {
  const value = item.targetPath || '';
  if (!value) return '';
  try { const url = new URL(value, document.baseURI); return url.origin === location.origin ? url.href : new URL('actualizacion/', document.baseURI).href; }
  catch { return new URL('actualizacion/', document.baseURI).href; }
}

function drawRecords(host, compact = false) {
  if (!host) return;
  host.replaceChildren();
  if (!user) {
    const note = document.createElement('p'); note.textContent = 'Inicia sesión para consultar el registro de notificaciones.'; host.append(note); return;
  }
  if (feedError) {
    const note = document.createElement('p'); note.textContent = feedError; host.append(note); return;
  }
  if (!announcements.length) {
    const note = document.createElement('p'); note.textContent = 'Todavía no hay notificaciones publicadas.'; host.append(note); return;
  }
  const ids = new Set(Array.isArray(settings.notificationReadIds) ? settings.notificationReadIds : []);
  announcements.slice(0, compact ? 6 : 30).forEach(item => {
    const card = document.createElement('article'); card.className = `notification-item${ids.has(item.id) ? ' is-read' : ' is-unread'}`;
    const title = document.createElement('strong'); title.textContent = item.title || 'Novedad del PEA';
    const text = document.createElement('p'); text.textContent = item.body || 'Se publicó una novedad en el portal.';
    const date = document.createElement('time'); date.className = 'notification-date';
    if (item.createdAt?.toDate) date.dateTime = item.createdAt.toDate().toISOString();
    date.textContent = item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString('es-AR') : 'Recién publicada';
    card.append(title, text, date);
    const href = announcementLink(item);
    if (href) { const link = document.createElement('a'); link.href = href; link.textContent = item.linkLabel || 'Consultar publicación'; card.append(link); }
    host.append(card);
  });
}

function refreshUI() {
  const readIds = Array.isArray(settings.notificationReadIds) ? settings.notificationReadIds : [];
  const unread = announcements.filter(item => !readIds.includes(item.id)).length;
  const pageReadButton = $('notification-log-read');
  if (pageReadButton) pageReadButton.hidden = !user || unread === 0;
  const dot = wrapper?.querySelector('.notification-dot');
  if (wrapper) {
    wrapper.classList.toggle('has-unread', unread > 0);
    wrapper.querySelector('.notification-trigger')?.setAttribute('aria-label', unread ? `Notificaciones, ${unread} sin leer` : 'Abrir notificaciones');
    wrapper.querySelector('.notification-count').textContent = unread > 99 ? '99+' : String(unread);
    wrapper.querySelector('.notification-count').hidden = unread === 0;
    const host = wrapper.querySelector('.notification-list'); drawRecords(host, true);
    const readButton = wrapper.querySelector('.notification-read'); readButton.hidden = unread === 0;
  }
  drawRecords($('notification-log-list'));
}

function mountBell() {
  const nav = document.querySelector('.nav');
  if (!nav || !user || !settings.notifications) { wrapper?.remove(); wrapper = null; return; }
  if (wrapper?.isConnected) return;
  wrapper = document.createElement('div'); wrapper.className = 'notification-center'; wrapper.id = 'notification-center';
  const button = document.createElement('button'); button.type = 'button'; button.className = 'notification-trigger'; button.setAttribute('aria-label', 'Abrir notificaciones'); button.setAttribute('aria-expanded', 'false');
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span class="notification-count" hidden></span>';
  const panel = document.createElement('section'); panel.className = 'notification-panel'; panel.hidden = true; panel.setAttribute('aria-label', 'Notificaciones');
  const heading = document.createElement('div'); heading.className = 'notification-panel-heading';
  const title = document.createElement('h2'); title.textContent = 'Notificaciones';
  const read = document.createElement('button'); read.type = 'button'; read.className = 'notification-read'; read.textContent = 'Marcar todas como leídas'; heading.append(title, read);
  const list = document.createElement('div'); list.className = 'notification-list';
  const all = document.createElement('a'); all.className = 'notification-all'; all.href = new URL('actualizacion/#notification-register', document.baseURI).href; all.textContent = 'Ver registro completo';
  panel.append(heading, list, all); wrapper.append(button, panel);
  const account = nav.querySelector('#account-menu'); nav.insertBefore(wrapper, account || null);
  button.addEventListener('click', () => { panel.hidden = !panel.hidden; button.setAttribute('aria-expanded', String(!panel.hidden)); });
  read.addEventListener('click', () => markAllRead(read));
  refreshUI();
}

document.addEventListener('click', event => {
  if (wrapper && !wrapper.contains(event.target)) {
    const panel = wrapper.querySelector('.notification-panel'); panel.hidden = true;
    wrapper.querySelector('.notification-trigger')?.setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('pea-page-content-ready', refreshUI);
document.addEventListener('click', event => {
  const button = event.target.closest('#notification-log-read');
  if (button) markAllRead(button);
});

async function markAllRead(button = null) {
  if (markingRead) return;
  if (!user) return setReadStatus('Inicia sesión para marcar las notificaciones como leídas.', true);
  if (!announcements.length) return setReadStatus('Todavía no hay notificaciones para marcar como leídas.');
  markingRead = true;
  const buttons = [button, $('notification-log-read'), wrapper?.querySelector('.notification-read')].filter(Boolean);
  buttons.forEach(item => { item.disabled = true; });
  setReadStatus('Guardando el estado de lectura…');
  try {
    const userRef = doc(db, 'users', user.uid);
    await runTransaction(db, async transaction => {
      const snap = await transaction.get(userRef);
      const currentSettings = snap.exists() ? snap.data().settings || {} : {};
      const known = Array.isArray(currentSettings.notificationReadIds) ? currentSettings.notificationReadIds : [];
      const ids = [...new Set([...known, ...announcements.map(item => item.id)])].slice(-100);
      settings = { ...settings, ...currentSettings, notificationReadIds: ids };
      transaction.set(userRef, { uid: user.uid, settings: { ...currentSettings, notificationReadIds: ids }, updatedAt: serverTimestamp() }, { merge: true });
    });
    refreshUI();
    setReadStatus('Todas las notificaciones quedaron marcadas como leídas.');
  } catch (error) {
    setReadStatus(`No se pudo guardar el estado de lectura. Revisa las reglas de Firestore. Código: ${error.code || 'error'}`, true);
    console.warn('Could not save notification read state', error.code || error.message);
  } finally {
    markingRead = false;
    buttons.forEach(item => { if (item.isConnected) item.disabled = false; });
  }
}

async function listenAnnouncements() {
  if (stopAnnouncements) { stopAnnouncements(); stopAnnouncements = null; }
  if (!user) { announcements = []; refreshUI(); return; }
  feedError = '';
  const feed = query(collection(db, 'siteNotifications'), orderBy('createdAt', 'desc'), limit(30));
  stopAnnouncements = onSnapshot(feed, snapshot => {
    const next = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    if (seeded && !snapshot.metadata.fromCache) {
      snapshot.docChanges().filter(change => change.type === 'added').forEach(change => {
        const notification = change.doc.data();
        if (settings.notifications && 'Notification' in window && Notification.permission === 'granted' && !localStorage.getItem(`pea-announced-${user.uid}-${change.doc.id}`)) {
          try { new Notification(notification.title || 'Novedad del PEA', { body: notification.body || 'Hay una nueva publicación.', icon: new URL('libro.png', document.baseURI).href, tag: change.doc.id }); localStorage.setItem(`pea-announced-${user.uid}-${change.doc.id}`, 'true'); } catch {}
        }
      });
    }
    announcements = next; refreshUI();
    if (!snapshot.metadata.fromCache) seeded = true;
  }, error => {
    feedError = 'No se pudieron cargar los avisos. Es posible que deban publicarse las reglas actuales de Firestore.';
    console.warn('Could not load PEA notifications', error.code || error.message);
    refreshUI();
  });
}

async function listenForegroundPush() {
  if (stopForeground) { stopForeground(); stopForeground = null; }
  try {
    if (!settings.notifications || !await isSupported()) return;
    stopForeground = onMessage(getMessaging(), payload => {
      const title = payload.notification?.title || payload.data?.title || 'Notificación del PEA';
      const body = payload.notification?.body || payload.data?.body || 'Tienes una nueva comunicación.';
      if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, icon: new URL('libro.png', document.baseURI).href });
      const host = wrapper?.querySelector('.notification-list');
      if (host) { const card = document.createElement('article'); card.className = 'notification-item is-unread'; const strong = document.createElement('strong'); strong.textContent = title; const p = document.createElement('p'); p.textContent = body; card.append(strong, p); host.prepend(card); }
    });
  } catch {}
}

onAuthStateChanged(auth, async current => {
  user = current && !current.isAnonymous ? current : null; settings = {}; announcements = []; seeded = false;
  if (!user) { stopAnnouncements?.(); stopAnnouncements = null; stopForeground?.(); stopForeground = null; wrapper?.remove(); wrapper = null; refreshUI(); return; }
  try { const snap = await getDoc(doc(db, 'users', user.uid)); settings = snap.exists() ? snap.data().settings || {} : {}; }
  catch { settings = {}; }
  mountBell(); await listenAnnouncements(); await listenForegroundPush(); refreshUI();
});

document.addEventListener('pea-notifications-updated', async event => {
  settings = event.detail?.settings || settings;
  mountBell(); await listenForegroundPush(); refreshUI();
});
