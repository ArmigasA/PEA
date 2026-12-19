import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {collection,doc,getDocs,setDoc,deleteDoc,writeBatch,serverTimestamp,query,limit} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {isAuthorizedDeveloper} from './developer-access.js';
import {publicPages,seedKnowledge,sourceFor,rankEntries} from './ormiga-data.js';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
const btn=(label,fn)=>{const b=el('button',label,'secondary-system-button');b.type='button';b.addEventListener('click',fn);return b};
const field=(label,node)=>{const l=el('label',label);l.append(node);return l};
const input=(max,placeholder='')=>{const i=el('input');i.maxLength=max;i.placeholder=placeholder;return i};
let allowed=false,knowledge=new Map(),custom=new Map(),editing='',suggestionId='',ready=false;
const sourceIds=[...publicPages.map(x=>x[0]),'login','perfil','configuracion','funciones','inventario'];
function audit(batch){batch.set(doc(collection(db,'systemAudit')),{actorUid:auth.currentUser.uid,action:'manage_bot',createdAt:serverTimestamp()})}
function notice(text){$('bot-status').textContent=text}
function clear(){
  editing='';suggestionId='';$('bot-question').value='';$('bot-answer').value='';$('bot-terms').value='';$('bot-published').checked=true;
  [...$('bot-sources').options].forEach(o=>o.selected=false);$('bot-form-title').textContent='Nueva respuesta';
}
async function refresh(){
  if(!allowed)return;
  const [answers,pages,suggestions]=await Promise.all([getDocs(collection(db,'botKnowledge')),getDocs(collection(db,'customPages')),getDocs(query(collection(db,'botSuggestions'),limit(100)))]);
  custom=new Map(pages.docs.map(d=>[d.id,d.data().title]));
  knowledge=new Map(seedKnowledge.map(x=>[x.id,x]));answers.forEach(d=>knowledge.set(d.id,{...d.data(),id:d.id}));
  const select=$('bot-sources');select.replaceChildren();
  for(const id of [...sourceIds,...custom.keys()]){const source=sourceFor(id,custom);if(source){const o=el('option',source.title);o.value=id;select.append(o)}}
  const list=$('bot-answers');list.replaceChildren();
  for(const item of knowledge.values()){
    const card=el('article','','bot-admin-card'),head=el('div','','bot-admin-head');
    head.append(el('strong',item.question),el('span',item.published?'Activa':'Oculta','bot-state'));card.append(head,el('p',item.answer));
    const actions=el('div','','bot-actions');
    actions.append(btn('EDITAR',()=>edit(item)),btn('ELIMINAR',async()=>{
      if(!confirm(item.id.startsWith('seed-')?'¿Ocultar esta respuesta inicial?':'¿Eliminar esta respuesta?'))return;
      try{
        const batch=writeBatch(db);
        if(item.id.startsWith('seed-'))batch.set(doc(db,'botKnowledge',item.id),{question:item.question,answer:item.answer,keywords:item.keywords||[],sources:item.sources||[],published:false,updatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
        else batch.delete(doc(db,'botKnowledge',item.id));
        audit(batch);await batch.commit();await refresh();notice('Respuesta retirada.');
      }catch(error){notice(error.code||error.message)}
    }));
    card.append(actions);list.append(card);
  }
  const queue=$('bot-suggestions');queue.replaceChildren();
  if(suggestions.empty)queue.append(el('p','No hay sugerencias pendientes.'));
  suggestions.forEach(d=>{
    const card=el('article','','bot-admin-card');card.append(el('p',d.data().question));
    const actions=el('div','','bot-actions');actions.append(btn('PREPARAR RESPUESTA',()=>{
      clear();suggestionId=d.id;$('bot-question').value=d.data().question;$('bot-form-title').textContent='Responder sugerencia';$('bot-answer').focus();
    }),btn('DESCARTAR',async()=>{
      if(!confirm('¿Descartar esta sugerencia?'))return;
      try{await deleteDoc(d.ref);await refresh();notice('Sugerencia descartada.')}catch(error){notice(error.code||error.message)}
    }));card.append(actions);queue.append(card);
  });
}
function edit(item){
  clear();editing=item.id;$('bot-form-title').textContent='Editar respuesta';$('bot-question').value=item.question;
  $('bot-answer').value=item.answer;$('bot-terms').value=(item.keywords||[]).join(', ');$('bot-published').checked=item.published;
  [...$('bot-sources').options].forEach(o=>o.selected=(item.sources||[]).includes(o.value));$('bot-question').focus();
}
function install(){
  if(ready)return;ready=true;
  const host=$('system-bot');
  host.innerHTML=`<div class="system-panel-heading"><div><span class="system-kicker">BASE DE CONOCIMIENTOS</span><h2>BOT · Ormiga</h2></div><span class="system-readonly">SOLO DESARROLLO</span></div>
  <p>Administra respuestas revisadas y sus fuentes. Ormiga también busca fragmentos en los artículos públicos.</p>
  <form id="bot-form" class="bot-form"><h3 id="bot-form-title">Nueva respuesta</h3></form>
  <div class="bot-admin-section"><h3>Probar búsqueda</h3><div id="bot-test"></div></div>
  <div class="bot-admin-section"><h3>Respuestas registradas</h3><div id="bot-answers"></div></div>
  <div class="bot-admin-section"><h3>Sugerencias pendientes</h3><div id="bot-suggestions"></div></div>
  <p id="bot-status" role="status"></p>`;
  const form=$('bot-form'),question=input(180,'Pregunta frecuente'),answer=el('textarea'),terms=input(400,'Ej. historia, imperio, reino'),sources=el('select'),published=el('input');
  question.id='bot-question';question.required=true;answer.id='bot-answer';answer.maxLength=3000;answer.rows=5;answer.required=true;
  terms.id='bot-terms';sources.id='bot-sources';sources.multiple=true;sources.size=6;sources.required=true;
  published.id='bot-published';published.type='checkbox';published.checked=true;
  const save=el('button','GUARDAR RESPUESTA');save.type='submit';
  const actions=el('div','','bot-actions');actions.append(save,btn('NUEVA RESPUESTA',clear),btn('ACTUALIZAR LISTAS',()=>refresh().catch(e=>notice(e.code||e.message))));
  form.append(field('Pregunta',question),field('Respuesta',answer),field('Palabras clave y sinónimos separados por comas',terms),field('Fuentes internas (selección múltiple)',sources),field('Publicada',published),actions);
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(!allowed)return;
    const keywords=[...new Set(terms.value.split(',').map(x=>x.trim()).filter(Boolean))].slice(0,16);
    const ids=[...sources.selectedOptions].map(o=>o.value);
    if(!question.value.trim()||!answer.value.trim()||!ids.length||ids.length>5){notice('Completa la pregunta, la respuesta y de 1 a 5 fuentes.');return}
    save.disabled=true;
    try{
      const batch=writeBatch(db),id=editing||crypto.randomUUID();
      batch.set(doc(db,'botKnowledge',id),{question:question.value.trim(),answer:answer.value.trim(),keywords,sources:ids,published:published.checked,updatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
      if(suggestionId)batch.delete(doc(db,'botSuggestions',suggestionId));
      audit(batch);await batch.commit();clear();await refresh();window.dispatchEvent(new Event('ormiga-knowledge-updated'));notice('Respuesta guardada.');
    }catch(error){notice(error.code||error.message)}finally{save.disabled=false}
  });
  const test=$('bot-test'),q=input(300,'Escribe una consulta'),result=el('p');result.setAttribute('role','status');
  test.append(q,btn('PROBAR',async()=>{
    result.textContent='Consultando el índice…';
    try{
      const module=await import('./ormiga-index.js'),index=await module.getOrmigaIndex(true),hit=module.findOrmiga(q.value,index);
      result.textContent=hit.answer?hit.answer+' · Fuentes: '+hit.sources.map(x=>x.title).join(', '):'No hay una respuesta suficientemente relacionada.';
    }catch{result.textContent='No se pudo consultar el índice.'}
  }),result);
  const panel=$('system-bot');
  new MutationObserver(()=>{if(!panel.hidden)refresh().catch(e=>notice('No se pudo cargar: '+(e.code||e.message)))}).observe(panel,{attributes:true,attributeFilter:['hidden']});
  if(!panel.hidden)void refresh().catch(e=>notice('No se pudo cargar: '+(e.code||e.message)));
}
onAuthStateChanged(auth,async user=>{
  allowed=!!user&&!user.isAnonymous&&sessionStorage.getItem('pea-system-unlocked')==='true'&&await isAuthorizedDeveloper(user.uid);
  if(allowed)install();
});
