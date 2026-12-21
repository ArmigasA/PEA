import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,getDoc,getDocs,collection,query,where,limit,setDoc,deleteDoc,serverTimestamp,onSnapshot} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {builtins,loadCatalog,loadCollection} from './collectibles.js';
import {setupProfileReport} from './public-profile-report.js';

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
