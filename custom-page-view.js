import {db} from './firebase-config.js';
import {doc,getDoc} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const id=document.body.dataset.cmsPage;
if(!id){
  const status=document.getElementById('custom-page-status');
  if(status)status.textContent='La dirección de esta página no es válida.';
}else{
  try{
    const page=await getDoc(doc(db,'customPages',id));
    if(!page.exists())throw Error('Página no encontrada.');
    document.title=page.data().title;
    const title=document.getElementById('custom-page-title');if(title)title.textContent=page.data().title;
    document.getElementById('custom-page-status')?.remove();
  }catch(error){
    const main=document.querySelector('main');main.textContent=error.message||'No se pudo cargar la página.';
  }
}
