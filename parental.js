import {auth,db} from './firebase-config.js';
import {onAuthStateChanged,sendEmailVerification,reload,getIdToken} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {collection,doc,getDoc,getDocs,query,where,updateDoc,serverTimestamp,writeBatch} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const $=id=>document.getElementById(id);let user=null,rank='';
const adultRanks=new Set(['Padre','Adulto','Equipo de Desarrollo']);
const message=(text,error=false)=>{$('parental-status').textContent=text;$('parental-status').classList.toggle('is-error',error)};
function card(title,description,actionText,action,extraText,extraAction){const el=document.createElement('article');el.className='profile-info parental-link-card';const h=document.createElement('h3');h.textContent=title;const p=document.createElement('p');p.textContent=description;el.append(h,p);if(action){const b=document.createElement('button');b.type='button';b.textContent=actionText;b.addEventListener('click',action);el.append(b)}if(extraAction){const b=document.createElement('button');b.type='button';b.textContent=extraText;b.addEventListener('click',extraAction);el.append(b)}return el}
function randomCode(){const bytes=new Uint8Array(24);crypto.getRandomValues(bytes);return [...bytes].map(value=>value.toString(16).padStart(2,'0')).join('')}
async function refresh(){
  try{
    const snap=await getDoc(doc(db,'publicProfiles',user.uid));if(!snap.exists()){message('Primero completa y guarda tu perfil con el rango correspondiente.',true);return}
    rank=snap.data().rank||'';const adult=adultRanks.has(rank),student=rank==='Estudiante';
    if(!adult&&!student){$('parental-content').hidden=true;message('Este panel está disponible para los rangos Padre, Adulto, Equipo de Desarrollo y Estudiante.',true);return}
    $('parental-content').hidden=false;$('adult-panel').hidden=!adult;$('student-panel').hidden=!student;
    $('email-verification-panel').hidden=user.emailVerified;$('create-invite').disabled=!user.emailVerified;$('claim-link').disabled=!user.emailVerified;
    if(!user.emailVerified){message('Verifica el correo de esta cuenta para usar la vinculación.');return}
    message(adult?'Correo verificado. Puedes vincular una invitación de un estudiante.':'Correo verificado. Puedes invitar a una persona adulta responsable.');
    if(adult)await loadAdultLinks();else await loadStudentLink();
  }catch(error){message(`No se pudo cargar el panel. Código: ${error.code||'error'}`,true)}
}
async function unlink(ref){if(!confirm('¿Desvincular esta cuenta?'))return;const link=(await getDoc(ref)).data(),batch=writeBatch(db);batch.delete(ref);const slot=doc(db,'parentLinkSlots',link.studentUid),slotSnap=await getDoc(slot);if(slotSnap.exists()&&slotSnap.data().linkId===ref.id)batch.delete(slot);await batch.commit();await refresh()}
async function loadAdultLinks(){
  const target=$('adult-links');target.replaceChildren();
  const result=await getDocs(query(collection(db,'parentLinks'),where('parentUid','==',user.uid)));
  for(const item of result.docs){const link=item.data(),student=await getDoc(doc(db,'publicProfiles',link.studentUid)),data=student.exists()?student.data():{};target.append(card(data.visibleName||'Estudiante vinculado',`Rango: ${data.rank||'—'} · ${data.bio||'Sin biografía pública.'}`,'DESVINCULAR',()=>unlink(item.ref)))}
  if(!result.size)target.append(card('Todavía no hay cuentas vinculadas','Cuando un estudiante comparta su código, podrás ingresarlo arriba.'));
}
async function loadStudentLink(){
  const target=$('student-links');target.replaceChildren();const existing=await getDocs(query(collection(db,'parentLinks'),where('studentUid','==',user.uid)));
  if(existing.empty){target.append(card('Sin vinculación','Todavía no hay una cuenta adulta vinculada.'));return}
  const ref=existing.docs[0].ref,link=existing.docs[0].data();
  const active=link.status==='active',code=link.inviteCode||ref.id;
  const description=active?'Vinculación activa con tu adulto responsable.':`Invitación pendiente para ${link.parentEmail}. Código: ${code}`;
  const copy=async()=>{try{await navigator.clipboard.writeText(code);message('Código copiado. Envíalo de forma privada a tu adulto responsable.')}catch{message(`Copia este código de forma privada: ${code}`)}};
  target.append(card(active?'Adulto responsable vinculado':'Invitación pendiente',description,active?'DESVINCULAR':'COPIAR CÓDIGO',active?()=>unlink(ref):copy,active?'':'CANCELAR INVITACIÓN',active?null:()=>unlink(ref)));
}
$('create-invite').addEventListener('click',async()=>{
  const email=$('parent-email').value.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254){message('Escribe un correo válido para tu adulto responsable.',true);return}if(email===user.email?.toLowerCase()){message('La cuenta Estudiante y la cuenta adulta deben usar correos distintos.',true);return}
  try{const existing=await getDocs(query(collection(db,'parentLinks'),where('studentUid','==',user.uid)));if(!existing.empty){message('Ya existe una invitación o vinculación. Cancélala antes de crear otra.',true);return}
    const inviteCode=randomCode(),batch=writeBatch(db),linkRef=doc(db,'parentLinks',inviteCode);batch.set(linkRef,{studentUid:user.uid,studentEmail:user.email,parentEmail:email,parentUid:null,inviteCode,status:'pending',createdAt:serverTimestamp(),acceptedAt:null});batch.set(doc(db,'parentLinkSlots',user.uid),{studentUid:user.uid,linkId:inviteCode,createdAt:serverTimestamp()});await batch.commit();message('Invitación creada. Comparte el código de forma privada.');await loadStudentLink();
  }catch(error){message(`No se pudo crear la invitación. Código: ${error.code||'error'}`,true)}
});
$('claim-link').addEventListener('click',async()=>{
  if(!user.emailVerified){message('Primero verifica el correo de esta cuenta.',true);return}const code=$('claim-code').value.trim().toLowerCase();if(!/^[a-f0-9]{48}$/.test(code)){message('El código debe tener 48 caracteres hexadecimales.',true);return}
  try{const ref=doc(db,'parentLinks',code),invite=await getDoc(ref);if(!invite.exists()){message('No existe una invitación con ese código.',true);return}const data=invite.data();if(data.status!=='pending'||data.inviteCode&&data.inviteCode!==code){message('Esta invitación ya fue utilizada o no es válida.',true);return}if(data.parentEmail!==user.email){message('Inicia sesión con el correo exacto al que se dirigió la invitación.',true);return}if(data.studentUid===user.uid){message('No puedes vincular tu cuenta contigo mismo.',true);return}
    await updateDoc(ref,{parentUid:user.uid,status:'active',acceptedAt:serverTimestamp()});$('claim-code').value='';message('Cuenta Estudiante vinculada correctamente.');await loadAdultLinks();
  }catch(error){message(`No se pudo vincular. Verifica tu rango adulto, el correo y que ambos correos sean distintos. Código: ${error.code||'error'}`,true)}
});
$('send-verification').addEventListener('click',async()=>{try{await sendEmailVerification(user,{url:location.href});message('Enviamos el enlace de verificación. Revisa tu correo y la carpeta de spam.')}catch(error){message(`No se pudo enviar el correo. Código: ${error.code||'error'}`,true)}});
$('check-verification').addEventListener('click',async()=>{try{await reload(user);user=auth.currentUser;await getIdToken(user,true);await refresh()}catch(error){message(`No se pudo revisar la verificación. Código: ${error.code||'error'}`,true)}});
onAuthStateChanged(auth,authenticated=>{if(!authenticated||authenticated.isAnonymous){location.href=new URL('login/?return=parental/',document.baseURI).href;return}user=authenticated;refresh()});
