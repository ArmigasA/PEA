import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,getDoc} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const status=document.getElementById('inventory-status'),grid=document.getElementById('inventory-grid');
onAuthStateChanged(auth,async user=>{
  if(!user||user.isAnonymous){location.href=new URL('login/?return=inventario/',document.baseURI).href;return}
  try{
    const snapshot=await getDoc(doc(db,'publicProfiles',user.uid));
    const profile=snapshot.exists()?snapshot.data():{};const badges=Array.isArray(profile.badges)?profile.badges:[];
    const unlocked={featured:badges.includes('featured'),hunter:badges.includes('hunter'),detective:badges.includes('detective'),helper:badges.includes('helper'),developer:profile.rank==='Equipo de Desarrollo'&&profile.developerBadge===true,administrator:badges.includes('administrator')||profile.rank==='GOB',news:badges.includes('news')};
    grid.querySelectorAll('[data-achievement]').forEach(card=>{
      const key=card.dataset.achievement,isUnlocked=unlocked[key],label=card.querySelector('.inventory-unlock');
      card.classList.toggle('is-unlocked',isUnlocked);label.textContent=isUnlocked?'DESBLOQUEADA':'AÚN NO DESBLOQUEADA';label.setAttribute('aria-label',label.textContent);
    });
    status.hidden=true;grid.hidden=false;
  }catch(error){status.textContent=`No se pudo cargar el inventario. Código: ${error.code||'error'}`}
});
