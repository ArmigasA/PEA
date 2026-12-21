import {isAuthorizedDeveloper,OWNER_UID} from './developer-access.js';
import {builtins,loadCatalog} from './collectibles.js';
import {app,auth,db,fcmVapidKey} from './firebase-config.js';
import {saveUserSettings} from './settings-store.js';
import {onAuthStateChanged,EmailAuthProvider,GoogleAuthProvider,reauthenticateWithCredential,reauthenticateWithPopup,updateEmail,updatePassword,deleteUser,signOut,getIdToken} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,getDoc,setDoc,serverTimestamp,deleteDoc,deleteField,collection,getDocs,query,where,writeBatch,onSnapshot,limit,startAfter} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {getMessaging,getToken,deleteToken,isSupported} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js';

const $=id=>document.getElementById(id);
let user=null,profile={},saveTimer,pushToken='';
const DEVELOPER_UIDS=new Set([OWNER_UID]);
let developerAuthorized=false;
const isReservedDeveloperName=value=>/^(admin|ad|desarrollador)$/i.test(value.trim());
let settings={theme:'system',font:'sans',notifications:false,linkCheck:false,colorblind:false,vision:false,epilepsy:false,visualMode:'standard',snowCount:70,rgbIntensity:45,animations:true};
const setStatus=(message,error=false)=>{const el=$('profile-save-status');el.textContent=message;el.classList.toggle('is-error',error)};

if(document.body.classList.contains('view-functions')){
  const grid=document.querySelector('.effects-extras-grid');
  if(grid){
    const card=document.createElement('article');card.className='profile-info experimental-card';
    card.innerHTML='<span class="experimental-label">BETA</span><h3>¿Que son las Funciones Experimentales?</h3><p>Las funciones Experimentales son elementos que se encuentran aun en fase de desarrollo (Testeo) y pueden fallar. Al habilitar esto, se puede acceder a contenido y funciones que los Desarrolladores están diseñando o Modificando antes de su Lanzamiento oficial.</p><button type="button" id="experimental-toggle" aria-pressed="false">HABILITAR FUNCIONES EXPERIMENTALES (BETA)</button><p id="experimental-status" role="status"></p>';
    grid.insertAdjacentElement('afterend',card);
    const toggle=$('experimental-toggle'),status=$('experimental-status');
    toggle.disabled=true;
    toggle.addEventListener('click',async()=>{
      if(!user)return;
      const previous=settings.experimental===true;
      settings.experimental=!previous;toggle.disabled=true;
      try{
        await saveUserSettings(user.uid,settings);
        try{localStorage.setItem('pea-settings-cache-'+user.uid,JSON.stringify(settings))}catch{}
        toggle.setAttribute('aria-pressed',String(settings.experimental));
        toggle.textContent=settings.experimental?'DESHABILITAR FUNCIONES EXPERIMENTALES (BETA)':'HABILITAR FUNCIONES EXPERIMENTALES (BETA)';
        status.textContent=settings.experimental?'Funciones experimentales habilitadas.':'Funciones experimentales deshabilitadas.';
        document.dispatchEvent(new CustomEvent('pea-experimental-updated',{detail:{enabled:settings.experimental}}));
      }catch(error){settings.experimental=previous;status.textContent='No se pudo guardar la preferencia. Código: '+(error.code||'error')}
      finally{toggle.disabled=false}
    });
  }
}

