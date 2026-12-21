/* PEA PWA v2 */
importScripts('./pwa-cache.js');

// Keep installation available if the Firebase CDN cannot be reached.
try {
  importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js');
  firebase.initializeApp({
    apiKey: 'AIzaSyBwh0Q33XOipGmxwK1mAHLeOt97Z5ehYT8',
    authDomain: 'registro-pea.firebaseapp.com',
    projectId: 'registro-pea',
    messagingSenderId: '203315680971',
    appId: '1:203315680971:web:afd8cf1ff367b5bb0d2d4e'
  });
  const messaging=firebase.messaging();
  messaging.onBackgroundMessage(payload=>{
    const title=payload.notification?.title||payload.data?.title||'Novedades del PEA';
    const options={body:payload.notification?.body||payload.data?.body||'Hay una nueva comunicación del Portal Educativo Armiguense.',icon:new URL('pea-app-192.png',self.registration.scope).href,data:{url:payload.fcmOptions?.link||payload.data?.url||'actualizacion/'}};
    return self.registration.showNotification(title,options);
  });
} catch (error) {
  console.warn('Firebase Messaging no está disponible en este inicio.', error);
  self.addEventListener('push', event=>{
    let payload;
    try { payload=event.data?.json()||{}; } catch { return; }
    const title=payload.notification?.title||payload.data?.title||'Novedades del PEA';
    event.waitUntil(self.registration.showNotification(title,{
      body:payload.notification?.body||payload.data?.body||'Hay una nueva comunicación del Portal Educativo Armiguense.',
      icon:new URL('pea-app-192.png',self.registration.scope).href,
      data:{url:payload.fcmOptions?.link||payload.fcm_options?.link||payload.data?.url||'actualizacion/'}
    }));
  });
}
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const scope=new URL(self.registration.scope);
  let target=new URL('actualizacion/',scope);
  try{
    const candidate=new URL(event.notification.data?.url||'actualizacion/',scope);
    if(candidate.origin===scope.origin&&candidate.pathname.startsWith(scope.pathname)
      && ['https:','http:'].includes(candidate.protocol))target=candidate;
  }catch{}
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(windows=>{
    const existing=windows.find(client=>client.url.startsWith(scope.href));
    return existing?existing.navigate(target.href):self.clients.openWindow(target.href);
  }));
});
