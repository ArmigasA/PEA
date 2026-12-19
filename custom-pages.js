import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {collection,doc,getDocs,getDoc,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {isAuthorizedDeveloper} from './developer-access.js';
const $=id=>document.getElementById(id);
const select=$('page-select');
async function refresh(){
  const snap=await getDocs(collection(db,'customPages'));
  for(const item of snap.docs){
    if([...select.options].some(o=>o.value===item.id))continue;
    select.add(new Option(item.data().title,item.id));
  }
}
function updateLink(){
  const link=$('open-custom-page'),id=select.value;
  link.hidden=!id.startsWith('custom-');
  if(!link.hidden)link.href=new URL('pagina/?id='+encodeURIComponent(id),document.baseURI).href;
}
if(select){
  select.addEventListener('change',updateLink);
  const dialog=document.createElement('dialog');dialog.className='system-dialog';
  dialog.innerHTML='<form><h2>Crear página</h2><label>Título<input name="title" maxlength="80" required></label><p>La dirección se generará a partir del título.</p><p role="status"></p><div class="system-editor-actions"><button type="submit">CREAR</button><button type="button" class="secondary-system-button">CANCELAR</button></div></form>';
  document.body.append(dialog);
  $('create-page').addEventListener('click',()=>dialog.showModal());
  dialog.querySelector('[type=button]').addEventListener('click',()=>dialog.close());
  dialog.querySelector('form').addEventListener('submit',async event=>{
    event.preventDefault();const title=dialog.querySelector('input').value.trim(),msg=dialog.querySelector('[role=status]');
    const slug=title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48);
    if(!slug){msg.textContent='Escribe un título válido.';return}
    const id='custom-'+slug,button=dialog.querySelector('[type=submit]');button.disabled=true;
    try{
      const user=auth.currentUser;if(!user||!await isAuthorizedDeveloper(user.uid))throw Error('Acceso denegado.');
      if((await getDoc(doc(db,'customPages',id))).exists())throw Error('Ya existe una página con ese título.');
      const h=document.createElement('h1');h.textContent=title;
      const batch=writeBatch(db);
      batch.set(doc(db,'customPages',id),{title,createdBy:user.uid,createdAt:serverTimestamp()});
      batch.set(doc(db,'sitePages',id),{mainHtml:h.outerHTML,customCss:'',updatedBy:user.uid,updatedAt:serverTimestamp()});
      batch.set(doc(collection(db,'systemAudit')),{actorUid:user.uid,action:'publish_page',pageId:id,createdAt:serverTimestamp()});
      await batch.commit();await refresh();select.value=id;updateLink();dialog.close();dialog.querySelector('form').reset();$('load-page').click();
    }catch(error){msg.textContent=error.code||error.message}finally{button.disabled=false}
  });
  onAuthStateChanged(auth,async user=>{if(user&&!user.isAnonymous&&await isAuthorizedDeveloper(user.uid))try{await refresh()}catch{}});
  $('abandon-page')?.addEventListener('click',()=>{
    const id=select.value;if(!confirm('¿Descartar el borrador local y volver a la versión publicada?'))return;
    document.dispatchEvent(new Event('pea-discard-draft'));localStorage.removeItem('pea-system-draft-'+id);$('load-page').click();
  });
}
