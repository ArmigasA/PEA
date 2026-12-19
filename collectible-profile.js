import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,getDoc} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {loadCatalog,loadCollection} from './collectibles.js';
import {OWNER_UID} from './developer-access.js';

async function showCollections(uid,heading,rankElement){
  if(!uid||!heading)return;
  try{
    const [catalog,grants]=await Promise.all([loadCatalog(),loadCollection(uid)]);
    const rank=catalog.get(grants.rankId);
    if(rank?.kind==='rank'&&rankElement)rankElement.textContent=rank.name+' · Rango visual';
    const titles=(grants.titleIds||[]).map(id=>catalog.get(id)).filter(item=>item?.kind==='title');
    const achievementIds=new Set(grants.achievementIds||[]);
    if(uid===OWNER_UID)achievementIds.add('administrator');
    const achievements=[...achievementIds].map(id=>catalog.get(id)).filter(item=>item?.kind==='achievement');
    let area=document.getElementById('profile-collection-summary');
    if(!area){area=document.createElement('div');area.id='profile-collection-summary';area.className='profile-collection-summary';heading.insertAdjacentElement('afterend',area)}
    area.replaceChildren();
    for(const item of [...(rank?.kind==='rank'?[rank]:[]),...titles,...achievements]){
      const chip=document.createElement('span');chip.className='public-badge-chip';chip.textContent=item.name;chip.title=item.kind==='title'?'Título':item.kind==='rank'?'Rango visual':'Logro';
      if(item.image&&/^(https:\/\/|data:image\/(png|jpeg|webp);base64,|[\w.-]+\.png$)/i.test(item.image)){const image=document.createElement('img');image.src=item.image;image.alt='';image.loading='lazy';chip.prepend(image)}
      area.append(chip);
    }
  }catch{}
}
const publicHeading=document.getElementById('public-name');
if(publicHeading){
  const uid=new URLSearchParams(location.search).get('uid');
  if(uid&&uid.length<=128)showCollections(uid,publicHeading,document.getElementById('public-rank'));
}
if(document.getElementById('profile-heading'))onAuthStateChanged(auth,user=>{
  if(user&&!user.isAnonymous)showCollections(user.uid,document.getElementById('profile-heading'));
});
