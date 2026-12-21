import {auth,db} from './firebase-config.js';
import {signInAnonymously} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export function setupProfileReport(targetUid, authReady) {
  const $=id=>document.getElementById(id);
  const dialog=$('profile-report-dialog'), form=$('profile-report-form');
  const detail=$('report-detail'), field=$('report-detail-field'), status=$('profile-report-status');
  const submit=form.querySelector('[type="submit"]');
  let busy=false, sent=false;
  const message=(text,error=false)=>{status.textContent=text;status.classList.toggle('is-error',error)};
  const sync=()=>{
    const other=form.querySelector('[name="report-reason"]:checked')?.value==='Otro';
    field.hidden=!other; detail.required=other;
    $('report-detail-count').textContent=detail.value.length+' / 500';
  };
  form.addEventListener('change',sync); detail.addEventListener('input',sync);
  dialog.querySelectorAll('[data-dialog-close]').forEach(button=>button.addEventListener('click',()=>{if(!busy)dialog.close()}));
  dialog.addEventListener('click',event=>{if(event.target===dialog&&!busy)dialog.close()});
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
  $('report-profile').addEventListener('click',async()=>{
    await authReady;
    if(auth.currentUser?.uid===targetUid) {
      $('public-profile-status').textContent='No puedes reportar tu propio perfil.'; return;
    }
    form.reset(); form.hidden=false; $('report-finish').hidden=true; submit.disabled=false; sent=false; busy=false; message(''); sync();
    dialog.showModal();
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault(); if(busy||sent)return;
    const reason=form.querySelector('[name="report-reason"]:checked')?.value;
    const text=detail.value.trim();
    if(!reason||(reason==='Otro'&&!text)){message('Selecciona un motivo y completa la descripción si elegiste Otro.',true);return}
    busy=true;submit.disabled=true;message('Enviando reporte…');
    try{
      await authReady;
      const viewer=auth.currentUser||(await signInAnonymously(auth)).user;
      if(viewer.uid===targetUid)throw new Error('self-report');
      await setDoc(doc(db,'profileReports',viewer.uid+'_'+targetUid),{
        reporterUid:viewer.uid,targetUid,reason,detail:reason==='Otro'?text:'',createdAt:serverTimestamp()
      });
      sent=true;form.hidden=true;$('report-finish').hidden=false;
      message('Reporte enviado. Gracias por ayudar a cuidar la comunidad.');
    }catch(error){
      message(error.message==='self-report'?'No puedes reportar tu propio perfil.':
        error.code==='permission-denied'?'No se pudo enviar. Es posible que ya hayas reportado este perfil o que las reglas hayan rechazado la solicitud.':
        'No se pudo enviar el reporte. Revisa tu conexión e inténtalo de nuevo.',true);
    }finally{busy=false;submit.disabled=false}
  });
}
