import {auth,db} from './firebase-config.js';
import {onAuthStateChanged,signInAnonymously} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const storageKey='pea-news-vote-project-pea';
let current=localStorage.getItem(storageKey);
let voterPromise;
const readyUser=new Promise(resolve=>{
  const unsubscribe=onAuthStateChanged(auth,user=>{unsubscribe();resolve(user)});
});

function render(){
  document.querySelectorAll('[data-news-vote]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.newsVote===current)));
  const status=document.querySelector('.news-vote-status');
  if(status&&current)status.textContent='Gracias por tu Comentario. Esto nos Ayuda a saber sobre la Opinión Publica y Relevancia!';
}

async function getVoter(){
  const existing=await readyUser;
  if(existing)return existing;
  voterPromise??=signInAnonymously(auth).then(result=>result.user).catch(error=>{voterPromise=null;throw error});
  return voterPromise;
}

document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-news-vote]');
  if(!button)return;
  const status=document.querySelector('.news-vote-status');
  const buttons=[...document.querySelectorAll('[data-news-vote]')];
  buttons.forEach(item=>item.disabled=true);
  if(status)status.textContent='Guardando tu opinión…';
  try{
    const voter=await getVoter();
    const choice=button.dataset.newsVote;
    await setDoc(doc(db,'votes','news-project-pea','ballots',voter.uid),{
      uid:voter.uid,
      choice,
      updatedAt:serverTimestamp()
    });
    current=choice;
    localStorage.setItem(storageKey,choice);
    render();
  }catch(error){
    if(status){
      status.textContent=error.code==='auth/operation-not-allowed'
        ?'Firebase no permite guardar el voto todavía. Activa el proveedor Anónimo en Authentication.'
        :error.code==='permission-denied'
          ?'Firestore rechazó el voto. Publica las reglas que habilitan news-project-pea y comprueba que el sitio no esté en modo administrativo.'
          :`No se pudo guardar tu voto. Código: ${error.code||'error'}`;
    }
  }finally{buttons.forEach(item=>item.disabled=false)}
});

render();
