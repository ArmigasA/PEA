# PWA del Portal Educativo Armiguense

## Publicar

Sube los cambios del proyecto al repositorio conservando las carpetas, en especial
`pwa-icons/`. El manifiesto, los archivos `pwa*.js`, `pwa.css`, `offline.html`,
`firebase-messaging-sw.js` y las páginas HTML actualizadas deben quedar juntos
en la raíz publicada. GitHub Pages debe servir el sitio mediante HTTPS.
No hace falta crear otro proyecto Firebase ni publicar en Google Play.

## Instalar en Android

1. Abre el portal publicado en Chrome.
2. En el pie de página pulsa **INSTALAR PEA**. Si aparece el aviso del navegador,
   confirma la instalación.
3. Si no aparece, abre el menú de Chrome y busca **Instalar aplicación** o
   **Agregar a pantalla principal**. La disponibilidad depende del navegador.
4. Abre PEA desde su icono. En iPhone o iPad, usa Safari → Compartir →
   Agregar a pantalla de inicio, si está disponible.

## Sin conexión

La primera visita necesita internet para guardar los archivos públicos.
Las páginas educativas principales incluyen una copia base. Cuando visitas una
página pública con contenido publicado desde SYSTEM, se guarda también su última
copia pública recibida. Para actualizarla, abre esa página con conexión.
La caché puede borrarse si el navegador necesita espacio.

El inicio de sesión, los perfiles, las votaciones, las notificaciones y los
datos de Firebase necesitan conexión. Los datos de cuenta y las páginas privadas
no se guardan en la caché de la PWA. Las páginas personalizadas con parámetros
de URL tampoco tienen copia sin conexión.

## Actualizaciones

Cuando el navegador detecte una nueva versión del worker, mostrará un aviso
para actualizar. También puede activarse al cerrar las ventanas anteriores.
Al cambiar la lista de archivos estáticos, ejecuta
`node tools/build-pwa-precache.mjs` y sube el archivo generado
`pwa-precache.js`. Para migrar la caché completa, cambia `v1` en
`pwa-cache.js` por una versión nueva. Los archivos consultados en línea se
revalidan con la red.

## Probar localmente

Con Node.js instalado, desde la carpeta del proyecto ejecuta:

```sh
node tools/serve-pwa.mjs
```

Abre `http://localhost:8080/` en Chrome o Edge. Para probar la copia offline,
visita Historia con conexión, abre las herramientas de desarrollo → Application
→ Service Workers y activa **Offline**. Una dirección `file://` o una IP local
por HTTP no sustituye a HTTPS. En el teléfono, usa el sitio publicado por HTTPS.

Pruebas automatizadas de lógica y archivos

```sh
node --test tests/*.test.mjs
```

Prueba opcional con Chromium instalado

```sh
node tools/test-pwa-browser.mjs
```

Si Chrome está en otra ubicación, define `CHROME_PATH` con la ruta al ejecutable.
