import {publicPages,seedKnowledge,sourceFor,rankEntries,tokens,queryTokens} from './ormiga-data.js';
import {db} from './firebase-config.js';
import {collection,doc,getDoc,getDocs,query,where} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
let cached=null,pending=null,loadedAt=0;
window.addEventListener('ormiga-knowledge-updated',()=>{cached=null;loadedAt=0});
const timeout=promise=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('Tiempo de espera agotado')),8000))]);
function extract(html,page){
  const parsed=new DOMParser().parseFromString(html,'text/html');
  const main=parsed.querySelector('main')||parsed.body;
  main.querySelectorAll('script,style,nav,button,form,iframe,header,footer,[hidden]').forEach(n=>n.remove());
  const entries=[];let heading=page.title;
  for(const node of main.querySelectorAll('h1,h2,h3,h4,summary,p,li,blockquote')){
    const text=node.textContent.replace(/\s+/g,' ').trim();
    if(!text)continue;
    if(/^(H[1-4]|SUMMARY)$/.test(node.tagName)){heading=text.slice(0,140);continue}
    if(text.length<25)continue;
    for(let start=0;start<text.length;start+=650){
      const answer=text.slice(start,start+700).trim();
      entries.push({title:heading,answer,keywords:[page.title],sources:[page.id],type:'article'});
    }
    if(entries.length>=100)break;
  }
  return entries;
}
async function build(){
  let custom=new Map(),published=new Map(),knowledge=new Map(seedKnowledge.map(x=>[x.id,x])),online=true;
  try{
    const [pages,content,answers]=await timeout(Promise.all([
      getDocs(collection(db,'customPages')),getDocs(collection(db,'sitePages')),
      getDocs(query(collection(db,'botKnowledge'),where('published','==',true)))
    ]));
    pages.forEach(d=>custom.set(d.id,d.data().title));
    content.forEach(d=>published.set(d.id,d.data().mainHtml));
    answers.forEach(d=>knowledge.set(d.id,{...d.data(),id:d.id}));
    // A private override can hide a bundled answer without exposing its draft.
    await timeout(Promise.all(seedKnowledge.filter(item=>!answers.docs.some(d=>d.id===item.id)).map(async item=>{
      try{
        const override=await getDoc(doc(db,'botKnowledge',item.id));
        if(override.exists())knowledge.delete(item.id);
      }catch(error){
        if(error.code==='permission-denied')knowledge.delete(item.id);
        else throw error;
      }
    })));
  }catch{online=false}
  const pages=[...publicPages.map(([id])=>sourceFor(id)),...Array.from(custom.keys(),id=>sourceFor(id,custom)).filter(Boolean)];
  const articles=(await Promise.all(pages.map(async page=>{
    try{
      let html=published.get(page.id);
      if(typeof html!=='string'&&!page.id.startsWith('custom-')){
        const response=await timeout(fetch(new URL(page.id+'.html',document.baseURI)));
        if(!response.ok)return [];
        html=await response.text();
      }
      return typeof html==='string'?extract(html,page):[];
    }catch{return []}
  }))).flat();
  const curated=[...knowledge.values()].filter(x=>x.published===true&&typeof x.question==='string'&&typeof x.answer==='string')
    .map(x=>({...x,type:'answer'}));
  return {entries:[...curated,...articles],custom,online};
}
export async function getOrmigaIndex(force=false){
  if(!force&&cached&&Date.now()-loadedAt<300000)return cached;
  if(!pending)pending=build().then(result=>{cached=result;loadedAt=Date.now();return result}).finally(()=>{pending=null});
  return pending;
}
export function findOrmiga(question,index){
  const matches=rankEntries(question,index.entries);
  if(!matches.length){
    const words=queryTokens(question).expanded,ranked=[];
    for(const entry of index.entries){
      if(entry.type!=='article')continue;
      const heading=new Set(tokens(entry.title+' '+(entry.keywords||[]).join(' '))),body=new Set(tokens(entry.answer));
      const score=words.reduce((n,w)=>n+(heading.has(w)?3:body.has(w)?1:0),0);
      if(score)ranked.push({entry,score});
    }
    const suggestions=[];
    for(const {entry} of ranked.sort((a,b)=>b.score-a.score)){
      const source=sourceFor(entry.sources[0],index.custom);
      if(source&&!suggestions.some(x=>x.id===source.id))suggestions.push(source);
      if(suggestions.length===3)break;
    }
    return {answer:null,suggestions};
  }
  const first=matches[0].entry;
  const related=[];
  for(const match of matches){
    for(const id of match.entry.sources||[]){
      const source=sourceFor(id,index.custom);
      if(source&&!related.some(x=>x.id===id))related.push(source);
    }
  }
  return {answer:first.answer,sources:(first.sources||[]).map(id=>sourceFor(id,index.custom)).filter(Boolean),suggestions:related.slice(0,4)};
}
