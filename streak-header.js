import {auth,watchExperimental,watchRecent} from './study-store.js';
import {completeDays,studyDay,streakCount} from './study-data.js';
import {makeFlame,flameTier} from './streak-flame.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./study.css',import.meta.url).href;document.head.append(css);
let stopSettings=null,stopDays=null,enabled=false,active=false,currentUid='',count=0;
const base=()=>document.querySelector('base')?.href||document.baseURI;
function mount(){
  const nav=document.querySelector('.nav');if(!nav)return;
  let link=document.getElementById('study-streak-link');
  if(!enabled){link?.remove();document.getElementById('study-entry')?.remove();document.querySelectorAll('.study-chapter-link').forEach(x=>x.remove());return}
  if(!link){
    link=document.createElement('a');link.id='study-streak-link';link.className='study-streak-link';
    link.href=new URL('racha/',base()).href;link.title='Mi racha · Beta';link.setAttribute('aria-label','Mi racha de actividades, beta');
    nav.insertBefore(link,nav.querySelector('.notification-center')||nav.querySelector('#account-menu')||null);
  }
  const tier=flameTier(count);
  if(link.dataset.tier!==tier){link.replaceChildren(makeFlame(count));link.dataset.tier=tier}
  const countLabel=count>=50?'50 o más':String(count);
  link.title='Mi racha · '+countLabel+' días · Beta';
  link.setAttribute('aria-label','Mi racha de actividades, '+countLabel+' días, beta');
  link.classList.toggle('is-active',active);
  const page=document.body.dataset.cmsPage;
  if(['educar','historia','lenguaje','matematicas','tecnologia','biologia'].includes(page)&&!document.getElementById('study-entry')){
    const main=document.querySelector('main');if(!main)return;
    const box=document.createElement('aside');box.id='study-entry';box.className='study-entry';
    const text=document.createElement('span');text.textContent='Lecturas y actividades · Beta';
    const a=document.createElement('a');a.href=new URL('lectura/',base()).href;a.textContent='Explorar actividades';
    box.append(text,a);main.append(box);
  }
  if(page==='historia'){
    for(const [chapter,id] of [['i','primeros-pueblos'],['ii','heise'],['viii','reino-alkari'],['x','revolucion']]){
      const section=document.getElementById('capitulo-'+chapter);
      if(!section||section.querySelector('.study-chapter-link'))continue;
      const a=document.createElement('a');a.className='study-chapter-link';a.href=new URL('lectura/?tema='+id,base()).href;
      a.textContent='Lectura y actividades del capítulo · Beta';section.append(a);
    }
  }
}
new MutationObserver(()=>{if(enabled&&!document.getElementById('study-streak-link'))mount()}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('pea-page-content-ready',()=>{if(enabled)mount()});
onAuthStateChanged(auth,user=>{
  stopSettings?.();stopDays?.();stopSettings=stopDays=null;enabled=active=false;count=0;currentUid='';
  document.getElementById('study-streak-link')?.remove();document.getElementById('study-entry')?.remove();
  if(!user||user.isAnonymous)return;
  currentUid=user.uid;
  stopSettings=watchExperimental(user.uid,value=>{
    if(currentUid!==user.uid)return;
    enabled=value;
    stopDays?.();stopDays=null;active=false;count=0;
    if(enabled)stopDays=watchRecent(user.uid,records=>{
      const days=completeDays(records);count=streakCount(days,studyDay());active=count>0;mount();
    },()=>{active=false;mount()});
    mount();
  },()=>{enabled=false;mount()});
});
