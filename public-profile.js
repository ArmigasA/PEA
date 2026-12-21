import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,getDoc,getDocs,collection,query,where,limit,setDoc,deleteDoc,serverTimestamp,onSnapshot} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {builtins,loadCatalog,loadCollection} from './collectibles.js';
import {setupProfileReport} from './public-profile-report.js';

// PEA_PUBLIC_PROFILE_LAYOUT
if(!document.getElementById('achievement-dialog')||!document.getElementById('public-gender')){
  const old=document.getElementById('public-profile-content'), oldDialog=document.getElementById('profile-report-dialog');
  if(old){
    const template=document.createElement('template');
    template.innerHTML="<article id=\"public-profile-content\" class=\"public-profile-card\" hidden>\n  <div id=\"public-profile-banner\" class=\"public-profile-banner\">\n    <img id=\"public-banner-image\" alt=\"Banner del perfil\" hidden>\n  </div>\n  <div class=\"public-profile-identity\">\n    <div class=\"avatar-wrap public-avatar\">\n      <img id=\"public-avatar\" alt=\"Foto de perfil\" hidden>\n      <span id=\"public-avatar-initial\">U</span>\n    </div>\n    <div class=\"public-profile-name\">\n      <div class=\"public-name-line\"><h1 id=\"public-name\">Usuario</h1><span id=\"public-gender\" class=\"public-gender\" hidden></span></div>\n      <p class=\"public-rank-line\">Rango · <strong id=\"public-rank\">Usuario</strong></p>\n    </div>\n  </div>\n  <section class=\"profile-social-stats public-profile-stats\" aria-label=\"Actividad del perfil\">\n    <div><strong id=\"public-following-count\">0</strong><span>Seguidos</span></div>\n    <div><strong id=\"public-followers-count\">0</strong><span>Seguidores</span></div>\n    <button id=\"follow-profile\" class=\"follow-profile-button\" type=\"button\">SEGUIR</button>\n  </section>\n  <div class=\"public-profile-details public-profile-body\">\n    <section class=\"public-bio-panel\">\n      <h2>Biografía</h2>\n      <p id=\"public-bio\">Sin biografía.</p>\n    </section>\n    <div class=\"public-lower-grid\">\n      <section class=\"public-achievements-panel\">\n        <h2>Logros desbloqueados</h2>\n        <p class=\"public-section-hint\">Selecciona un logro para ver su descripción.</p>\n        <div id=\"public-achievements\" class=\"public-achievements\"></div>\n        <p id=\"public-achievements-empty\" class=\"public-section-hint\">Sin logros registrados.</p>\n      </section>\n      <aside class=\"public-side-panel\">\n        <section id=\"public-gif-row\" hidden>\n          <h2>GIF del perfil</h2>\n          <img id=\"public-bio-gif\" class=\"public-bio-gif\" alt=\"GIF del perfil\">\n        </section>\n        <div class=\"public-report-action\">\n          <button id=\"report-profile\" class=\"report-profile-button\" type=\"button\">REPORTAR USUARIO</button>\n          <p>¿Algo incumple las normas? Puedes enviar un reporte privado.</p>\n        </div>\n      </aside>\n    </div>\n    <p id=\"public-profile-status\" role=\"status\" aria-live=\"polite\"></p>\n  </div>\n</article>\n<dialog id=\"achievement-dialog\" class=\"public-modal\" aria-labelledby=\"achievement-title\">\n  <div class=\"public-modal-header\"><span class=\"public-modal-kicker\">LOGRO</span><button type=\"button\" class=\"public-modal-close\" data-dialog-close aria-label=\"Cerrar\">×</button></div>\n  <div class=\"achievement-detail\"><img id=\"achievement-image\" alt=\"\" hidden><div><h2 id=\"achievement-title\"></h2><p id=\"achievement-description\"></p></div></div>\n  <button type=\"button\" class=\"public-modal-secondary\" data-dialog-close>CERRAR</button>\n</dialog>\n<dialog id=\"profile-report-dialog\" class=\"public-modal report-modal\" aria-labelledby=\"report-title\">\n  <div class=\"public-modal-header\"><span class=\"public-modal-kicker\">MODERACIÓN</span><button type=\"button\" class=\"public-modal-close\" data-dialog-close aria-label=\"Cerrar reporte\">×</button></div>\n  <h2 id=\"report-title\">Reportar usuario</h2>\n  <p class=\"public-section-hint\">Elige el motivo. El Equipo de Desarrollo revisará el reporte de forma privada.</p>\n  <form id=\"profile-report-form\">\n    <fieldset class=\"report-reasons\"><legend>Motivo del reporte</legend>\n      <label><input type=\"radio\" name=\"report-reason\" value=\"Nombre Inadecuado\" required><span><strong>Nombre inadecuado</strong><small>El nombre visible contiene contenido inapropiado.</small></span></label>\n      <label><input type=\"radio\" name=\"report-reason\" value=\"Imágenes +18\"><span><strong>Imágenes +18</strong><small>El banner, avatar o GIF contiene material adulto.</small></span></label>\n      <label><input type=\"radio\" name=\"report-reason\" value=\"Incitaciones a la Violencia\"><span><strong>Incitaciones a la violencia</strong><small>El perfil promueve o amenaza con violencia.</small></span></label>\n      <label><input type=\"radio\" name=\"report-reason\" value=\"Enlaces Peligrosos\"><span><strong>Enlaces peligrosos</strong><small>Hay enlaces sospechosos o perjudiciales.</small></span></label>\n      <label><input type=\"radio\" name=\"report-reason\" value=\"Otro\"><span><strong>Otro</strong><small>Describe otro problema con el perfil.</small></span></label>\n    </fieldset>\n    <label id=\"report-detail-field\" class=\"report-detail-field\" hidden>Describe el problema\n      <textarea id=\"report-detail\" rows=\"3\" maxlength=\"500\" placeholder=\"No incluyas contraseñas ni datos personales.\"></textarea>\n      <small id=\"report-detail-count\">0 / 500</small>\n    </label>\n    <div class=\"public-modal-actions\"><button type=\"button\" class=\"public-modal-secondary\" data-dialog-close>CANCELAR</button><button class=\"public-modal-submit\" type=\"submit\">ENVIAR REPORTE</button></div>\n  </form>\n  <p id=\"profile-report-status\" role=\"status\" aria-live=\"polite\"></p>\n  <button id=\"report-finish\" type=\"button\" class=\"public-modal-secondary\" data-dialog-close hidden>CERRAR</button>\n</dialog>";
    oldDialog?.remove();old.replaceWith(template.content);
  }
}
if(!document.querySelector('link[href*="public-profile.css"]')){
  const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('public-profile.css',document.baseURI).href;document.head.append(link);
}

