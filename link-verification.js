import {db} from './firebase-config.js';
import {collection,getDocs} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const trustedHosts = new Set(['google.com','www.google.com','youtube.com','www.youtube.com','youtu.be','wikipedia.org','es.wikipedia.org','en.wikipedia.org','pt.wikipedia.org','github.com','x.com','instagram.com','www.instagram.com','firebase.google.com']);
let verified = new Set(), enabled = true, scheduled = false;
const normalized = url => `${url.origin}${url.pathname}${url.search}`;
const portalBase = new URL('./',document.baseURI);
function internal(url){return url.origin===portalBase.origin&&(url.pathname===portalBase.pathname.slice(0,-1)||url.pathname.startsWith(portalBase.pathname))}
export function classifyLink(raw) {
  let url; try { url = new URL(raw, document.baseURI); } catch { return null; }
  if (!['http:','https:'].includes(url.protocol) || internal(url)) return null;
  if (url.protocol === 'https:' && !url.username && !url.password && verified.has(normalized(url))) return 'verified';
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hostname.includes('xn--') || /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) return 'suspicious';
  return trustedHosts.has(url.hostname.toLowerCase()) ? 'safe' : 'suspicious';
}
const labels = {safe:'SVL · Dominio conocido, conexión HTTPS',suspicious:'SVL · Enlace sospechoso o sin verificar',verified:'SVL · Verificado por el Equipo de Desarrollo'};
function scan() {
  scheduled = false;
  document.querySelectorAll('a[href]').forEach(link=>{
    const kind = enabled ? classifyLink(link.getAttribute('href')) : null;
    for (const key of Object.keys(labels)) link.classList.toggle(`svl-${key}`,kind===key);
    if(kind){link.dataset.svlLabel=labels[kind];link.setAttribute('title',labels[kind]);}
    else if(link.dataset.svlLabel){if(link.title===link.dataset.svlLabel)link.removeAttribute('title');delete link.dataset.svlLabel;}
  });
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(scan)}}
try { enabled=JSON.parse(localStorage.getItem('pea-site-settings')||'{}').linkCheck !== false; } catch {}
document.addEventListener('pea-effects-updated',event=>{enabled=event.detail?.settings?.linkCheck !== false;schedule()});
document.addEventListener('pea-page-content-ready',schedule);
new MutationObserver(schedule).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
schedule();
getDocs(collection(db,'verifiedLinks')).then(snapshot=>{verified=new Set(snapshot.docs.map(item=>item.data().url));schedule()}).catch(()=>{});
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]');
  if(enabled&&link&&classifyLink(link.href)==='suspicious'&&!confirm('Este enlace externo es sospechoso o aún no fue verificado. ¿Quieres abrirlo igualmente?')){event.preventDefault();event.stopImmediatePropagation()}
},true);
