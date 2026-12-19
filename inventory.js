import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,getDoc} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {builtins,loadCatalog,loadCollection,tiers} from './collectibles.js';
import {OWNER_UID} from './developer-access.js';

const $=id=>document.getElementById(id);
function element(tag,text,cls){const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node}
function card(item,unlocked){
  const box=element('article','','inventory-card'+(unlocked?' is-unlocked':''));
  if(item.image&&(/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(item.image)||/^[\w.-]+\.png$/.test(item.image))){const art=element('div','','inventory-art'),img=element('img');img.src=item.image;img.alt='';img.loading='lazy';art.append(img);box.append(art)}
  const copy=element('div','','inventory-copy');copy.append(element('span',unlocked?'DESBLOQUEADO':'POR DESBLOQUEAR','inventory-unlock'),element('h2',item.name),element('p',item.description),element('small',`${item.tier||'Común'}${item.exclusive?' · E · Exclusivo':''}`));box.append(copy);return box;
}
function render(kind,items,owned,host,progress,isDeveloper,isOwner){
  const list=items.filter(x=>x.kind===kind),obtainable=list.filter(x=>x.id==='administrator'?isOwner:!x.exclusive||isDeveloper),count=obtainable.filter(x=>owned.has(x.id)).length;
  progress.max=Math.max(1,obtainable.length);progress.value=count;
  const percent=obtainable.length?Math.round(count*100/obtainable.length):0;
  progress.setAttribute('aria-label',`Progreso de ${kind==='achievement'?'logros':'títulos'}`);
  progress.nextElementSibling.textContent=`${percent}% · ${count} de ${obtainable.length} obtenibles`;
  host.replaceChildren(...list.sort((a,b)=>tiers.indexOf(a.tier)-tiers.indexOf(b.tier)).map(item=>card(item,owned.has(item.id))));
  if(!list.length)host.append(element('p','Todavía no hay títulos disponibles.'));
}
onAuthStateChanged(auth,async user=>{
  if(!user||user.isAnonymous){location.href=new URL('login/?return=inventario/',document.baseURI).href;return}
  try{
    const [profile,grants,catalog]=await Promise.all([getDoc(doc(db,'publicProfiles',user.uid)),loadCollection(user.uid),loadCatalog()]);
    const data=profile.exists()?profile.data():{},owned=new Set([...(data.badges||[]),...(grants.achievementIds||[]),...(grants.titleIds||[])]);
    if(data.rank==='Equipo de Desarrollo'&&data.developerBadge){owned.add('developer');owned.add('developer-title')}
    if(user.uid===OWNER_UID)owned.add('administrator');
    const isDeveloper=data.rank==='Equipo de Desarrollo'&&data.developerBadge===true;
    render('achievement',[...catalog.values()],owned,$('achievement-grid'),$('achievement-progress'),isDeveloper,user.uid===OWNER_UID);
    render('title',[...catalog.values()],owned,$('title-grid'),$('title-progress'),isDeveloper,user.uid===OWNER_UID);
    $('inventory-status').hidden=true;$('inventory-grid').hidden=false;
  }catch(error){$('inventory-status').textContent=`No se pudo cargar el inventario. Código: ${error.code||'error'}`}
});
