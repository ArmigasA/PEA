import {db} from './firebase-config.js';
import {collection,getDocs} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {canonicalLink,findReferences} from './svl-utils.js';

const trustedHosts = new Set(['google.com','www.google.com','youtube.com','www.youtube.com','youtu.be','wikipedia.org','es.wikipedia.org','en.wikipedia.org','pt.wikipedia.org','github.com','x.com','instagram.com','www.instagram.com','firebase.google.com']);
let verified = new Set(), scheduled = false;
const pending = new Set();
const portalBase = new URL('./',document.baseURI);
function internal(url) {
  return url.origin === portalBase.origin && (url.pathname === portalBase.pathname.slice(0,-1) || url.pathname.startsWith(portalBase.pathname));
}
export function classifyLink(raw) {
  let url; try { url = new URL(raw,document.baseURI); } catch { return null; }
  if (url.protocol === 'mailto:') return verified.has(canonicalLink(raw,document.baseURI)) ? 'verified' : 'suspicious';
  if (!['http:','https:'].includes(url.protocol)) return ['javascript:','data:'].includes(url.protocol) ? 'suspicious' : null;
  if (internal(url)) return null;
  if (url.protocol === 'https:' && !url.username && !url.password && verified.has(canonicalLink(raw,document.baseURI))) return 'verified';
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hostname.includes('xn--') || /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) return 'suspicious';
  return trustedHosts.has(url.hostname.toLowerCase()) ? 'safe' : 'suspicious';
}
const labels = {safe:'SVL · Dominio conocido, conexión HTTPS',suspicious:'SVL · Enlace sospechoso o sin verificar',verified:'SVL · Verificado por el Equipo de Desarrollo'};
function linkTextReferences(root) {
  const filter = {
    acceptNode(node) {
      if (!node.nodeValue || !/[@]|https?:\/\/|www\./i.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
      if (node.parentElement?.closest('a,button,script,style,textarea,input,select,option,code,pre,svg,math,summary,[contenteditable],[data-no-svl]')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  };
  const nodes=[];
  if(root.nodeType===Node.TEXT_NODE) {if(filter.acceptNode(root)===NodeFilter.FILTER_ACCEPT) nodes.push(root);}
  else {
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,filter);
    while(walker.nextNode()) nodes.push(walker.currentNode);
  }
  for(const node of nodes) {
    const text=node.nodeValue, refs=findReferences(text); if(!refs.length) continue;
    const fragment=document.createDocumentFragment(); let end=0;
    for(const ref of refs) {
      fragment.append(document.createTextNode(text.slice(end,ref.start)));
      const link=document.createElement('a'); link.href=ref.href; link.textContent=ref.label; link.dataset.svlAuto='true';
      fragment.append(link); end=ref.end;
    }
    fragment.append(document.createTextNode(text.slice(end))); node.replaceWith(fragment);
  }
}
function scan() {
  scheduled=false;
  if(!document.body) return;
  const roots=[...pending]; pending.clear();
  const links=new Set();
  for(const root of roots) {
    if(!root.isConnected) continue;
    linkTextReferences(root);
    if(root.nodeType===Node.ELEMENT_NODE) {
      if(root.matches('a[href]')) links.add(root);
      root.querySelectorAll('a[href]').forEach(link=>links.add(link));
    }
    if(root.nodeType===Node.TEXT_NODE && root.parentElement?.matches('a[href]')) links.add(root.parentElement);
  }
  links.forEach(link=>{
    const kind=classifyLink(link.getAttribute('href'));
    for(const key of Object.keys(labels)) link.classList.toggle('svl-'+key,kind===key);
    if(kind) {link.dataset.svlLabel=labels[kind];link.title=labels[kind];}
    else if(link.dataset.svlLabel) {if(link.title===link.dataset.svlLabel)link.removeAttribute('title');delete link.dataset.svlLabel;}
  });
}
function schedule(root) {
  if(!document.body) return;
  pending.add(root instanceof Node ? root : document.body);
  if(!scheduled){scheduled=true;requestAnimationFrame(scan);}
}
document.addEventListener('pea-page-content-ready',schedule);
new MutationObserver(records=>{
  for(const record of records) {
    if(record.type==='childList') record.addedNodes.forEach(schedule);
    else schedule(record.target);
  }
}).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['href']});
if(document.body) schedule(); else document.addEventListener('DOMContentLoaded',schedule,{once:true});
getDocs(collection(db,'verifiedLinks')).then(snapshot=>{
  verified=new Set(snapshot.docs.map(item=>canonicalLink(item.data().url)).filter(Boolean));schedule();
}).catch(()=>{});
document.addEventListener('click',event=>{
  const link=event.target.closest?.('a[href]'); if(!link) return;
  if(/^\s*(javascript|data):/i.test(link.getAttribute('href'))) {event.preventDefault();event.stopImmediatePropagation();return;}
  if(classifyLink(link.href)==='suspicious' && !confirm('Este enlace externo es sospechoso o aún no fue verificado. ¿Quieres abrirlo igualmente?')) {
    event.preventDefault();event.stopImmediatePropagation();
  }
},true);
