import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {collection,doc,getDocs,writeBatch,deleteDoc,serverTimestamp,query,limit} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {isAuthorizedDeveloper} from './developer-access.js';
import {publicPages,seedKnowledge,sourceFor,normalize,tokens} from './ormiga-data.js';

const $=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,action,cls='')=>{const b=el('button',text,'bot-button '+cls);b.type='button';b.addEventListener('click',action);return b};
const sourceIds=[...publicPages.map(x=>x[0]),'login','perfil','configuracion','funciones','inventario','racha','lectura'];
let allowed=false,installed=false,knowledge=new Map(),custom=new Map(),editing='',suggestionId='',selected=new Set(),keywords=[],loadId=0;
const audit=batch=>batch.set(doc(collection(db,'systemAudit')),{actorUid:auth.currentUser.uid,action:'manage_bot',createdAt:serverTimestamp()});
const notice=text=>{$('bot-status').textContent=text};
const failure=e=>notice('No se pudo completar la operación. '+(e.code||'Inténtalo nuevamente.'));
function renderKeywords(){
  const host=$('bot-keyword-chips');host.replaceChildren();
  for(const word of keywords){
    const chip=button(word+' ×',()=>{keywords=keywords.filter(x=>x!==word);renderKeywords()},'bot-chip');
    chip.setAttribute('aria-label','Quitar palabra clave '+word);host.append(chip);
  }
}
function addKeyword(value){
  const word=value.trim().slice(0,60);
  if(!word)return;
  if(keywords.some(x=>normalize(x)===normalize(word))){notice('Esa palabra clave ya está agregada.');return}
  if(keywords.length>=16){notice('El límite es de 16 palabras clave.');return}
  keywords.push(word);renderKeywords();$('bot-term').value='';
}
function renderSources(){
  const list=$('bot-source-list'),chips=$('bot-source-chips'),filter=normalize($('bot-source-search').value);
  list.replaceChildren();chips.replaceChildren();
  for(const id of selected){
    const src=sourceFor(id,custom);
    if(src){const chip=button(src.title+' ×',()=>{selected.delete(id);renderSources()},'bot-chip');chip.setAttribute('aria-label','Quitar fuente '+src.title);chips.append(chip)}
  }
  for(const id of [...sourceIds,...custom.keys()]){
    const src=sourceFor(id,custom);if(!src||!normalize(src.title+' '+id).includes(filter))continue;
    const label=el('label','','bot-source-option'),check=el('input');check.type='checkbox';check.checked=selected.has(id);
    check.addEventListener('change',()=>{
      if(check.checked&&selected.size>=5){check.checked=false;notice('Puedes seleccionar hasta 5 fuentes.');return}
      if(check.checked)selected.add(id);else selected.delete(id);
      renderSources();
      $('bot-source-list').querySelector('[data-source="'+id+'"] input')?.focus({preventScroll:true});
    });
    label.dataset.source=id;
    label.append(check,el('span',src.title));list.append(label);
  }
  if(!list.children.length)list.append(el('p','No hay fuentes que coincidan.'));
  $('bot-source-count').textContent=selected.size+' de 5 fuentes seleccionadas';
}
function resetForm(){
  editing='';suggestionId='';keywords=[];selected.clear();
  $('bot-question').value='';$('bot-answer').value='';$('bot-term').value='';$('bot-source-search').value='';
  $('bot-published').checked=true;$('bot-form-title').textContent='Nueva respuesta';
  renderKeywords();renderSources();
}
function edit(item){
  resetForm();editing=item.id;$('bot-form-title').textContent='Editar respuesta';
  $('bot-question').value=item.question;$('bot-answer').value=item.answer;$('bot-published').checked=item.published;
  keywords=Array.isArray(item.keywords)?item.keywords.slice(0,16):[];
  selected=new Set(Array.isArray(item.sources)?item.sources.slice(0,5):[]);
  renderKeywords();renderSources();$('bot-question').focus();
}
function renderAnswers(){
  const host=$('bot-answers'),filter=normalize($('bot-answer-search').value),state=$('bot-state-filter').value;
  host.replaceChildren();let count=0;
  for(const item of knowledge.values()){
    if((state==='published'&&!item.published)||(state==='hidden'&&item.published))continue;
    if(!normalize([item.question,item.answer,...(item.keywords||[])].join(' ')).includes(filter))continue;
    count++;
    const card=el('article','','bot-card'),head=el('div','','bot-card-head');
    head.append(el('h4',item.question),el('span',item.published?'Publicada':'Oculta','bot-badge '+(item.published?'is-live':'')));
    card.append(head,el('p',item.answer,'bot-answer-text'));
    const tags=el('div','','bot-chips');
    for(const word of item.keywords||[])tags.append(el('span',word,'bot-tag'));
    card.append(tags);
    const names=(item.sources||[]).map(id=>sourceFor(id,custom)?.title).filter(Boolean);
    card.append(el('p','Fuentes: '+(names.join(' · ')||'Sin fuentes'),'bot-muted'));
    const actions=el('div','','bot-actions');
    actions.append(button('EDITAR',()=>edit(item)),button('RETIRAR',async()=>{
      if(!confirm('¿Retirar esta respuesta del asistente?'))return;
      try{
        const batch=writeBatch(db);
        if(item.id.startsWith('seed-'))batch.set(doc(db,'botKnowledge',item.id),{question:item.question,answer:item.answer,keywords:item.keywords||[],sources:item.sources||[],published:false,updatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
        else batch.delete(doc(db,'botKnowledge',item.id));
        audit(batch);await batch.commit();await refresh();window.dispatchEvent(new Event('ormiga-knowledge-updated'));notice('Respuesta retirada.');
      }catch(e){failure(e)}
    },'bot-danger'));
    card.append(actions);host.append(card);
  }
  $('bot-result-count').textContent=count+' respuestas';
  if(!count)host.append(el('p','No hay respuestas para este filtro.','bot-muted'));
}
async function refresh(){
  if(!allowed)return;
  const current=++loadId;
  const [answers,pages,suggestions]=await Promise.all([getDocs(collection(db,'botKnowledge')),getDocs(collection(db,'customPages')),getDocs(query(collection(db,'botSuggestions'),limit(100)))]);
  if(current!==loadId||!allowed)return;
  custom=new Map(pages.docs.map(d=>[d.id,d.data().title]));
  knowledge=new Map(seedKnowledge.map(x=>[x.id,x]));
  answers.forEach(d=>knowledge.set(d.id,{...d.data(),id:d.id}));
  $('bot-total').textContent=String(knowledge.size);
  $('bot-live').textContent=String([...knowledge.values()].filter(x=>x.published).length);
  $('bot-pending').textContent=String(suggestions.size);
  renderSources();renderAnswers();
  const queue=$('bot-suggestions');queue.replaceChildren();
  if(suggestions.empty)queue.append(el('p','No hay sugerencias pendientes.','bot-muted'));
  suggestions.forEach(d=>{
    const card=el('article','','bot-card'),actions=el('div','','bot-actions');
    card.append(el('p',d.data().question));
    actions.append(button('PREPARAR RESPUESTA',()=>{
      resetForm();suggestionId=d.id;$('bot-question').value=d.data().question;
      $('bot-form-title').textContent='Responder sugerencia';$('bot-answer').focus();
    }),button('DESCARTAR',async()=>{
      if(!confirm('¿Descartar esta sugerencia?'))return;
      try{await deleteDoc(d.ref);await refresh();notice('Sugerencia descartada.')}catch(e){failure(e)}
    },'bot-danger'));
    card.append(actions);queue.append(card);
  });
}
function install(){
  if(installed)return;installed=true;
  const host=$('system-bot');
  const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./system-bot.css',import.meta.url).href;document.head.append(link);
  host.innerHTML=
    '<div class="bot-shell"><header class="bot-banner"><div><span class="bot-eyebrow">CENTRO DE CONOCIMIENTO</span><h2>Ormiga · Administración</h2><p>Gestiona preguntas, fuentes y palabras clave del asistente del portal.</p></div><span class="bot-private">ACCESO DEV</span></header>'+
    '<div class="bot-stats"><div><strong id="bot-total">—</strong><span>Respuestas</span></div><div><strong id="bot-live">—</strong><span>Publicadas</span></div><div><strong id="bot-pending">—</strong><span>Sugerencias</span></div></div>'+
    '<form id="bot-form" class="bot-section"><h3 id="bot-form-title">Nueva respuesta</h3>'+
    '<label>Pregunta<input id="bot-question" maxlength="180" required placeholder="¿Dónde encuentro…?"></label>'+
    '<label>Respuesta<textarea id="bot-answer" maxlength="3000" rows="6" required placeholder="Escribe una respuesta clara y completa"></textarea></label>'+
    '<fieldset><legend>Palabras clave y sinónimos</legend><p class="bot-muted">Agrega hasta 16 términos para encontrar la respuesta con distintas formas de preguntar.</p><div class="bot-inline"><input id="bot-term" maxlength="60" placeholder="Escribe una palabra clave"><span id="bot-term-actions"></span></div><div id="bot-keyword-chips" class="bot-chips"></div></fieldset>'+
    '<fieldset><legend>Referencias internas</legend><p class="bot-muted">Selecciona de 1 a 5 páginas que respalden la respuesta.</p><input id="bot-source-search" placeholder="Buscar una página" aria-label="Buscar referencias"><div id="bot-source-list" class="bot-source-list"></div><div id="bot-source-chips" class="bot-chips"></div><p id="bot-source-count" class="bot-muted"></p></fieldset>'+
    '<label class="bot-check"><input id="bot-published" type="checkbox" checked> Publicar respuesta</label><div id="bot-form-actions" class="bot-actions"></div></form>'+
    '<section class="bot-section"><h3>Probar una pregunta</h3><div id="bot-test" class="bot-inline"></div><p id="bot-test-result" role="status" class="bot-muted"></p></section>'+
    '<section class="bot-section"><h3>Biblioteca de respuestas</h3><div class="bot-inline"><input id="bot-answer-search" placeholder="Buscar pregunta o palabra clave" aria-label="Buscar respuestas"><select id="bot-state-filter" aria-label="Estado"><option value="all">Todos los estados</option><option value="published">Publicadas</option><option value="hidden">Ocultas</option></select></div><p id="bot-result-count" class="bot-muted"></p><div id="bot-answers" class="bot-grid"></div></section>'+
    '<section class="bot-section"><h3>Sugerencias pendientes</h3><div id="bot-suggestions" class="bot-grid"></div></section><p id="bot-status" role="status" aria-live="polite"></p></div>';
  $('bot-term-actions').append(button('AGREGAR',()=>addKeyword($('bot-term').value)),button('SUGERIR',()=>{
    for(const word of tokens($('bot-question').value).slice(0,8))addKeyword(word);
  }));
  $('bot-term').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();addKeyword(e.target.value)}});
  $('bot-source-search').addEventListener('input',renderSources);
  $('bot-answer-search').addEventListener('input',renderAnswers);$('bot-state-filter').addEventListener('change',renderAnswers);
  const save=el('button','GUARDAR RESPUESTA','bot-button bot-primary');save.type='submit';
  $('bot-form-actions').append(save,button('NUEVA RESPUESTA',resetForm),button('ACTUALIZAR LISTAS',()=>refresh().catch(failure)));
  $('bot-form').addEventListener('submit',async e=>{
    e.preventDefault();if(!allowed||!auth.currentUser)return;
    const question=$('bot-question').value.trim(),answer=$('bot-answer').value.trim();
    if(!question||!answer||!selected.size){notice('Completa la pregunta, la respuesta y al menos una referencia.');return}
    save.disabled=true;
    try{
      const batch=writeBatch(db),id=editing||crypto.randomUUID();
      batch.set(doc(db,'botKnowledge',id),{question,answer,keywords,sources:[...selected],published:$('bot-published').checked,updatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
      if(suggestionId)batch.delete(doc(db,'botSuggestions',suggestionId));
      audit(batch);await batch.commit();resetForm();await refresh();window.dispatchEvent(new Event('ormiga-knowledge-updated'));notice('Respuesta guardada.');
    }catch(error){failure(error)}finally{save.disabled=false}
  });
  const q=el('input');q.maxLength=300;q.placeholder='Escribe una consulta de prueba';q.setAttribute('aria-label','Consulta de prueba');
  $('bot-test').append(q,button('PROBAR',async()=>{
    if(!q.value.trim())return;
    const result=$('bot-test-result');result.textContent='Consultando…';
    try{
      const module=await import('./ormiga-index.js'),index=await module.getOrmigaIndex(true),hit=module.findOrmiga(q.value,index);
      result.textContent=hit.answer?hit.answer+' · Fuentes: '+hit.sources.map(x=>x.title).join(', '):'No hay una respuesta suficientemente relacionada.';
    }catch{result.textContent='No se pudo consultar el índice.'}
  },'bot-primary'));
  q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('bot-test').querySelector('button').click()}});
  const panel=$('system-bot');
  new MutationObserver(()=>{if(!panel.hidden)refresh().catch(failure)}).observe(panel,{attributes:true,attributeFilter:['hidden']});
  if(!panel.hidden)void refresh().catch(failure);
}
onAuthStateChanged(auth,async user=>{
  allowed=!!user&&!user.isAnonymous&&sessionStorage.getItem('pea-system-unlocked')==='true'&&await isAuthorizedDeveloper(user.uid);
  if(allowed)install();
});
