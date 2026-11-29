import {auth,db} from './firebase-config.js';
import {onAuthStateChanged,signInAnonymously} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,getDoc,getDocs,setDoc,deleteDoc,serverTimestamp,onSnapshot,collection,query,where,limit} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const $=id=>document.getElementById(id);
const uid=new URLSearchParams(location.search).get('uid')||'';
const badgeNames={featured:'Destacado',hunter:'Cazador de errores',detective:'Detective',helper:'Ayudante',developer:'Desarrollador',gob:'GOB',administrator:'Administrador'};
let targetProfile=null,viewer=null,followRef=null;
let resolveAuthReady;
const authReady=new Promise(resolve=>{resolveAuthReady=resolve});
const followId=(follower,target)=>`${follower}_${target}`;

function showError(message){$('public-profile-loading').textContent=message}
function renderBadges(profile){
  const badges=new Set(Array.isArray(profile.badges)?profile.badges:[]);
  if(profile.developerBadge===true)badges.add('developer');
  if(profile.rank==='GOB')badges.add('gob');
  if(!badges.size){$('public-badges').textContent='';$('public-unlocked-badges').textContent='Sin insignias registradas.';return}
  const names=[...badges].map(key=>badgeNames[key]).filter(Boolean);
  $('public-unlocked-badges').textContent=names.join(' · ')||'Sin insignias registradas.';
  const fragment=document.createDocumentFragment();
  for(const name of names){const chip=document.createElement('span');chip.className='public-badge-chip';chip.textContent=name;fragment.append(chip)}
  $('public-badges').replaceChildren(fragment);
}

async function loadProfile(){
  if(!uid||uid.length>128){showError('El enlace no contiene un identificador de perfil válido.');return}
  try{
    const snapshot=await getDoc(doc(db,'publicProfiles',uid));
    if(!snapshot.exists()){showError('Este perfil no está disponible.');return}
    targetProfile=snapshot.data();
    document.title=`${targetProfile.visibleName||'Perfil'} · Perfil Público`;
    $('public-name').textContent=targetProfile.visibleName||'Usuario';
    $('public-avatar-initial').textContent=(targetProfile.visibleName||'U').slice(0,1).toLocaleUpperCase('es');
    $('public-address-as').textContent=({hombre:'Hombre',mujer:'Mujer',otro:'Otro'})[targetProfile.addressAs]||'No especificado';
    $('public-bio').textContent=targetProfile.bio||'Sin biografía.';
    $('public-rank').textContent=targetProfile.rank==='Equipo de Desarrollo'?'Desarrollador':(targetProfile.rank||'Usuario');
    $('public-followers-count').textContent=targetProfile.followersCount||0;
    $('public-following-count').textContent=targetProfile.followingCount||0;
    renderBadges(targetProfile);
    if(targetProfile.bioGifUrl){$('public-bio-gif').src=targetProfile.bioGifUrl;$('public-gif-row').hidden=false}
    $('public-profile-loading').hidden=true;$('public-profile-content').hidden=false;
    onSnapshot(doc(db,'publicProfiles',uid),latest=>{if(latest.exists()){targetProfile=latest.data();$('public-followers-count').textContent=targetProfile.followersCount||0;$('public-following-count').textContent=targetProfile.followingCount||0}});
    try{
      const media=await getDoc(doc(db,'publicProfiles',uid,'media','images'));
      if(media.exists()){
        const images=media.data();
        if(images.bannerData)$('public-profile-banner').style.backgroundImage=`linear-gradient(90deg,#102b4055,#102b4011),url("${images.bannerData}")`;
        if(images.avatarData){$('public-avatar').src=images.avatarData;$('public-avatar').hidden=false;$('public-avatar-initial').hidden=true}
      }
    }catch{}
  }catch(error){showError(`No se pudo cargar el perfil. Código: ${error.code||'error'}`)}
}

