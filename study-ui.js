import {articles,studyReferences,studyDay,previousDay,completeDays,streakCount} from './study-data.js';
import {auth,watchExperimental,getStudyRecords,getTodayRecord,recordStudy} from './study-store.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const main=document.querySelector('main'),view=document.body.dataset.studyView;
const base=document.querySelector('base')?.href||document.baseURI;
const url=(path)=>new URL(path,base).href;
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const link=(text,path,cls='study-action')=>{const a=el('a',text,cls);a.href=url(path);return a};
const button=(text,fn)=>{const b=el('button',text,'study-action');b.type='button';b.addEventListener('click',fn);return b};
let stop=null,uid='',generation=0;
function gate(message){
  main.replaceChildren(el('p','FUNCIONES EXPERIMENTALES · BETA','study-kicker'),el('h1',view==='racha'?'Mi racha':'Lecturas y actividades'),el('p',message));
  main.append(link('IR A FUNCIONES+','funciones/'));
}
function dayLabel(key){
  const date=new Date(Date.UTC(Math.floor(key/10000),Math.floor(key/100)%100-1,key%100,12));
  return date.toLocaleDateString('es-AR',{day:'numeric',month:'short',timeZone:'UTC'});
}
function catalog(){
  main.replaceChildren(el('p','FUNCIONES EXPERIMENTALES · BETA','study-kicker'),el('h1','Lecturas y actividades'),el('p','Elige una lectura y responde al menos dos preguntas relacionadas para completar el día.'));
  const grid=el('div','','study-grid');
  for(const article of articles){
    const card=el('article','','study-card');
    card.append(el('small',article.subject,'study-kicker'),el('h2',article.title),el('p',article.questions.length+' actividades disponibles'),link('LEER Y PRACTICAR','lectura/?tema='+article.id));
    grid.append(card);
  }
  main.append(grid,link('VER MI RACHA','racha/'));
}
async function renderStreak(userId,token){
  main.replaceChildren(el('p','Cargando tu progreso…'));
  try{
    const records=await getStudyRecords(userId);if(token!==generation)return;
    const days=completeDays(records),today=studyDay(),count=streakCount(days,today);
    main.replaceChildren(el('p','FUNCIONES EXPERIMENTALES · BETA','study-kicker'),el('h1','Mi racha de actividades'));
    const hero=el('section','','study-hero');
    hero.append(el('strong',count+' '+(count===1?'día':'días'),'study-count'),el('p',days.has(today)?'¡Racha de hoy completada!':'Lee un artículo y responde correctamente al menos dos actividades del mismo tema para completar hoy.'),link('EXPLORAR LECTURAS','lectura/'));
    const history=el('section','','study-card');history.append(el('h2','Últimos 7 días'));
    const list=el('div','','study-week');let day=today;
    for(let i=0;i<7;i++,day=previousDay(day)){
      const item=el('div','','study-day '+(days.has(day)?'done':''));
      item.append(el('strong',days.has(day)?'✓':'—'),el('span',i===0?'Hoy':dayLabel(day)));list.append(item);
    }
    history.append(list,el('p','El día cambia a las 00:00 de Argentina (UTC−3). Una jornada incompleta interrumpe la racha al finalizar.','study-muted'));
    main.append(hero,history);
  }catch(error){if(token===generation)main.replaceChildren(el('h1','Mi racha'),el('p','No se pudo cargar el progreso. Revisa tu conexión y vuelve a intentar.'),button('REINTENTAR',()=>renderStreak(userId,token)))}
}
async function reading(userId,token){
  const id=new URL(location.href).searchParams.get('tema');
  if(!id){catalog();return}
  const article=articles.find(x=>x.id===id);
  if(!article){main.replaceChildren(el('h1','Lectura no encontrada'),link('VOLVER A LECTURAS','lectura/'));return}
  main.replaceChildren(el('p','Cargando la lectura…'));
  let record;
  try{record=await getTodayRecord(userId,id)}catch{
    if(token===generation)main.replaceChildren(el('h1','No se pudo cargar el progreso'),button('REINTENTAR',()=>reading(userId,token)));
    return;
  }
  if(token!==generation)return;
  const feedback=el('p','','study-feedback');feedback.setAttribute('role','status');
  const save=async question=>{
    feedback.textContent='Guardando…';
    try{record=await recordStudy(userId,id,question);if(token!==generation)return;render();feedback.textContent=question?'Actividad completada.':'Lectura registrada para hoy.'}
    catch(error){feedback.textContent='No se pudo guardar. Revisa la conexión y la fecha del dispositivo. '+(error.code||'')}
  };
  function render(){
    main.replaceChildren(el('p',article.subject+' · BETA','study-kicker'),el('h1',article.title));
    const prose=el('article','','study-prose');
    for(const p of article.paragraphs)prose.append(el('p',p));
    if(studyReferences[id])prose.append(link('CONSULTAR CONTENIDO RELACIONADO',studyReferences[id]));
    prose.append(record?.read?el('p','✓ Lectura registrada hoy','study-success'):button('TERMINÉ DE LEER',()=>save(null)));
    main.append(prose,el('h2','Actividades del tema'),el('p','Responde correctamente al menos dos. Puedes volver a intentar una respuesta.'));
    article.questions.forEach(([question,options,correct],i)=>{
      const qid='q'+(i+1),done=record?.completed?.includes(qid);
      const form=el('form','','study-quiz'),fieldset=el('fieldset'),legend=el('legend',(i+1)+'. '+question);
      fieldset.append(legend);fieldset.disabled=!record?.read||done;
      options.forEach((option,j)=>{
        const label=el('label','','study-option'),radio=el('input');radio.type='radio';radio.name=qid;radio.value=String(j);radio.required=true;
        label.append(radio,document.createTextNode(option));fieldset.append(label);
      });
      const submit=el('button','COMPROBAR','study-action');submit.type='submit';fieldset.append(submit);form.append(fieldset);
      if(done)form.append(el('p','✓ Actividad completada','study-success'));
      form.addEventListener('submit',event=>{
        event.preventDefault();const chosen=new FormData(form).get(qid);
        if(chosen===null)return;
        if(Number(chosen)!==correct){feedback.textContent='Todavía no. Revisa la lectura e inténtalo nuevamente.';return}
        fieldset.disabled=true;void save(qid).finally(()=>{fieldset.disabled=false});
      });
      main.append(form);
    });
    main.append(feedback,link('VOLVER A LECTURAS','lectura/'),link('MI RACHA','racha/'));
  }
  render();
}
onAuthStateChanged(auth,user=>{
  stop?.();stop=null;uid='';generation++;
  if(!user||user.isAnonymous){gate('Inicia sesión y habilita las funciones experimentales para acceder.');main.append(link('INICIAR SESIÓN','login/'));return}
  uid=user.uid;
  stop=watchExperimental(uid,enabled=>{
    if(uid!==user.uid)return;
    const token=++generation;
    if(!enabled){gate('Activa las funciones experimentales desde tu perfil para acceder a esta sección.');return}
    if(view==='racha')void renderStreak(uid,token);
    else void reading(uid,token);
  },()=>gate('No se pudieron consultar tus preferencias. Intenta recargar la página.'));
});
