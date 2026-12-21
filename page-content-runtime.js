import { db } from './firebase-config.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {normalizeEditorBlocks} from './editor-format.js';

const page = document.body.dataset.cmsPage;
const main = document.querySelector('main');
function savePublicOfflineCopy(message) {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.ready.then(registration => {
    (navigator.serviceWorker.controller || registration.active)?.postMessage({type:'PEA_PUBLIC_PAGE',page,...message});
  }).catch(()=>{});
}

function clean(html) {
  const parsed = new DOMParser().parseFromString(`<main>${html}</main>`, 'text/html');
  const allowed = new Set('MAIN SECTION ARTICLE DIV P SPAN STRONG B EM I U H1 H2 H3 H4 UL OL LI BLOCKQUOTE HR BR A BUTTON IMG FIGURE FIGCAPTION TABLE THEAD TBODY TR TH TD DETAILS SUMMARY'.split(' '));
  parsed.querySelectorAll('script,style,iframe,object,embed,form,input,textarea,select,svg,math,link,meta,video,audio,source').forEach(node => node.remove());
  [...parsed.body.querySelectorAll('*')].forEach(node => {
    if (!allowed.has(node.tagName)) { node.replaceWith(...node.childNodes); return; }
    [...node.attributes].forEach(attribute => {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on') || name === 'style' || !['class','id','title','role','aria-label','aria-labelledby','href','target','rel','src','alt','type','open','data-action','data-target','data-href','data-vote','data-survey-id','data-news-vote','width','height','colspan','rowspan'].includes(name)) { node.removeAttribute(attribute.name); return; }
      if (name === 'href' || name === 'src') {
        try {
          const url = new URL(attribute.value, location.href);
          if (name === 'href' && !['http:', 'https:', 'mailto:'].includes(url.protocol) && !attribute.value.startsWith('#')) node.removeAttribute(name);
          if (name === 'src' && !['http:', 'https:', 'data:'].includes(url.protocol)) node.removeAttribute(name);
        } catch { node.removeAttribute(name); }
      }
    });
    if (node.tagName === 'A' && node.target === '_blank') node.rel = 'noopener noreferrer';
    const src = node.tagName === 'IMG' ? node.getAttribute('src') || '' : '';
    if (src.startsWith('data:') && !/^data:image\/(png|jpeg|webp);base64,/i.test(src)) node.remove();
  });
  return normalizeEditorBlocks(parsed.body.querySelector('main')).innerHTML;
}

function safeCss(css) {
  return (css || '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\s*\([^)]*\)/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/behavior\s*:[^;}]*/gi, '')
    .replace(/-moz-binding\s*:[^;}]*/gi, '')
    .replace(/<\/?style/gi, '');
}

if (page && main) {
  const requiredUpdate = page === 'actualizacion'
    ? main.querySelector('#update-1-30a')?.cloneNode(true)
    : null;
  const requiredSubjects = page === 'recursos'
    ? main.querySelector('.subject-grid')?.cloneNode(true)
    : null;
  try {
    const snapshot = await getDoc(doc(db, 'sitePages', page));
    if (snapshot.exists()) {
      const data = snapshot.data();
      if (typeof data.mainHtml === 'string' && data.mainHtml.length <= 650000) {
        const publicHtml = clean(data.mainHtml);
        main.innerHTML = publicHtml;
        const css = safeCss(data.customCss || '');
        savePublicOfflineCopy({html:publicHtml,css:css.includes('<')?'':css});
        if (requiredUpdate) {
          const outdated = main.querySelector('#update-1-30a');
          if (outdated) outdated.replaceWith(requiredUpdate);
          else main.insertBefore(requiredUpdate, main.firstChild);
        }
        if (requiredSubjects) {
          const oldSubjects = main.querySelector('.subject-grid');
          if (oldSubjects) oldSubjects.replaceWith(requiredSubjects);
          else main.append(requiredSubjects);
        }
        if (page === 'index') {
          main.querySelectorAll('.note').forEach(note => {
            if (/mensaje del equipo de desarrollo/i.test(note.querySelector('h1,h2,h3')?.textContent || '')) note.remove();
          });
        }
        if (data.customCss) {
          const style = document.createElement('style');
          style.dataset.editorStyle = 'true';
          style.textContent = safeCss(data.customCss);
          document.head.append(style);
        }
      }
    } else if (!snapshot.metadata.fromCache) savePublicOfflineCopy({clear:true});
  } catch (error) {
    console.warn('SYSTEM page override could not load', error.code || error.message);
  }
  document.dispatchEvent(new CustomEvent('pea-page-content-ready', { detail: { page } }));
  document.addEventListener('click', event => {
    const control = event.target.closest('[data-action]');
    if (!control) return;
    if (control.dataset.action === 'toggle') {
      const target = document.querySelector(control.dataset.target || '');
      if (target) target.hidden = !target.hidden;
    } else if (control.dataset.action === 'navigate') {
      try {
        const url = new URL(control.dataset.href || '', location.href);
        if (!['https:', 'http:'].includes(url.protocol)) return;
        if (url.origin !== location.origin && !confirm('Este enlace te llevará fuera del Portal. ¿Deseas continuar?')) return;
        location.href = url.href;
      } catch {}
    }
  });
}
