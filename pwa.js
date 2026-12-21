(() => {
  if(window.__peaPwaStarted)return;
  window.__peaPwaStarted=true;
  const base = new URL('./', document.baseURI);
  let installPrompt = null, requestedUpdate = false, registration = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const create = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const install = create('button', 'INSTALAR PEA', 'pea-install-button');
  install.type = 'button';
  install.setAttribute('aria-label', 'Instalar Portal Educativo Armiguense');
  const controls = document.querySelector('.footer-controls');
  if (controls && !standalone()) controls.append(install);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installPrompt = event;
  });
  window.addEventListener('appinstalled', () => { installPrompt = null; install.remove(); });
  function instructions() {
    if (document.getElementById('pea-install-dialog')) return;
    const dialog = create('dialog', '', 'pea-pwa-dialog');
    dialog.id = 'pea-install-dialog'; dialog.setAttribute('aria-labelledby','pea-install-title');
    const title = create('h2','Instalar PEA'); title.id = 'pea-install-title';
    const intro = create('p','Puedes agregar el portal a tu pantalla de inicio sin pagar ni usar Google Play.');
    const list = create('ol');
    for (const line of [
      'En Android, abre el menú de Chrome o Edge.',
      'Elige “Instalar aplicación” o “Agregar a la pantalla principal”, si aparece.',
      'Confirma la instalación. Encontrarás PEA entre tus aplicaciones.',
      'En iPhone o iPad, abre Safari, pulsa Compartir y elige “Agregar a pantalla de inicio”.'
    ]) list.append(create('li',line));
    const note = create('p','La opción depende del navegador y requiere HTTPS. Abre el sitio publicado para instalarlo.');
    const actions = create('div','','pea-pwa-actions'), close = create('button','CERRAR');
    close.type='button'; close.dataset.close='true'; close.addEventListener('click',()=>dialog.close());
    actions.append(close); dialog.append(title,intro,list,note,actions); document.body.append(dialog);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    if (dialog.showModal) dialog.showModal(); else { dialog.remove(); alert('Abre el menú del navegador y elige Instalar aplicación o Agregar a pantalla principal.'); }
  }
  install.addEventListener('click', async () => {
    if (!installPrompt) { instructions(); return; }
    const prompt = installPrompt; installPrompt = null;
    try { await prompt.prompt(); await prompt.userChoice; } catch { instructions(); }
  });
  document.querySelectorAll('[data-pwa-retry]').forEach(button=>button.addEventListener('click',()=>location.reload()));
  let notice;
  function connectivity() {
    if (!navigator.onLine && !document.querySelector('.pea-offline-notice')) {
      notice=create('div','Sin conexión · Las funciones de cuenta necesitan internet.','pea-offline-notice');
      notice.setAttribute('role','status'); document.body.prepend(notice);
    } else if (navigator.onLine && notice) { notice.remove(); notice=null; }
  }
  window.addEventListener('online',connectivity); window.addEventListener('offline',connectivity); connectivity();
  function updateAvailable(worker) {
    if (!worker || document.querySelector('.pea-update-notice')) return;
    const notice=create('div','Hay una actualización de PEA disponible.','pea-update-notice');
    notice.setAttribute('role','status');
    const button=create('button','ACTUALIZAR'); button.type='button';
    button.addEventListener('click',()=>{requestedUpdate=true;worker.postMessage({type:'PEA_SKIP_WAITING'});});
    notice.append(button); document.body.append(notice);
  }
  if ('serviceWorker' in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(requestedUpdate)location.reload();});
    navigator.serviceWorker.register(new URL('firebase-messaging-sw.js',base).href,{scope:base.pathname,updateViaCache:'none'}).then(reg=>{
      registration=reg; updateAvailable(reg.waiting);
      navigator.serviceWorker.ready.then(ready=>ready.active?.postMessage({type:'PEA_PREPARE_OFFLINE'})).catch(()=>{});
      reg.addEventListener('updatefound',()=>{
        const worker=reg.installing;
        worker?.addEventListener('statechange',()=>{
          if(worker.state==='installed'&&navigator.serviceWorker.controller)updateAvailable(reg.waiting||worker);
        });
      });
    }).catch(error=>console.warn('No se pudo registrar la PWA:',error.message));
  }
})();