function applySettings(){
  localStorage.setItem('pea-site-settings',JSON.stringify(settings));
  localStorage.setItem('anerica-visual-mode',settings.visualMode||'standard');
  document.body.classList.toggle('theme-dark',settings.theme==='dark'||(settings.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches));
  document.body.classList.toggle('font-serif',settings.font==='serif');
  document.body.classList.toggle('font-dyslexic',settings.font==='dyslexic');
  document.body.classList.toggle('colorblind',settings.colorblind===true);
  document.body.classList.toggle('vision-assist',settings.vision===true);
  document.body.classList.remove('ancient','console','christmas','infantil','kawaii','epilepsy-safe');
  if(settings.visualMode&&settings.visualMode!=='standard')document.body.classList.add(settings.visualMode);
  document.body.classList.toggle('epilepsy-safe',settings.epilepsy===true);
  document.body.classList.toggle('effects-static',settings.animations===false);
  document.documentElement.style.setProperty('--pea-font-scale',String(Math.max(85,Math.min(130,Number(settings.fontScale)||100))/100));
  const intensity=Math.max(0,Math.min(100,Number(settings.rgbIntensity)||0));document.body.style.setProperty('--rgb-intensity',String(intensity/100));document.body.style.setProperty('--rgb-glow',`${Math.round(intensity*.06)}px`);
  document.dispatchEvent(new CustomEvent('pea-effects-updated',{detail:{settings}}));
}
function renderGifPreview(value){
  const preview=$('dev-gif-preview');
  if(!preview)return;
  try{const url=new URL(value);if(url.protocol==='https:'&&!url.search&&!url.hash&&['media.giphy.com','i.giphy.com'].includes(url.hostname)&&url.pathname.toLowerCase().endsWith('.gif')){preview.src=url.href;preview.hidden=false;return}}catch{}
  preview.removeAttribute('src');preview.hidden=true;
}
function fill(){
  if($('experimental-toggle')){
    const enabled=settings.experimental===true;
    $('experimental-toggle').setAttribute('aria-pressed',String(enabled));
    $('experimental-toggle').textContent=enabled?'DESHABILITAR FUNCIONES EXPERIMENTALES (BETA)':'HABILITAR FUNCIONES EXPERIMENTALES (BETA)';
  }
  const name=profile.visibleName||user.displayName||user.email?.split('@')[0]||'Usuario';
  $('visible-name').value=profile.visibleName||'';
  $('profile-heading').textContent=name;
  $('welcome-name').textContent=name;
  $('signed-user-name').textContent=name;
  $('avatar-initial').textContent=(name[0]||'U').toLocaleUpperCase('es');
  $('bio').value=profile.bio||'';
  $('bio-count').value=$('bio').value.length;
  if(profile.rank==='Padre')profile.rank='Adulto';
  if(profile.rank==='GOB'){profile.rank='Usuario';profile.badges=[];}
  const managedRank=profile.rank==='Equipo de Desarrollo';
  $('rank').hidden=managedRank;$('rank').disabled=managedRank;$('editable-rank-field').hidden=managedRank;
  $('managed-rank-field').hidden=!managedRank;
  $('managed-rank-display').value=profile.rank==='Equipo de Desarrollo'?'Desarrollador':(profile.rank||'Usuario');
  $('rank').value=managedRank?'':(profile.rank||'');
  $('parental-dashboard-link').hidden=!['Adulto','Equipo de Desarrollo','Estudiante'].includes(profile.rank);
  $('followers-count').textContent=profile.followersCount||0;$('following-count').textContent=profile.followingCount||0;
  const isDev=profile.rank==='Equipo de Desarrollo'&&profile.developerBadge===true;
  $('bio').maxLength=isDev?500:300;$('bio-max').textContent=isDev?'500':'300';
  $('dev-gif-field').hidden=!isDev;$('dev-gif-url').value=isDev?(profile.bioGifUrl||''):'';
  renderGifPreview(isDev?(profile.bioGifUrl||''):'');
  document.querySelectorAll('[data-address-as]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.addressAs===(profile.addressAs||settings.addressAs||''))));
  const developerBadge=$('developer-badge');
  if(developerBadge){
    developerBadge.hidden=!isDev;
    developerBadge.innerHTML='<img src="badge-equipo-desarrollo.png" alt="Insignia de Desarrollador">DESARROLLADOR';
    developerBadge.disabled=!isDev;
  }
  $('system-tab')?.toggleAttribute('hidden',!(isDev&&sessionStorage.getItem('pea-system-unlocked')==='true'));
  (profile.socialLinks||[]).forEach((value,index)=>{if(index<3)$(`social-${index+1}`).value=value});
  if(profile.avatarURL){$('avatar-preview').src=profile.avatarURL;$('avatar-preview').hidden=false;$('avatar-initial').hidden=true;const header=$('header-avatar');if(header){header.src=profile.avatarURL;header.hidden=false;$('profile-initial').hidden=true}}
  if(profile.bannerURL)$('profile-cover').style.backgroundImage=`linear-gradient(90deg,#102b40aa,#102b4044),url("${profile.bannerURL}")`;
  $('theme-setting').value=settings.theme||'system';$('font-setting').value=settings.font||'sans';
    $('notifications-setting').checked=Boolean(settings.notifications);$('link-check-setting').checked=true;$('link-check-setting').disabled=true;
  $('language-select').value=settings.language||localStorage.getItem('pea-language')||'es';document.dispatchEvent(new CustomEvent('pea-language-change',{detail:{language:$('language-select').value}}));
  $('colorblind-toggle').setAttribute('aria-pressed',String(Boolean(settings.colorblind)));
  $('vision-toggle').setAttribute('aria-pressed',String(Boolean(settings.vision)));
  $('vision-help').hidden=!settings.vision;$('speak-page').hidden=!settings.vision;
  $('epilepsy-toggle').setAttribute('aria-pressed',String(Boolean(settings.epilepsy)));
  $('snow-count').value=settings.snowCount??70;$('snow-count-output').value=settings.snowCount??70;
  $('rgb-intensity').value=settings.rgbIntensity??45;$('rgb-intensity-output').value=settings.rgbIntensity??45;
  if($('font-scale-setting')){$('font-scale-setting').value=settings.fontScale??100;$('font-scale-output').value=`${settings.fontScale??100}%`}
  $('animations-toggle').checked=settings.animations!==false;
  document.querySelectorAll('[data-visual-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.visualMode===(settings.visualMode||'standard'))));
  document.querySelectorAll('[name="visual-mode"]').forEach(r=>r.checked=r.value===(settings.visualMode||'standard'));
}
async function load(){
  const profileCacheKey=`pea-profile-cache-${user.uid}`,settingsCacheKey=`pea-settings-cache-${user.uid}`;
  try{profile=JSON.parse(localStorage.getItem(profileCacheKey)||'{}')}catch{profile={}}
  delete profile.publicId;
  try{settings={...settings,...JSON.parse(localStorage.getItem('pea-site-settings')||'{}'),...JSON.parse(localStorage.getItem(settingsCacheKey)||'{}')}}catch{}
  // Experimental access belongs to the signed-in account and is confirmed remotely.
  settings.experimental=false;
  profile.avatarURL=localStorage.getItem(`pea-avatar-${user.uid}`)||null;profile.bannerURL=localStorage.getItem(`pea-banner-${user.uid}`)||null;
  try { fill(); applySettings(); }
  catch(error) { console.error('Profile initial render failed',error); if($('profile-save-status'))setStatus('Se abrió el perfil, pero algunas opciones no pudieron cargarse. Recarga la página para reintentarlo.',true); }
  if($('profile-loading'))$('profile-loading').hidden=true;
  if($('profile-content'))$('profile-content').hidden=false;

  // Firestore is a background refresh: slow/offline reads must never block the profile UI.
  void Promise.allSettled([getDoc(doc(db,'publicProfiles',user.uid)),getDoc(doc(db,'users',user.uid))]).then(([publicResult,privateResult])=>{
    if(publicResult.status==='fulfilled'&&publicResult.value.exists()){
      profile={...profile,...publicResult.value.data()};
      if(Object.hasOwn(profile,'publicId')){
        delete profile.publicId;
        void setDoc(doc(db,'publicProfiles',user.uid),{publicId:deleteField(),updatedAt:serverTimestamp()},{merge:true}).catch(()=>{});
      }
      if(profile.rank==='Padre')profile.rank='Adulto';
      try{localStorage.setItem(profileCacheKey,JSON.stringify(profile))}catch{}
    }
    if(privateResult.status==='fulfilled'&&privateResult.value.exists()){
      settings={...settings,...(privateResult.value.data().settings||{})};
      try{localStorage.setItem(settingsCacheKey,JSON.stringify(settings))}catch{}
    }
    if(privateResult.status==='fulfilled'){
      settings.experimental=privateResult.value.data()?.settings?.experimental===true;
    }
    if($('experimental-toggle')){
      $('experimental-toggle').disabled=privateResult.status!=='fulfilled';
      if(privateResult.status==='rejected')$('experimental-status').textContent='No se pudo cargar la preferencia. Recarga para reintentar.';
    }
    fill();applySettings();
    if(publicResult.status==='rejected'||privateResult.status==='rejected')setStatus('Perfil visible. Algunas preferencias no se pudieron sincronizar; puedes volver a intentarlo más tarde.',true);
  });

  try{onSnapshot(doc(db,'publicProfiles',user.uid),snapshot=>{if(snapshot.exists()){const latest=snapshot.data();profile.followersCount=latest.followersCount||0;profile.followingCount=latest.followingCount||0;$('followers-count').textContent=profile.followersCount;$('following-count').textContent=profile.followingCount;try{localStorage.setItem(profileCacheKey,JSON.stringify(profile))}catch{}}},()=>{});}catch{}
  void Promise.allSettled([getDoc(doc(db,'publicProfiles',user.uid,'media','images')),getDocs(collection(db,'users',user.uid,'pushTokens'))]).then(([mediaResult,pushResult])=>{
      if(mediaResult.status==='fulfilled'&&mediaResult.value.exists()){
        const media=mediaResult.value.data();profile.avatarURL=media.avatarData||null;profile.bannerURL=media.bannerData||null;
        cacheImage('avatar',profile.avatarURL);cacheImage('banner',profile.bannerURL);
        if(profile.avatarURL){$('avatar-preview').src=profile.avatarURL;$('avatar-preview').hidden=false;$('avatar-initial').hidden=true;const header=$('header-avatar');if(header){header.src=profile.avatarURL;header.hidden=false;$('profile-initial').hidden=true}}
        if(profile.bannerURL)$('profile-cover').style.backgroundImage=`linear-gradient(90deg,#102b40aa,#102b4044),url("${profile.bannerURL}")`;
      }
      const pushSnap=pushResult.status==='fulfilled'?pushResult.value:null;pushToken=pushSnap?.docs[0]?.data().token||'';
      $('copy-push-token').hidden=!pushToken;$('push-status').textContent=pushToken?'Este navegador está registrado para notificaciones push':'';
    });
}
const shareProfileButton=$('share-profile');
shareProfileButton?.addEventListener('click',async()=>{
  const status=$('share-profile-status');
  const link=new URL(`perfil-publico/?uid=${encodeURIComponent(user.uid)}`,document.baseURI).href;
  try{await navigator.clipboard.writeText(link);status.textContent='Enlace del perfil copiado. Cualquier persona con el enlace podrá verlo.'}
  catch{const anchor=document.createElement('a');anchor.href=link;anchor.textContent=link;anchor.rel='noopener';status.replaceChildren(document.createTextNode('Copia este enlace para compartir tu perfil: '),anchor)}
});
let followListCursor=null,followListKind='';
async function showFollowList(kind,append=false){
  const dialog=$('follow-list-dialog'),content=$('follow-list-content');
  if(!append){followListCursor=null;followListKind=kind;content.replaceChildren()}
  $('follow-list-title').textContent=kind==='followers'?'Seguidores':'Seguidos';
  if(!append)content.textContent='Cargando lista…';dialog.hidden=false;
  try{
    const field=kind==='followers'?'targetUid':'followerUid';
    const constraints=[where(field,'==',user.uid)];if(followListCursor)constraints.push(startAfter(followListCursor));constraints.push(limit(50));
    const snapshot=await getDocs(query(collection(db,'profileFollows'),...constraints));
    if(snapshot.empty&&!append){content.textContent=kind==='followers'?'Todavía no tienes seguidores.':'Todavía no sigues a otros perfiles.';return}
    if(snapshot.docs.length)followListCursor=snapshot.docs[snapshot.docs.length-1];
    const entries=await Promise.all(snapshot.docs.map(async item=>{
      const relation=item.data(),otherUid=kind==='followers'?relation.followerUid:relation.targetUid;
      const other=await getDoc(doc(db,'publicProfiles',otherUid));
      return{uid:otherUid,data:other.exists()?other.data():null};
    }));
    let list=content.querySelector('.follow-list');if(!list){list=document.createElement('ul');list.className='follow-list';content.replaceChildren(list)}
    for(const entry of entries){if(!entry.data)continue;const li=document.createElement('li'),link=document.createElement('a');link.href=`perfil-publico/?uid=${encodeURIComponent(entry.uid)}`;link.textContent=entry.data.visibleName||'Perfil sin nombre';li.append(link);list.append(li)}
    content.querySelector('.follow-list-more')?.remove();
    if(snapshot.docs.length===50){const more=document.createElement('button');more.type='button';more.className='follow-list-more';more.textContent='CARGAR MÁS';more.addEventListener('click',()=>showFollowList(followListKind,true));content.append(more)}
  }catch(error){content.textContent=`No se pudo cargar la lista. Código: ${error.code||'error'}`}
}
$('followers-count-button')?.addEventListener('click',()=>showFollowList('followers'));
$('following-count-button')?.addEventListener('click',()=>showFollowList('following'));
function collectProfile(){const rank=profile.rank==='Equipo de Desarrollo'?profile.rank:$('rank').value,isDev=rank==='Equipo de Desarrollo';return{visibleName:$('visible-name').value.trim(),bio:$('bio').value.trim(),addressAs:settings.addressAs||profile.addressAs||'',bioGifUrl:isDev?($('dev-gif-url')?.value.trim()||''):'',socialLinks:[1,2,3].map(i=>$(`social-${i}`)?.value.trim()||'').filter(Boolean),rank,developerBadge:isDev,badges:isDev?['developer']:[],updatedAt:serverTimestamp()}}
function queueProfileSave(){
  clearTimeout(saveTimer);
  const name=$('visible-name').value.trim()||'Mi Perfil';
  $('profile-heading').textContent=name;$('welcome-name').textContent=name;$('avatar-initial').textContent=(name[0]||'U').toLocaleUpperCase('es');
  const reserved=isReservedDeveloperName(name),developerRole=profile.rank==='Equipo de Desarrollo';
  if($('developer-badge'))$('developer-badge').hidden=!developerRole;
  if(reserved&&!developerAuthorized){setStatus('Ese nombre requiere el acceso autorizado del Equipo de Desarrollo.',true);return}
  if($('parental-dashboard-link'))$('parental-dashboard-link').hidden=!['Adulto','Equipo de Desarrollo','Estudiante'].includes(profile.rank||$('rank').value);
  $('bio-count').value=$('bio').value.length;setStatus('Guardando cambios…');
  saveTimer=setTimeout(async()=>{
    const data=collectProfile();
    if(!data.visibleName||!data.rank){setStatus('Completa Nombre Visible y Rango para guardar.',true);return}
    if(data.bio.length>(data.rank==='Equipo de Desarrollo'?500:300)){setStatus('La biografía supera el máximo permitido para tu rango.',true);return}
    try{for(const value of data.socialLinks){const url=new URL(value);if(!['http:','https:'].includes(url.protocol))throw new Error('invalid-url')}
      if(data.bioGifUrl){const gif=new URL(data.bioGifUrl);if(gif.protocol!=='https:'||gif.search||gif.hash||!['media.giphy.com','i.giphy.com'].includes(gif.hostname)||!gif.pathname.toLowerCase().endsWith('.gif'))throw new Error('invalid-gif')}
      await setDoc(doc(db,'publicProfiles',user.uid),{...data,publicId:deleteField()},{merge:true});profile={...profile,...data};try{localStorage.setItem(`pea-profile-cache-${user.uid}`,JSON.stringify(profile))}catch{}setStatus('Perfil guardado automáticamente.');
    }catch(error){setStatus(error.message==='invalid-url'?'Las redes deben ser enlaces http o https.':error.message==='invalid-gif'?'Usa un enlace directo .gif de media.giphy.com o i.giphy.com.':`No se pudo guardar el perfil. Código: ${error.code||'revisa reglas de Firestore'}`,true)}
  },700);
}
for(const id of ['visible-name','bio','social-1','social-2','social-3','rank','dev-gif-url']){ const field=$(id); if(!field)continue; field.addEventListener('input',queueProfileSave);field.addEventListener('change',queueProfileSave); }
$('visible-name')?.addEventListener('blur',()=>{if(isReservedDeveloperName($('visible-name').value)&&!developerAuthorized)openDeveloperGate()});
$('rank')?.addEventListener('change',queueProfileSave);
function openDeveloperGate(){
  const allowed=DEVELOPER_UIDS.has(user.uid);$('developer-gate').hidden=false;$('developer-password').value='';$('developer-login-form').hidden=!allowed;$('developer-password').disabled=!allowed;
  $('developer-gate-status').textContent=allowed?'Confirma tu contraseña de Firebase.':'Esta cuenta de Firebase todavía no está autorizada para el acceso del equipo.';
}
$('developer-cancel')?.addEventListener('click',()=>{$('developer-gate').hidden=true;$('visible-name').value=profile.visibleName||'';$('rank').value=profile.rank==='Equipo de Desarrollo'?'':(profile.rank||'');$('managed-rank-display').value=profile.rank==='Equipo de Desarrollo'?'Desarrollador':(profile.rank||'Usuario');$('profile-heading').textContent=profile.visibleName||'Mi Perfil';setStatus('No se aplicaron los cambios reservados.')});
$('developer-login-form')?.addEventListener('submit',async event=>{event.preventDefault();if(!DEVELOPER_UIDS.has(user.uid)){openDeveloperGate();return}if(!user.providerData.some(provider=>provider.providerId==='password')){$('developer-gate-status').textContent='Esta verificación requiere una cuenta Firebase con correo y contraseña.';return}try{const credential=EmailAuthProvider.credential(user.email,$('developer-password').value);await reauthenticateWithCredential(user,credential);developerAuthorized=true;$('developer-gate').hidden=true;if($('developer-badge'))$('developer-badge').hidden=profile.rank!=='Equipo de Desarrollo';queueProfileSave()}catch(error){$('developer-gate-status').textContent=error.code==='auth/invalid-credential'?'Contraseña incorrecta.':'No se pudo confirmar el acceso. Revisa la cuenta Firebase.'}});
$('bio')?.addEventListener('input',()=>{if($('bio-count'))$('bio-count').value=$('bio').value.length});
document.querySelectorAll('[data-address-as]').forEach(button=>button.addEventListener('click',async()=>{
  settings.addressAs=button.dataset.addressAs;
  profile.addressAs=settings.addressAs;
  document.querySelectorAll('[data-address-as]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  queueProfileSave();
  await saveSettings();
}));
$('dev-gif-url')?.addEventListener('input',()=>renderGifPreview($('dev-gif-url').value.trim()));
const emojiGrid=$('emoji-grid');
if(emojiGrid)['😀','😄','😁','😊','🥰','😍','🤩','😎','😂','🤣','😉','🙌','👏','🤝','👍','✨','⭐','🌟','🎉','🎊','❤️','🧡','💛','💚','💙','💜','🖤','🤍','💖','💯','🔥','🌈','📚','📝','🎓','💡','🧠','☕','🛡️','🏆','🔎','🐱','🐶','🦊','🐸','🌸','🌻','🍀','🍎','🍰','🍪','🍬','🧱','⚔️','🏰','🌙','☀️','🌍','🪄','🧩','🫶'].forEach(emoji=>{
  const item=document.createElement('button');item.type='button';item.className='emoji-option';item.textContent=emoji;item.setAttribute('aria-label',`Insertar ${emoji}`);emojiGrid.append(item);
});
$('emoji-picker-toggle')?.addEventListener('click',()=>{$('emoji-picker').hidden=!$('emoji-picker').hidden;$('emoji-picker-toggle').setAttribute('aria-expanded',String(!$('emoji-picker').hidden))});
emojiGrid?.addEventListener('click',event=>{const item=event.target.closest('.emoji-option');if(!item)return;const field=$('bio'),start=field.selectionStart,end=field.selectionEnd;field.setRangeText(item.textContent,start,end,'end');$('bio-count').value=field.value.length;field.dispatchEvent(new Event('input',{bubbles:true}));field.focus()});
$('emoji-search')?.addEventListener('input',()=>{const term=$('emoji-search').value;emojiGrid.querySelectorAll('.emoji-option').forEach(item=>{item.hidden=Boolean(term)&&!item.textContent.includes(term)})});
function cacheImage(kind,value){if(!value)return;try{localStorage.setItem(`pea-${kind}-${user.uid}`,value)}catch{}}
function blobToDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)})}
async function compressImage(file,kind){
  const bitmap=await createImageBitmap(file),maxSide=kind==='avatar'?512:1400,maxHeight=kind==='avatar'?512:520,maxChars=kind==='avatar'?220000:500000;
  let scale=Math.min(1,maxSide/bitmap.width,maxHeight/bitmap.height);let data='';
  for(let attempt=0;attempt<8;attempt++){
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',Math.max(.4,.82-attempt*.07)));
    if(!blob)throw new Error('image-encode-failed');data=await blobToDataUrl(blob);if(data.length<=maxChars){bitmap.close();return data}scale*=.78;
  }
  bitmap.close();throw new Error('image-too-large');
}
async function uploadImage(inputId,kind){
  const file=$(inputId).files[0];if(!file)return;if(!$('visible-name').value.trim()||!(profile.rank||$('rank').value)){setStatus('Antes de subir imágenes, completa Nombre Visible y Rango.',true);return}
  if(!file.type.startsWith('image/')||file.size>12*1024*1024){setStatus('Elige una imagen de hasta 12 MB.',true);return}
  setStatus('Preparando y guardando imagen…');
  try{
    const url=await compressImage(file,kind);profile[kind==='avatar'?'avatarURL':'bannerURL']=url;
    await setDoc(doc(db,'publicProfiles',user.uid,'media','images'),{[kind==='avatar'?'avatarData':'bannerData']:url,updatedAt:serverTimestamp()},{merge:true});
    cacheImage(kind,url);
    if(kind==='avatar'){$('avatar-preview').src=url;$('avatar-preview').hidden=false;$('avatar-initial').hidden=true;const header=$('header-avatar');if(header){header.src=url;header.hidden=false;$('profile-initial').hidden=true}}
    else $('profile-cover').style.backgroundImage=`linear-gradient(90deg,#102b40aa,#102b4044),url("${url}")`;
    queueProfileSave();
  }catch(error){setStatus(error.message==='image-too-large'?'La imagen no se pudo reducir lo suficiente. Prueba con otra de menor resolución.':`No se pudo guardar la imagen. Código: ${error.code||error.message||'error'}`,true)}
}
$('avatar-file')?.addEventListener('change',()=>uploadImage('avatar-file','avatar'));
$('banner-file')?.addEventListener('change',()=>uploadImage('banner-file','banner'));
async function saveSettings(){
  settings.theme=$('theme-setting').value;settings.font=$('font-setting').value;
    settings.notifications=$('notifications-setting').checked;settings.linkCheck=true;
  applySettings();
  try{await saveUserSettings(user.uid,settings);try{localStorage.setItem(`pea-settings-cache-${user.uid}`,JSON.stringify(settings))}catch{}$('account-action-status').textContent='Preferencias guardadas.';document.dispatchEvent(new CustomEvent('pea-notifications-updated',{detail:{settings}}))}
  catch(error){$('account-action-status').textContent=`No se guardó la configuración. Código: ${error.code||'error'}`}
}
for(const id of ['theme-setting','font-setting','notifications-setting','link-check-setting'])$(id)?.addEventListener('change',async()=>{
  if(id==='notifications-setting'&&$('notifications-setting').checked){try{await enableBrowserNotifications()}catch(error){$('account-action-status').textContent=error.message}}
  if(id==='notifications-setting'&&!$('notifications-setting').checked)await disablePushSubscription();
  await saveSettings();
});
async function enableBrowserNotifications(){
  if(!('Notification'in window)||!('serviceWorker'in navigator)){settings.browserPush=false;$('account-action-status').textContent='Los avisos internos quedarán activados; este navegador no admite notificaciones push.';return}
  const permission=await Notification.requestPermission();if(permission!=='granted'){settings.browserPush=false;$('account-action-status').textContent='Los avisos internos quedan activados. No se concedió permiso para notificaciones del navegador.';return}
  if(!fcmVapidKey){settings.browserPush=false;$('account-action-status').textContent='Avisos internos activados. Para recibir push, falta agregar la clave Web Push de Firebase en firebase-config.js.';return}
  if(!await isSupported())throw new Error('Este navegador no admite Firebase Messaging. Los avisos internos seguirán activos.');
  const base=new URL('./',document.baseURI);
  const registration=await navigator.serviceWorker.register(new URL('firebase-messaging-sw.js',base).href,{scope:base.pathname,updateViaCache:'none'});const token=await getToken(getMessaging(app),{vapidKey:fcmVapidKey,serviceWorkerRegistration:registration});
  if(!token)throw new Error('Firebase no entregó un token de notificaciones.');const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));const id=[...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
  await setDoc(doc(db,'users',user.uid,'pushTokens',id),{token,updatedAt:serverTimestamp()});pushToken=token;$('copy-push-token').hidden=false;$('push-status').textContent='Token de prueba registrado en esta cuenta.';localStorage.setItem(`pea-push-token-${user.uid}`,id);settings.browserPush=true;$('account-action-status').textContent='Avisos del sitio y notificaciones del navegador activados.';
}
async function disablePushSubscription(){
  const id=localStorage.getItem(`pea-push-token-${user.uid}`);if(id)try{await deleteDoc(doc(db,'users',user.uid,'pushTokens',id))}catch{}
  try{if(await isSupported())await deleteToken(getMessaging(app))}catch{}
  localStorage.removeItem(`pea-push-token-${user.uid}`);pushToken='';$('copy-push-token').hidden=true;$('push-status').textContent='La suscripción push se quitó.';settings.browserPush=false;
}
$('copy-push-token')?.addEventListener('click',async()=>{if(!pushToken)return;try{await navigator.clipboard.writeText(pushToken);$('push-status').textContent='Token de prueba copiado. Úsalo solo en Firebase Console.'}catch{$('push-status').textContent=`Copia este token privado para la prueba: ${pushToken}`}});
async function persistEffectSettings(){applySettings();try{await saveUserSettings(user.uid,settings);if($('account-action-status'))$('account-action-status').textContent='Preferencias guardadas.'}catch(error){if($('account-action-status'))$('account-action-status').textContent=`No se guardaron las preferencias. Código: ${error.code||'error'}`}}
document.querySelectorAll('[data-visual-mode]').forEach(button=>button.addEventListener('click',async()=>{settings.visualMode=settings.visualMode===button.dataset.visualMode?'standard':button.dataset.visualMode;await persistEffectSettings()}));
for(const id of ['snow-count','rgb-intensity'])$(id)?.addEventListener('input',()=>{const key=id==='snow-count'?'snowCount':'rgbIntensity',out=id==='snow-count'?'snow-count-output':'rgb-intensity-output';settings[key]=Number($(id).value);if($(out))$(out).value=settings[key];applySettings()});
if($('font-scale-setting')){
  $('font-scale-setting').addEventListener('input',event=>{settings.fontScale=Number(event.target.value);$('font-scale-output').value=`${settings.fontScale}%`;applySettings()});
  $('font-scale-setting').addEventListener('change',persistEffectSettings);
}
for(const id of ['snow-count','rgb-intensity','animations-toggle'])$(id)?.addEventListener('change',async()=>{if(id==='animations-toggle')settings.animations=$(id).checked;else settings[id==='snow-count'?'snowCount':'rgbIntensity']=Number($(id).value);await persistEffectSettings()});
$('colorblind-toggle')?.addEventListener('click',async()=>{settings.colorblind=!settings.colorblind;$('colorblind-toggle').setAttribute('aria-pressed',String(settings.colorblind));await saveSettings()});
$('vision-toggle')?.addEventListener('click',async()=>{settings.vision=!settings.vision;$('vision-toggle').setAttribute('aria-pressed',String(settings.vision));$('vision-help').hidden=!settings.vision;$('speak-page').hidden=!settings.vision;await saveSettings()});
$('epilepsy-toggle')?.addEventListener('click',async()=>{settings.epilepsy=!settings.epilepsy;await persistEffectSettings()});
$('speak-page')?.addEventListener('click',()=>{if(!('speechSynthesis'in window)){setStatus('Este navegador no ofrece lectura de voz.',true);return}speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(document.querySelector('main').innerText))});
$('language-select')?.addEventListener('change',async event=>{settings.language=event.target.value;localStorage.setItem('pea-language',settings.language);document.dispatchEvent(new CustomEvent('pea-language-change',{detail:{language:settings.language}}));await saveSettings()});
let badgeTaps=0,badgeTimer;
$('developer-badge')?.addEventListener('click',()=>{if(profile.rank!=='Equipo de Desarrollo'||profile.developerBadge!==true)return;badgeTaps++;clearTimeout(badgeTimer);badgeTimer=setTimeout(()=>badgeTaps=0,2500);if(badgeTaps>=3){badgeTaps=0;sessionStorage.setItem('pea-system-unlocked','true');if($('system-tab')){$('system-tab').hidden=false;$('system-tab').focus()}setStatus('Sección SYSTEM habilitada para esta sesión.')}});
async function reauthenticate(){const provider=user.providerData[0]?.providerId;if(provider==='google.com')return reauthenticateWithPopup(user,new GoogleAuthProvider());const password=prompt('Confirma tu contraseña actual para continuar:');if(password===null)throw new Error('cancelled');return reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password))}
$('change-email')?.addEventListener('click',async()=>{const next=prompt('Ingresa el nuevo correo electrónico:');if(!next)return;try{await reauthenticate();await updateEmail(user,next);await getIdToken(user,true);await setDoc(doc(db,'users',user.uid),{uid:user.uid,email:next,updatedAt:serverTimestamp()},{merge:true});$('account-action-status').textContent='Correo actualizado.'}catch(error){$('account-action-status').textContent=`No se pudo cambiar el correo. Código: ${error.code||error.message}`}});
$('change-password')?.addEventListener('click',async()=>{const next=prompt('Nueva contraseña (6 a 25 caracteres, un número y una mayúscula):');if(!next)return;if(next.length<6||next.length>25||!/[0-9]/.test(next)||!/[A-ZÁÉÍÓÚÜÑ]/.test(next)){$('account-action-status').textContent='La contraseña no cumple los requisitos.';return}try{await reauthenticate();await updatePassword(user,next);$('account-action-status').textContent='Contraseña actualizada.'}catch(error){$('account-action-status').textContent=`No se pudo cambiar la contraseña. Código: ${error.code||error.message}`}});
function dateForExport(value){
  if(!value)return 'No disponible';
  const date=value instanceof Date?value:new Date(value);
  return Number.isNaN(date.getTime())?'No disponible':date.toLocaleString('es-AR',{dateStyle:'long',timeStyle:'short'});
}
function currentDeviceForExport(){
  const ua=navigator.userAgent||'';
  const type=/ipad|tablet/i.test(ua)||(/android/i.test(ua)&&!/mobile/i.test(ua))?'Tablet':/mobile|iphone|ipod|android/i.test(ua)?'Celular':'PC';
  const platform=/windows/i.test(ua)?'Windows':/mac os|macintosh/i.test(ua)?'macOS':/android/i.test(ua)?'Android':/iphone|ipad|ios/i.test(ua)?'iOS':/linux/i.test(ua)?'Linux':'Dispositivo';
  const browser=/edg\//i.test(ua)?'Microsoft Edge':/firefox\//i.test(ua)?'Mozilla Firefox':/chrome\//i.test(ua)?'Google Chrome':/safari\//i.test(ua)?'Safari':'Navegador web';
  return platform+' · '+browser+'\nÚltimo acceso de la cuenta: '+dateForExport(user.metadata.lastSignInTime)+'\nTipo: '+type+' (sesión de este dispositivo)';
}
$('download-data')?.addEventListener('click',async()=>{
  if(!user)return;
  const button=$('download-data');button.disabled=true;$('account-action-status').textContent='Preparando tu archivo de datos…';
  try{
    const [privateSnap,publicSnap,mediaSnap,collectionSnap]=await Promise.all([getDoc(doc(db,'users',user.uid)),getDoc(doc(db,'publicProfiles',user.uid)),getDoc(doc(db,'publicProfiles',user.uid,'media','images')),getDoc(doc(db,'userCollectibles',user.uid))]);
    const account=privateSnap.exists()?privateSnap.data():{};
    const profile=publicSnap.exists()?publicSnap.data():{};
    const media=mediaSnap.exists()?mediaSnap.data():{};
    const collectibles=collectionSnap.exists()?collectionSnap.data():{};
    const catalog=await loadCatalog().catch(()=>new Map(builtins.map(item=>[item.id,item])));
    const collectionNames=ids=>Array.isArray(ids)&&ids.length?ids.map(id=>catalog.get(id)?.name||id).join(', '):'Sin registros';
    const name=profile.visibleName||user.displayName||(user.email?user.email.split('@')[0]:'Usuario');
    const links=Array.isArray(profile.socialLinks)&&profile.socialLinks.length?profile.socialLinks.map((value,index)=>'  '+(index+1)+'. '+value).join('\n'):'  Sin enlaces registrados';
    const settings=account.settings||{};
    const preferences=['Proveedor de inicio de sesión: '+(account.provider||user.providerData[0]?.providerId||'No disponible'),'Tema: '+(settings.theme||'No especificado'),'Tipografía: '+(settings.font||'No especificada'),'Idioma: '+(settings.language||'No especificado'),'Notificaciones del sitio: '+(settings.notifications?'Activadas':'Desactivadas'),'Notificaciones del navegador: '+(settings.browserPush?'Activadas':'Desactivadas'),'Verificación de enlaces (SVL): '+(settings.linkCheck?'Activada':'Desactivada'),'Filtro para daltonismo: '+(settings.colorblind?'Activado':'Desactivado'),'Asistencia de visión: '+(settings.vision?'Activada':'Desactivada'),'Reducción de movimiento: '+(settings.epilepsy?'Activada':'Desactivada'),'Modo visual: '+(settings.visualMode||'Estándar'),'Generación de nieve: '+(settings.snowCount??70),'Intensidad RGB: '+(settings.rgbIntensity??45),'Animaciones: '+(settings.animations===false?'Desactivadas':'Activadas'),'Notificaciones marcadas como leídas: '+(Array.isArray(settings.notificationReadIds)?settings.notificationReadIds.length:0)].join('\n');
    const emitted=dateForExport(new Date());
    const content=['Datos de Cuenta ('+name+')','Fecha de Emisión: '+emitted,'','-----------------------------','','La siguiente información corresponde a una recopilación de los datos asociados a tu cuenta dentro del sitio web de la PEA (Portal Educativo Armiguense). El acceso a los datos privados de la cuenta está limitado a su titular; el Personal de Desarrollo solo puede consultar la información autorizada por las reglas del sitio para tareas de moderación y seguridad, conforme a las Políticas de Privacidad. Ante cualquier duda, puedes contactarte al Gmail: armigas.aa@gmail.com o solicitar la eliminación de tus datos según los Términos y Condiciones y las Políticas de Privacidad.','Este archivo contiene los datos de cuenta y perfil disponibles desde tu sesión. No incluye contraseñas, credenciales ni tokens de seguridad.','','-----------------------------','','Fecha de Registro: '+dateForExport(user.metadata.creationTime),'Correo Electrónico: '+(user.email||account.email||'No registrado'),'Nombre Visible: '+name,'Cómo le gusta que le digan: '+({hombre:'Hombre',mujer:'Mujer',otro:'Otro'})[profile.addressAs||account.settings?.addressAs]||'No especificado','Biografía: '+(profile.bio||'Sin biografía registrada'),'Rango: '+(profile.rank||'Usuario'),'Enlaces adheridos:',links,'Logros: '+collectionNames(collectibles.achievementIds),'Títulos: '+collectionNames(collectibles.titleIds),'Rango visual: '+(catalog.get(collectibles.rankId)?.name||'Sin rango personalizado'),'','Preferencias guardadas:',preferences,'','Imágenes del perfil:','Foto de perfil personalizada: '+(media.avatarData?'Sí':'No'),'Banner personalizado: '+(media.bannerData?'Sí':'No'),'','Dispositivos Conectados (Sesión Activa):',currentDeviceForExport(),'','Nota: el navegador informa únicamente sobre el dispositivo de esta sesión. El portal no mantiene un inventario completo de dispositivos conectados.'].join('\n');
    const blob=new Blob([content],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    const safeName=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'usuario';
    link.href=url;link.download='datos-cuenta-'+safeName+'.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('account-action-status').textContent='Se descargó el archivo .txt con los datos de tu cuenta y perfil.';
  }catch(error){$('account-action-status').textContent='No se pudieron solicitar los datos. Código: '+(error.code||'error')}
  finally{button.disabled=false}
});
$('delete-account')?.addEventListener('click',async()=>{if(!confirm('¿Seguro que quieres eliminar tu cuenta y perfil? Esta acción no se puede deshacer.'))return;try{await reauthenticate();const [asStudent,asParent,pushTokens]=await Promise.all([getDocs(query(collection(db,'parentLinks'),where('studentUid','==',user.uid))),getDocs(query(collection(db,'parentLinks'),where('parentUid','==',user.uid))),getDocs(collection(db,'users',user.uid,'pushTokens'))]);const links=new Map([...asStudent.docs,...asParent.docs].map(item=>[item.id,item]));for(const item of links.values()){const data=item.data(),slot=doc(db,'parentLinkSlots',data.studentUid),slotSnap=await getDoc(slot),batch=writeBatch(db);batch.delete(item.ref);if(slotSnap.exists()&&slotSnap.data().linkId===item.id)batch.delete(slot);await batch.commit()}await Promise.all(pushTokens.docs.map(item=>deleteDoc(item.ref)));await deleteDoc(doc(db,'botSuggestions',user.uid));await deleteDoc(doc(db,'userCollectibles',user.uid));await deleteDoc(doc(db,'publicProfiles',user.uid,'media','images'));await deleteDoc(doc(db,'publicProfiles',user.uid));const studyRecords=await getDocs(collection(db,'users',user.uid,'studyDays'));for(let offset=0;offset<studyRecords.docs.length;offset+=450){const batch=writeBatch(db);studyRecords.docs.slice(offset,offset+450).forEach(item=>batch.delete(item.ref));await batch.commit()}await deleteDoc(doc(db,'users',user.uid));localStorage.removeItem(`pea-avatar-${user.uid}`);localStorage.removeItem(`pea-banner-${user.uid}`);localStorage.removeItem(`pea-push-token-${user.uid}`);await deleteUser(user);location.href=new URL('./',document.baseURI).href}catch(error){$('account-action-status').textContent=`No se pudo eliminar la cuenta. Código: ${error.code||error.message}`}});
$('profile-signout')?.addEventListener('click',async()=>{await signOut(auth);location.href=new URL('login/',document.baseURI).href});
onAuthStateChanged(auth,authenticatedUser=>{if(!authenticatedUser||authenticatedUser.isAnonymous){location.href=new URL('login/?return=perfil/',document.baseURI).href;return}user=authenticatedUser;void isAuthorizedDeveloper(user.uid).then(ok=>{if(ok)DEVELOPER_UIDS.add(authenticatedUser.uid)});void load().catch(error=>{console.error('Profile load failed',error);if($('profile-loading'))$('profile-loading').hidden=true;if($('profile-content'))$('profile-content').hidden=false;if($('profile-save-status'))setStatus('No se pudieron sincronizar algunos datos. Puedes usar las opciones disponibles y volver a intentar más tarde.',true)})});