const $=id=>document.getElementById(id);
const uid=new URLSearchParams(location.search).get('uid')||'';
let targetProfile=null, resolveAuth;
const authReady=new Promise(resolve=>{resolveAuth=resolve});
const validUid=value=>Boolean(value&&value.length<=128&&!/[\/\s]/.test(value));
const followId=(follower,target)=>follower+'_'+target;
const genders={hombre:['♂','Hombre'],mujer:['♀','Mujer'],otro:['◇','Otro']};
function status(text){$('public-profile-status').textContent=text}
function showError(text){$('public-profile-loading').textContent=text}
function safeImage(value) {
  return typeof value==='string'&&(/^[\w.-]+\.(png|jpe?g|webp|gif)$/i.test(value)||
    /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value)||/^https:\/\/[^\s]+$/i.test(value));
}
function renderIdentity(profile) {
  const name=profile.visibleName||'Usuario';
  document.title=name+' · Perfil público';
  $('public-name').textContent=name;
  $('public-avatar-initial').textContent=name.slice(0,1).toLocaleUpperCase('es');
  const gender=genders[profile.addressAs], label=$('public-gender');
  label.hidden=!gender;
  if(gender){label.textContent=gender[0];label.title=gender[1];label.setAttribute('aria-label',gender[1])}
  $('public-bio').textContent=profile.bio||'Sin biografía.';
  $('public-rank').textContent=profile.rank==='Equipo de Desarrollo'?'Desarrollador':profile.rank==='GOB'?'Usuario':profile.rank||'Usuario';
  $('public-followers-count').textContent=profile.followersCount||0;
  $('public-following-count').textContent=profile.followingCount||0;
  const gif=$('public-bio-gif');
  if(profile.bioGifUrl&&/^https:\/\/(media|i)\.giphy\.com\/[^\s?#]+\.gif$/i.test(profile.bioGifUrl)){
    if(gif.src!==profile.bioGifUrl)gif.src=profile.bioGifUrl;
    $('public-gif-row').hidden=false;
  }else{$('public-gif-row').hidden=true;gif.removeAttribute('src')}
}
function showAchievement(item) {
  const dialog=$('achievement-dialog'), image=$('achievement-image');
  $('achievement-title').textContent=item.name;
  $('achievement-description').textContent=item.description||'Este logro no tiene una descripción registrada.';
  image.hidden=!safeImage(item.image);
  if(!image.hidden)image.src=item.image;else image.removeAttribute('src');
  dialog.showModal();
}
$('achievement-dialog').querySelectorAll('[data-dialog-close]').forEach(button=>button.addEventListener('click',()=>$('achievement-dialog').close()));
$('achievement-dialog').addEventListener('click',event=>{if(event.target===$('achievement-dialog'))$('achievement-dialog').close()});
let achievementGeneration=0;
async function renderAchievements(profile) {
  const generation=++achievementGeneration;
  let catalog=new Map(builtins.map(item=>[item.id,item])), grants={};
  const results=await Promise.allSettled([loadCatalog(),loadCollection(uid)]);
  if(generation!==achievementGeneration)return;
  if(results[0].status==='fulfilled')catalog=results[0].value;
  if(results[1].status==='fulfilled')grants=results[1].value;
  const ids=new Set([...(Array.isArray(grants.achievementIds)?grants.achievementIds:[]),
    ...(Array.isArray(profile.badges)?profile.badges:[])]);
  if(profile.developerBadge===true)ids.add('developer');
  const items=[...ids].map(id=>catalog.get(id)).filter(item=>item?.kind==='achievement');
  const host=$('public-achievements');host.replaceChildren();
  for(const item of items){
    const button=document.createElement('button');button.type='button';button.className='public-achievement';
    if(safeImage(item.image)){
      const image=document.createElement('img');image.src=item.image;image.alt='';image.loading='lazy';button.append(image);
    }else{
      const fallback=document.createElement('span');fallback.className='achievement-fallback';fallback.textContent='★';fallback.setAttribute('aria-hidden','true');button.append(fallback);
    }
    const name=document.createElement('span');name.textContent=item.name;button.append(name);
    button.addEventListener('click',()=>showAchievement(item));host.append(button);
  }
  $('public-achievements-empty').hidden=items.length>0;
  if(!items.length&&results[1].status==='rejected'&&!ids.size)$('public-achievements-empty').textContent='No se pudieron consultar los logros.';
}
async function loadProfile(){
  if(!validUid(uid)){showError('El enlace no contiene un identificador de perfil válido.');return}
  try{
    const ref=doc(db,'publicProfiles',uid), snapshot=await getDoc(ref);
    if(!snapshot.exists()){showError('Este perfil no está disponible.');return}
    targetProfile=snapshot.data();renderIdentity(targetProfile);void renderAchievements(targetProfile);
    $('public-profile-loading').hidden=true;$('public-profile-content').hidden=false;
    renderFollowState();
    onSnapshot(ref,latest=>{
      if(!latest.exists())return;
      const previous=targetProfile;targetProfile=latest.data();renderIdentity(targetProfile);
      if(JSON.stringify([previous?.badges,previous?.developerBadge])!==JSON.stringify([targetProfile.badges,targetProfile.developerBadge]))void renderAchievements(targetProfile);
    },()=>{});
    try{
      const media=await getDoc(doc(db,'publicProfiles',uid,'media','images'));
      if(media.exists()){
        const images=media.data();
        if(safeImage(images.bannerData)){
          $('public-banner-image').src=images.bannerData;$('public-banner-image').hidden=false;
        }
        if(safeImage(images.avatarData)){
          $('public-avatar').src=images.avatarData;$('public-avatar').hidden=false;$('public-avatar-initial').hidden=true;
        }
      }
    }catch{}
  }catch(error){showError('No se pudo cargar el perfil. Código: '+(error.code||'error'))}
}
let followGeneration=0;
async function renderFollowState(){
  const button=$('follow-profile'), viewer=auth.currentUser, generation=++followGeneration;
  if(!targetProfile)return;
  $('report-profile').hidden=viewer?.uid===uid;
  button.hidden=viewer?.uid===uid;
  if(button.hidden)return;
  if(!viewer||viewer.isAnonymous){button.textContent='INICIA SESIÓN PARA SEGUIR';button.dataset.following='false';return}
  button.disabled=true;
  try{
    const snap=await getDocs(query(collection(db,'profileFollows'),where('followerUid','==',viewer.uid),where('targetUid','==',uid),limit(1)));
    if(generation!==followGeneration)return;
    button.dataset.following=String(!snap.empty);button.textContent=!snap.empty?'DEJAR DE SEGUIR':'SEGUIR';
    button.classList.toggle('is-following',!snap.empty);
  }catch(error){if(generation===followGeneration)status('No se pudo consultar el seguimiento. Código: '+(error.code||'error'))}
  finally{if(generation===followGeneration)button.disabled=false}
}
$('follow-profile').addEventListener('click',async()=>{
  await authReady;
  const viewer=auth.currentUser;
  if(!viewer||viewer.isAnonymous){
    const params=new URLSearchParams({return:'perfil-publico/?uid='+encodeURIComponent(uid)});
    location.href=new URL('login/?'+params,document.baseURI).href;return;
  }
  if(viewer.uid===uid)return;
  const button=$('follow-profile'), following=button.dataset.following==='true', ref=doc(db,'profileFollows',followId(viewer.uid,uid));
  button.disabled=true;
  try{
    if(following)await deleteDoc(ref);
    else await setDoc(ref,{followerUid:viewer.uid,targetUid:uid,createdAt:serverTimestamp()});
    button.dataset.following=String(!following);button.textContent=following?'SEGUIR':'DEJAR DE SEGUIR';
    button.classList.toggle('is-following',!following);
    status(following?'Dejaste de seguir este perfil.':'Ahora sigues este perfil.');
  }catch(error){status('No se pudo actualizar el seguimiento. Código: '+(error.code||'error'))}
  finally{button.disabled=false}
});
setupProfileReport(uid,authReady);
onAuthStateChanged(auth,()=>{resolveAuth();void renderFollowState()});
void loadProfile();
