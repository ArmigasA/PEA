/* Shared with the Firebase messaging worker. Bump the version for cache migrations. */
importScripts('./pwa-precache.js');
const PEA_SCOPE = new URL(self.registration.scope);
const PEA_PREFIX = 'pea-pwa-' + encodeURIComponent(PEA_SCOPE.pathname) + '-';
const PEA_CACHE = PEA_PREFIX + 'v2';
const PEA_PUBLIC_PAGES = [
  './','recursos/','historia/','lenguaje/','matematicas/','tecnologia/','biologia/',
  'educar/','noticias/','noticia-pea/','info/','pea/','actualizacion/',
  'terminos/','privacidad/','creditos/','politica/'
];
const PEA_PUBLIC_URLS = new Set(PEA_PUBLIC_PAGES.map(path => new URL(path, PEA_SCOPE).href));
const PEA_PAGE_BY_ID = new Map(PEA_PUBLIC_PAGES.map(path => [
  path === './' ? 'index' : path.slice(0,-1), new URL(path, PEA_SCOPE).href
]));
const peaSnapshotKey = id => new URL('__pea_public_cache__/' + id, PEA_SCOPE).href;
const PEA_CORE = ['offline.html','manifest.webmanifest','pwa.js','pwa.css',
  'pea-app-192.png','pea-app-512.png','pea-app-maskable-512.png',
  'pea-app-apple-180.png'];

function peaStaticUrl(url) {
  if (url.origin !== PEA_SCOPE.origin || !url.pathname.startsWith(PEA_SCOPE.pathname) || url.search) return false;
  const path = url.pathname.slice(PEA_SCOPE.pathname.length);
  return /^[\w.-]+\.(js|css|png|jpe?g|webp|gif|svg|webmanifest)$/i.test(path)
    || /^pwa-icons\/[\w.-]+\.png$/i.test(path);
}
function peaCacheable(response) {
  return response.ok && !response.redirected && response.type === 'basic'
    && !/\b(no-store|private)\b/i.test(response.headers.get('cache-control') || '');
}
async function peaStore(cache, request, response) {
  if (peaCacheable(response)) {
    try { await cache.put(request, response.clone()); } catch {}
  }
  return response;
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(PEA_CACHE);
    await cache.addAll(PEA_CORE.map(path => new Request(new URL(path, PEA_SCOPE), {cache:'reload'})));
  })());
});
// Prepare public offline content after installation so it cannot block the install prompt.
let peaPreparing = false;
async function peaPrepareOffline() {
  if (peaPreparing) return;
  peaPreparing = true;
  try {
    const cache = await caches.open(PEA_CACHE);
    const marker = new URL('__pea_offline_ready__', PEA_SCOPE).href;
    if (await cache.match(marker)) return;
    const optional = [...new Set([...PEA_PUBLIC_PAGES, ...self.PEA_STATIC_ASSETS])];
    let complete = true;
    for (let i=0; i<optional.length; i+=8) {
      await Promise.all(optional.slice(i,i+8).map(async path => {
        try {
          const request = new Request(new URL(path, PEA_SCOPE), {cache:'reload',credentials:'omit'});
          const response = await fetch(request);
          if (!peaCacheable(response)) { complete=false; return; }
          await peaStore(cache, request, response);
        } catch { complete=false; }
      }));
    }
    if (complete) await cache.put(marker, new Response('ready'));
  } finally { peaPreparing=false; }
}
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PEA_PREFIX) && name !== PEA_CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'PEA_SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'PEA_PREPARE_OFFLINE') {
    event.waitUntil(peaPrepareOffline().catch(()=>{}));
    return;
  }
  if (event.data?.type !== 'PEA_PUBLIC_PAGE') return;
  const {page,html,css,clear} = event.data;
  const expected = PEA_PAGE_BY_ID.get(page);
  let source;
  try { source = new URL(event.source?.url); } catch { return; }
  if (!expected || source.origin !== PEA_SCOPE.origin ||
      ![expected, new URL(page + '.html', PEA_SCOPE).href, new URL((page === 'index' ? '' : page + '/') + 'index.html', PEA_SCOPE).href].includes(source.origin + source.pathname)) return;
  if (!clear && (typeof html !== 'string' || html.length > 650000 || typeof css !== 'string' || css.length > 20000 || css.includes('<'))) return;
  event.waitUntil((async () => {
    const cache = await caches.open(PEA_CACHE), key = peaSnapshotKey(page);
    if (clear) await cache.delete(key);
    else await cache.put(key, new Response(JSON.stringify({html,css}), {headers:{'Content-Type':'application/json'}}));
  })().catch(()=>{}));
});
async function peaOfflinePage() {
  const cache = await caches.open(PEA_CACHE);
  const response = await cache.match(new URL('offline.html', PEA_SCOPE).href);
  if (!response) return new Response('Sin conexión. Intenta nuevamente al recuperar internet.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  const base = PEA_SCOPE.pathname.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  const html = (await response.text()).replace('<base href="./" data-pwa-base>', '<base href="' + base + '" data-pwa-base>');
  return new Response(html, {headers:{'Content-Type':'text/html; charset=utf-8'}});
}
async function peaNavigation(request, publicPage) {
  const cache = await caches.open(PEA_CACHE);
  try {
    const response = await fetch(request, publicPage ? {credentials:'omit'} : undefined);
    return publicPage ? await peaStore(cache, request, response) : response;
  } catch {
    const saved = publicPage ? await cache.match(request) : null;
    if (!saved) return peaOfflinePage();
    let html = await saved.text(), updated = false;
    const page = [...PEA_PAGE_BY_ID].find(([,url]) => url === request.url)?.[0];
    if (page) {
      const snapshot = await cache.match(peaSnapshotKey(page));
      if (snapshot) {
        try {
          const data = await snapshot.json();
          if (typeof data.html === 'string' && typeof data.css === 'string' && /<main\b[^>]*>[\s\S]*?<\/main>/i.test(html)) {
            html = html.replace(/(<main\b[^>]*>)[\s\S]*?(<\/main>)/i, (_,start,end) => start + data.html + end);
            if (data.css) html = html.replace('</head>', () => '<style data-editor-style="true">' + data.css + '</style></head>');
            updated = true;
          }
        } catch {}
      }
    }
    html = html.replace(/<body\b[^>]*>/i, match => match +
      '<div class="pea-offline-notice" role="status">Sin conexión · ' +
      (updated ? 'Estás viendo la última copia pública guardada.' : 'Estás viendo una copia local del contenido base.') +
      ' Las funciones de cuenta requieren internet.</div>');
    return new Response(html, {headers:{'Content-Type':'text/html; charset=utf-8'}});
  }
}
async function peaAsset(request) {
  const cache = await caches.open(PEA_CACHE);
  try { return await peaStore(cache, request, await fetch(request, {credentials:'omit'})); }
  catch { return (await cache.match(request)) || Response.error(); }
}
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== PEA_SCOPE.origin || !url.pathname.startsWith(PEA_SCOPE.pathname)) return;
  if (request.mode === 'navigate') {
    event.respondWith(peaNavigation(request, PEA_PUBLIC_URLS.has(url.href)));
  } else if (peaStaticUrl(url)) {
    event.respondWith(peaAsset(request));
  }
});
