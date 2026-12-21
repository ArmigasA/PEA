import {completeDays} from './study-data.js';
import {summarizeStudy,keyDate,dateKey,monthKey,shiftMonth} from './study-stats.js';
import {formatDuration} from './study-timer.js';

const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const dateLabel=key=>keyDate(key).toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
export function statsText(records){
  const s=summarizeStudy(records);
  return s.correct+' correctas · '+s.incorrect+' incorrectas · '+formatDuration(s.durationMs)+(s.missingTime?' (tiempo parcial)':'');
}
export function makeCalendar(records,registered,today,articles){
  const days=completeDays(records),host=el('section','','study-card study-calendar');
  host.append(el('h2','Calendario de racha'));
  const firstMonth=monthKey(registered),lastMonth=monthKey(today);
  let month=lastMonth,selected=today;
  const controls=el('div','','calendar-controls'),prev=el('button','‹'),next=el('button','›'),heading=el('strong');
  prev.type=next.type='button';prev.setAttribute('aria-label','Mes anterior');next.setAttribute('aria-label','Mes siguiente');
  controls.append(prev,heading,next);
  const grid=el('div','','calendar-grid'),details=el('div','','calendar-details');details.setAttribute('aria-live','polite');
  const legend=el('p','','calendar-legend');
  for(const [label,state] of [['Completado','done'],['Sin racha','missed'],['Hoy pendiente','pending']]){
    const item=el('span','● '+label,'legend-'+state);legend.append(item);
  }
  host.append(controls,grid,legend,details);
  function showDetails(){
    const entries=records.filter(x=>x.dayKey===selected),done=days.has(selected);
    details.replaceChildren(el('strong',dateLabel(selected)),el('p',done?'Racha completada':selected===today?'Hoy pendiente':'Sin racha completada'));
    if(!entries.length){details.append(el('p','Sin actividades registradas.'));return}
    details.append(el('p',statsText(entries)));
    for(const entry of entries){
      const title=articles.find(a=>a.id===entry.articleId)?.title||entry.articleId;
      details.append(el('p',title+' · '+statsText([entry]),'study-muted'));
    }
  }
  function render(){
    const year=Math.floor(month/100),m=month%100;
    heading.textContent=new Date(Date.UTC(year,m-1,1,12)).toLocaleDateString('es-AR',{month:'long',year:'numeric',timeZone:'UTC'});
    prev.disabled=month<=firstMonth;next.disabled=month>=lastMonth;grid.replaceChildren();
    for(const d of ['L','M','X','J','V','S','D'])grid.append(el('span',d,'calendar-weekday'));
    const start=new Date(Date.UTC(year,m-1,1,12)),offset=(start.getUTCDay()+6)%7;
    for(let i=0;i<offset;i++)grid.append(el('span'));
    const total=new Date(Date.UTC(year,m,0)).getUTCDate();
    for(let d=1;d<=total;d++){
      const key=dateKey(new Date(Date.UTC(year,m-1,d,12))),b=el('button',String(d),'calendar-day');
      b.type='button';b.disabled=key<registered||key>today;
      const state=key<registered||key>today?'outside':days.has(key)?'done':key===today?'pending':'missed';
      b.classList.add(state);b.setAttribute('aria-label',dateLabel(key)+' · '+({done:'Completado',pending:'Hoy pendiente',missed:'Sin racha',outside:'Fuera del período'})[state]);
      b.setAttribute('aria-pressed',String(key===selected));
      b.addEventListener('click',()=>{selected=key;render();showDetails()});grid.append(b);
    }
  }
  function move(delta){const target=shiftMonth(month,delta);if(target<firstMonth||target>lastMonth)return;month=target;selected=month===lastMonth?today:Math.max(registered,month*100+1);render();showDetails()}
  prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
  render();showDetails();return host;
}
