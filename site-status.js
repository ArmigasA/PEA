import {isAuthorizedDeveloper} from './developer-access.js';
import { auth, db } from './firebase-config.js';
import { onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { doc, onSnapshot } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

let uid = null;
let developer = false;
let authChecked = false;
let activeMode = 'normal';
let overlay = null;
let signOutInProgress = false;

function applyGlobalMode() {
  if(!authChecked)return;
  const restricted = activeMode !== 'normal' && !developer;
  if (!restricted) {
    overlay?.remove(); overlay = null;
    document.querySelectorAll('[data-site-mode-inert]').forEach(element => { element.inert = false; element.removeAttribute('data-site-mode-inert'); });
    return;
  }
  if (!overlay) {
    overlay = document.createElement('section'); overlay.className = 'site-mode-overlay'; overlay.setAttribute('role', 'alertdialog'); overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = '<div class="site-mode-card"><span class="site-mode-kicker">PORTAL EDUCATIVO ARMIGUENSE</span><h1></h1><h2 hidden></h2><p></p></div>';
    document.body.append(overlay);
  }
  const title = overlay.querySelector('h1'), message = overlay.querySelector('p');
  const copy = {
    shielded: ['Acceso temporalmente restringido', 'El portal está en Modo Blindado. Las funciones e interacciones se reanudarán cuando el Equipo de Desarrollo desactive este modo.'],
    update: ['ERROR-UPD', 'Estamos Realizando una Actualización al Sitio\nEl Portal se encuentra temporalmente en mantenimiento por Actualizaciones. Te sugerimos intentarlo mas tarde.'],
    lockdown: ['Acceso suspendido por seguridad', 'El portal está en Lockdown por una revisión de seguridad. El acceso se restablecerá al finalizar.']
  }[activeMode] || ['Portal temporalmente no disponible', 'El acceso se reanudará pronto.'];
  title.textContent = copy[0];
  const subtitle=overlay.querySelector('h2'),kicker=overlay.querySelector('.site-mode-kicker');
  kicker.hidden=activeMode==='update';subtitle.hidden=activeMode!=='update';
  if(activeMode==='update'){
    const [heading,description]=copy[1].split('\n');subtitle.textContent=heading;message.textContent=description;
  }else{subtitle.textContent='';message.textContent=copy[1]}
  [...document.body.children].filter(element => element !== overlay && element.tagName !== 'SCRIPT').forEach(element => { element.inert = true; element.dataset.siteModeInert = 'true'; });
  if (activeMode === 'lockdown' && uid && !developer && !signOutInProgress) {
    signOutInProgress = true;
    signOut(auth).catch(() => {}).finally(() => { signOutInProgress = false; });
  }
}

onAuthStateChanged(auth, async user => {
  authChecked=false;uid=user&&!user.isAnonymous?user.uid:null;
  const checkedUid=uid,authorized=await isAuthorizedDeveloper(checkedUid);
  if(uid!==checkedUid)return;
  developer=authorized;authChecked=true;applyGlobalMode();
});
onSnapshot(doc(db, 'siteStatus', 'global'), snapshot => {
  activeMode = snapshot.exists() ? snapshot.data().mode || 'normal' : 'normal';
  applyGlobalMode();
}, error => console.warn('No se pudo consultar el estado global del portal.', error.code || error.message));
