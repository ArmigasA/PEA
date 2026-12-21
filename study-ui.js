import {articles,studyReferences,studyDay,previousDay,completeDays,streakCount} from './study-data.js';
import {auth,watchExperimental,getStudyRecords,getStudyName,getTodayRecord,recordStudy,recordAttempt} from './study-store.js';
import {makeFlame} from './streak-flame.js';
import {makeCalendar,statsText} from './streak-calendar.js';
import {ActivityTimer,formatDuration} from './study-timer.js';
import {summarizeStudy} from './study-stats.js';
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
    const [records,name]=await Promise.all([getStudyRecords(userId),getStudyName(userId)]);if(token!==generation)return;
    const days=completeDays(records),today=studyDay(),count=streakCount(days,today);
    main.replaceChildren(el('p','FUNCIONES EXPERIMENTALES · BETA','study-kicker'),el('h1','Mi racha de actividades'));
    const hero=el('section','','study-hero streak-hero');
    const flame=makeFlame(count,{large:true,showCount:true});flame.setAttribute('role','img');flame.setAttribute('aria-hidden','false');flame.setAttribute('aria-label',count+' días de racha');
    const cat=el('img','','streak-cat');cat.src=url('miau.png');cat.alt='';cat.width=236;cat.height=236;
    const catButton=el('button','','streak-cat-button');catButton.type='button';catButton.setAttribute('aria-label','Mostrar otro consejo del gato');catButton.append(cat);
    const speech=el('div',days.has(today)?'Felicidades '+name+', Cada vez mas cerca de ser Albert Einstein!':'Oye '+name+', Recuerda no perder tu racha. Solo debes aprender una Lección y Pan Comido!','streak-speech');
    speech.setAttribute('aria-live','polite');
    const completed=days.has(today);
    const phrases=completed?[
      '¡Racha cumplida, '+name+'!','¡Muy bien, '+name+'! Hoy aprendiste algo nuevo.',
      '¡Excelente, '+name+'! Sigue así.','¡Misión del día cumplida, '+name+'!',
      '¡Qué buen trabajo, '+name+'!','¡Un paso más hacia Einstein, '+name+'!',
      '¡Hoy también lo lograste, '+name+'!','¡Tu constancia merece un aplauso, '+name+'!',
      '¡Gran lección, '+name+'!','¡Racha a salvo, '+name+'! Nos vemos mañana.'
    ]:[
      name+', ¡una lección y listo!','¡Vamos, '+name+'! Tú puedes.',
      '¡Un pequeño paso, '+name+'!','¡Tu racha te espera, '+name+'!',
      name+', ¡aprendamos algo hoy!','¡Dos actividades y a celebrar, '+name+'!',
      '¡Ánimo, '+name+'!','Una lección puede sorprenderte, '+name+'.',
      '¡Pan comido, '+name+'!','¡No dejes escapar tu racha, '+name+'!'
    ];
    let phraseIndex=-1;
    catButton.addEventListener('click',()=>{
      phraseIndex=(phraseIndex+1)%phrases.length;speech.textContent=phrases[phraseIndex];
      speech.classList.remove('speech-refresh');void speech.offsetWidth;speech.classList.add('speech-refresh');
    });
    hero.append(flame,catButton,speech);
    const action=el('div','','streak-hero-actions');action.append(link('EXPLORAR LECTURAS','lectura/'),el('span',days.has(today)?'✓ Hoy completado':'Hoy pendiente','study-muted'));hero.append(action);
    const creation=auth.currentUser?.metadata?.creationTime;
    const parsed=creation?new Date(creation):null;
    const registered=parsed&&!Number.isNaN(parsed.getTime())?Math.min(today,studyDay(parsed)):Math.min(today,...records.map(x=>x.dayKey));
    main.append(hero,makeCalendar(records,registered,today,articles));
    main.append(el('p','El día cambia a las 00:00 de Argentina (UTC−3). Selecciona una fecha para consultar sus actividades.','study-muted'));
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
  const timer=new ActivityTimer();
  let saving=false;
  const visibility=()=>{
    if(document.hidden)timer.pause();
    else if(timer.active!==null&&timer.since===null)timer.start(timer.active);
  };
  document.addEventListener('visibilitychange',visibility);
  const tick=setInterval(()=>{
    for(const clock of main.querySelectorAll('[data-activity-clock]')){
      const id=clock.dataset.activityClock;
      clock.textContent=formatDuration((record?.metrics?.[id]?.durationMs||0)+timer.elapsed(id));
    }
  },250);
  window.addEventListener('pagehide',()=>{timer.pause();clearInterval(tick);document.removeEventListener('visibilitychange',visibility)},{once:true});
  const save=async question=>{
    if(saving)return;
    saving=true;main.inert=true;
    feedback.textContent='Guardando…';
    try{record=await recordStudy(userId,id,question);if(token!==generation)return;render();feedback.textContent='Lectura registrada para hoy.'}
    catch(error){feedback.textContent='No se pudo guardar. Revisa la conexión y la fecha del dispositivo. '+(error.code||'')}
    finally{saving=false;main.inert=false}
  };
  const attempt=async(qid,correct)=>{
    if(saving)return;
    const elapsed=timer.take(qid);saving=true;main.inert=true;feedback.textContent='Guardando intento…';
    try{
      record=await recordAttempt(userId,id,qid,correct,elapsed);
      if(token!==generation)return;
      render();feedback.textContent=correct?'Actividad completada.':'Todavía no. Revisa la lectura e inténtalo nuevamente.';
    }catch(error){
      timer.restore(qid,elapsed);feedback.textContent='No se pudo guardar el intento. Inténtalo nuevamente. '+(error.code||'');
    }finally{saving=false;main.inert=false}
  };
  function render(){
    main.replaceChildren(el('p',article.subject+' · BETA','study-kicker'),el('h1',article.title));
    const prose=el('article','','study-prose');
    for(const p of article.paragraphs)prose.append(el('p',p));
    if(studyReferences[id])prose.append(link('CONSULTAR CONTENIDO RELACIONADO',studyReferences[id]));
    prose.append(record?.read?el('p','✓ Lectura registrada hoy','study-success'):button('TERMINÉ DE LEER',()=>save(null)));
    main.append(prose,el('h2','Actividades del tema'),el('p','Responde correctamente al menos dos. Puedes volver a intentar una respuesta.'));
    const summary=summarizeStudy(record?[record]:[]);
    main.append(el('p','Progreso · '+summary.correct+' correctas · '+summary.incorrect+' incorrectas · '+formatDuration(summary.durationMs)+(summary.missingTime?' (tiempo parcial)':''),'activity-summary'));
    article.questions.forEach(([question,options,correct],i)=>{
      const qid='q'+(i+1),done=record?.completed?.includes(qid);
      const form=el('form','','study-quiz'),fieldset=el('fieldset'),legend=el('legend',(i+1)+'. '+question);
      fieldset.append(legend);fieldset.disabled=!record?.read||done;
      const metric=record?.metrics?.[qid],meter=el('p','','activity-meter');
      const clock=el('strong',formatDuration(metric?.durationMs||0));clock.dataset.activityClock=qid;
      meter.append(document.createTextNode((done?'1 correcta':'0 correctas')+' · '+(metric?.incorrect||0)+' incorrectas · '),clock);
      if(done&&!metric)meter.append(document.createTextNode(' · Tiempo anterior no registrado'));
      fieldset.append(meter);
      fieldset.addEventListener('focusin',()=>{if(!done&&(timer.active!==qid||timer.since===null)&&!document.hidden)timer.start(qid)});
      fieldset.addEventListener('focusout',event=>{if(timer.active===qid&&!fieldset.contains(event.relatedTarget))timer.pause()});
      options.forEach((option,j)=>{
        const label=el('label','','study-option'),radio=el('input');radio.type='radio';radio.name=qid;radio.value=String(j);radio.required=true;
        label.append(radio,document.createTextNode(option));fieldset.append(label);
      });
      const submit=el('button','COMPROBAR','study-action');submit.type='submit';fieldset.append(submit);form.append(fieldset);
      if(done)form.append(el('p','✓ Actividad completada','study-success'));
      form.addEventListener('submit',event=>{
        event.preventDefault();const chosen=new FormData(form).get(qid);
        if(chosen===null)return;
        void attempt(qid,Number(chosen)===correct);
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
