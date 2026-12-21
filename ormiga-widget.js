import {attachDictation,addReadAloud} from './ormiga-audio.js';
const asset=name=>new URL(name,import.meta.url).href;
const host=document.createElement('div');host.id='ormiga-widget';document.body.append(host);
const syncAvailability=()=>{host.hidden=!!document.querySelector('.site-mode-overlay')};
new MutationObserver(syncAvailability).observe(document.body,{childList:true});
syncAvailability();
const root=host.attachShadow({mode:'open'});
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('ormiga.css');root.append(css);
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
const logo=()=>{const img=make('img');img.src=asset('ormiga-logo.png');img.alt='';return img};
const launch=make('button','','launch');launch.type='button';launch.setAttribute('aria-label','Abrir Ormiga');launch.setAttribute('aria-expanded','false');launch.append(logo(),make('span','Ormiga'));root.append(launch);
const panel=make('section','','panel');panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Asistente Ormiga');root.append(panel);
const header=make('header','','head'),avatar=make('div','','avatar');avatar.append(logo());
const identity=make('div','','identity');identity.append(make('strong','Ormiga'),make('small','Asistente del PEA'));
const close=make('button','×','close');close.type='button';close.setAttribute('aria-label','Cerrar Ormiga');header.append(avatar,identity,close);panel.append(header);
const log=make('div','','log');log.setAttribute('role','log');log.setAttribute('aria-live','polite');panel.append(log);
const form=make('form','','ask'),input=make('input');input.placeholder='Escribe tu pregunta…';input.maxLength=300;input.required=true;input.setAttribute('aria-label','Pregunta para Ormiga');
const send=make('button','Enviar','send');send.type='submit';form.append(input,send);panel.append(form);
const audioStatus=make('p','','audio-status');audioStatus.setAttribute('role','status');panel.append(audioStatus);
const language=()=>{try{return localStorage.getItem('pea-language')||'es'}catch{return 'es'}};
const stopDictation=attachDictation({form,input,status:audioStatus,getLanguage:language});
const foot=make('div','','foot'),suggest=make('button','Sugerir una pregunta','text-button');suggest.type='button';foot.append(make('small','Respuestas basadas en el portal'),suggest);panel.append(foot);
let index=null,loading=null,lastQuestion='',busy=false;
function scroll(){log.scrollTop=log.scrollHeight}
function bubble(text,kind='bot'){const b=make('div',text,'bubble '+kind);log.append(b);scroll();return b}
function linkList(sources,parent){
  if(!sources.length)return;
  const links=make('div','','sources');links.append(make('small','Fuentes'));
  for(const source of sources){const a=make('a',source.title);a.href=new URL(source.path,document.baseURI).href;links.append(a)}
  parent.append(links);
}
bubble('¡Hola!, Soy Ormiga!\n\nSoy tu Asistente... Dime, ¿Qué te Gustaría Aprender hoy?');
const prompts=make('div','','prompts');
for(const q of ['¿Qué es el PEA?','¿Cómo edito mi perfil?','Historia de Anérica']){
  const b=make('button',q,'chip');b.type='button';b.addEventListener('click',()=>ask(q));prompts.append(b);
}
log.append(prompts);
async function load(){
  if(!loading)loading=import('./ormiga-index.js').then(m=>m.getOrmigaIndex()).then(x=>{index=x;return x}).finally(()=>{loading=null});
  return loading;
}
function show(){panel.hidden=false;launch.setAttribute('aria-expanded','true');launch.setAttribute('aria-label','Cerrar Ormiga');input.focus();void load().catch(()=>{})}
function hide(){stopDictation();if('speechSynthesis'in window)speechSynthesis.cancel();panel.hidden=true;launch.setAttribute('aria-expanded','false');launch.setAttribute('aria-label','Abrir Ormiga');launch.focus()}
launch.addEventListener('click',()=>panel.hidden?show():hide());close.addEventListener('click',hide);
root.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){event.preventDefault();hide()}});
async function ask(value){
  const question=value.trim();if(!question||busy)return;
  busy=true;lastQuestion=question;input.value='';prompts.hidden=true;bubble(question,'user');
  const waiting=bubble('Buscando en el portal…','pending');send.disabled=true;
  try{
    const data=await load(),module=await import('./ormiga-index.js'),result=module.findOrmiga(question,data);
    waiting.remove();
    if(result.answer){
      const reply=bubble(result.answer+(result.sources?.length&&result.answer.length>=690?'…':''));
      addReadAloud(reply,result.answer,language);
      linkList(result.sources||[],reply);
    }else{
      const reply=bubble('No encontré información suficiente sobre tu pregunta. Prueba con otras palabras o consulta estas secciones.');
      linkList(result.suggestions?.length?result.suggestions:[{title:'Recursos Educativos',path:'recursos/'},{title:'EDU+',path:'educar/'},{title:'Información del portal',path:'info/'}],reply);
    }
    if(!data.online)bubble('No pude sincronizar las respuestas del equipo. Estoy usando el contenido disponible.','notice');
  }catch{waiting.remove();bubble('No pude consultar el índice. Intenta nuevamente en unos instantes.')}
  finally{busy=false;send.disabled=false;scroll();if(!panel.hidden)input.focus()}
}
form.addEventListener('submit',event=>{event.preventDefault();void ask(input.value)});
let suggestionForm=null;
suggest.addEventListener('click',()=>{
  if(suggestionForm){suggestionForm.remove();suggestionForm=null;return}
  const box=make('form','','suggest-form');suggestionForm=box;
  box.append(make('strong','Sugerir una pregunta'),make('p','Se enviará al equipo de desarrollo. Evita incluir datos personales. Solo se admite una sugerencia pendiente por cuenta.'));
  const text=make('textarea');text.maxLength=300;text.required=true;text.value=lastQuestion||input.value;text.setAttribute('aria-label','Pregunta sugerida');
  const consent=make('label','','consent'),check=make('input');check.type='checkbox';check.required=true;consent.append(check,document.createTextNode('Acepto enviar esta pregunta para revisión.'));
  const submit=make('button','Enviar sugerencia','send');submit.type='submit';const message=make('p','','form-status');message.setAttribute('role','status');
  box.append(text,consent,submit,message);panel.insertBefore(box,foot);text.focus();
  box.addEventListener('submit',async event=>{
    event.preventDefault();submit.disabled=true;
    try{
      const [{auth,db},{doc,getDoc,setDoc,serverTimestamp}]=await Promise.all([import('./firebase-config.js'),import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js')]);
      await auth.authStateReady();const user=auth.currentUser;
      if(!user||user.isAnonymous){message.textContent='Inicia sesión para enviar una sugerencia.';const a=make('a','Iniciar sesión');a.href=new URL('login/?return='+encodeURIComponent(location.href),document.baseURI).href;message.append(' ',a);return}
      const ref=doc(db,'botSuggestions',user.uid),existing=await getDoc(ref);
      if(existing.exists()){message.textContent='Ya tienes una sugerencia pendiente de revisión.';return}
      await setDoc(ref,{question:text.value.trim(),createdAt:serverTimestamp()});
      message.textContent='¡Gracias! Tu sugerencia fue enviada.';text.disabled=true;check.disabled=true;
    }catch(error){message.textContent=error.code==='permission-denied'?'No se pudo enviar. Comprueba tu sesión o si ya tienes una sugerencia pendiente.':'No se pudo enviar la sugerencia. Intenta nuevamente.'}
    finally{submit.disabled=false}
  });scroll();
});