function renderFollowState(){
  const button=$('follow-profile');
  if(!targetProfile)return;
  if(viewer?.uid===uid){button.hidden=true;return}
  button.hidden=false;
  if(!viewer||viewer.isAnonymous){button.textContent='INICIA SESIÓN PARA SEGUIR';button.dataset.following='false';return}
  getDocs(query(collection(db,'profileFollows'),where('followerUid','==',viewer.uid),where('targetUid','==',uid),limit(1))).then(snapshot=>{
    const following=!snapshot.empty;button.dataset.following=String(following);
    button.textContent=following?'DEJAR DE SEGUIR':'SEGUIR';button.classList.toggle('is-following',following);
  }).catch(error=>{$('public-profile-status').textContent=`No se pudo consultar el seguimiento. Código: ${error.code||'error'}`});
}

loadProfile();

$('follow-profile').addEventListener('click',async()=>{
  await authReady;
  if(!viewer||viewer.isAnonymous){
    const params=new URLSearchParams({return:`perfil-publico/?uid=${uid}`});
    location.href=new URL(`login/?${params}`,document.baseURI).href;return;
  }
  const button=$('follow-profile'),following=button.dataset.following==='true';button.disabled=true;
  try{
    if(following)await deleteDoc(followRef);
    else await setDoc(followRef,{followerUid:viewer.uid,targetUid:uid,createdAt:serverTimestamp()});
    button.dataset.following=String(!following);button.textContent=following?'SEGUIR':'DEJAR DE SEGUIR';button.classList.toggle('is-following',!following);
    $('public-profile-status').textContent=following?'Dejaste de seguir este perfil.':'Ahora sigues este perfil.';
  }catch(error){$('public-profile-status').textContent=error.code==='permission-denied'?'No se pudo actualizar el seguimiento. Comprueba que hayas publicado las reglas de Firestore y que el portal esté en modo normal.':`No se pudo actualizar el seguimiento. Código: ${error.code||'error'}`}
  finally{button.disabled=false}
});

$('report-profile').addEventListener('click',async()=>{
  await authReady;
  $('profile-report-status').textContent='';$('report-reason').value='';$('report-detail').value='';$('report-detail-field').hidden=true;$('profile-report-dialog').hidden=false;
  if(!viewer){try{viewer=(await signInAnonymously(auth)).user}catch(error){$('profile-report-status').textContent=`No se pudo preparar el reporte. Código: ${error.code||'error'}`}}
  if(viewer?.uid===uid){$('profile-report-status').textContent='No puedes reportar tu propio perfil.';$('profile-report-form').hidden=true}else $('profile-report-form').hidden=false;
});
$('report-reason').addEventListener('change',()=>{
  const other=$('report-reason').value==='Otro';$('report-detail-field').hidden=!other;$('report-detail').required=other;
});
$('profile-report-form').addEventListener('submit',async event=>{
  event.preventDefault();
  if(!viewer){$('profile-report-status').textContent='Inicia sesión o inténtalo de nuevo para enviar el reporte.';return}
  const reason=$('report-reason').value,detail=$('report-detail').value.trim();
  if(!reason||(reason==='Otro'&&!detail)){ $('profile-report-status').textContent='Selecciona un motivo y completa su detalle si elegiste “Otro”.';return }
  const button=$('profile-report-form').querySelector('[type="submit"]');button.disabled=true;
  try{
    const reportRef=doc(db,'profileReports',followId(viewer.uid,uid));
    await setDoc(reportRef,{reporterUid:viewer.uid,targetUid:uid,reason,detail:reason==='Otro'?detail:'',createdAt:serverTimestamp()});
    $('profile-report-status').textContent='Reporte enviado. Gracias por ayudar a cuidar la comunidad.';
    $('profile-report-form').querySelector('[type="submit"]').hidden=true;
  }catch(error){$('profile-report-status').textContent=error.code==='permission-denied'?'El reporte ya fue enviado desde esta cuenta o Firestore rechazó la solicitud. Comprueba que las reglas estén publicadas.':`No se pudo enviar el reporte. Código: ${error.code||'error'}`}
  finally{button.disabled=false}
});

onAuthStateChanged(auth,user=>{
  viewer=user;
  resolveAuthReady(user);
  if(user&&uid&&user.uid!==uid)followRef=doc(db,'profileFollows',followId(user.uid,uid));
  renderFollowState();
});
