# Revisión local de Ormiga y Firebase

## Aviso de GitHub

La cadena detectada en la configuración web de Firebase identifica el proyecto. Firebase documenta que estas claves de cliente pueden ser públicas cuando están restringidas a las API correspondientes. La seguridad de los datos depende de las reglas y de los controles de acceso. Una clave sin restricciones puede facilitar el consumo indebido de cuotas.

1. En Google Cloud Console, abre **APIs y servicios → Credenciales** y selecciona la clave del sitio.
2. Revisa **Restricciones de API**. Limita la clave a las API de Firebase que requiere el portal. No incluyas Gemini ni otras API ajenas a este uso.
3. Revisa las restricciones de aplicación para sitios web y los dominios reales donde se publica. Comprueba después el registro, el acceso con Google, Firestore y las notificaciones.
4. En Firebase Console revisa las reglas publicadas y las cuotas. Configura App Check para la aplicación web, observa las métricas y activa la aplicación obligatoria donde corresponda después de probarla.
5. Si la clave tiene permisos ajenos al portal o se detecta abuso, crea una clave restringida, actualiza la configuración y revoca la anterior cuando compruebes que funciona. Las credenciales privadas filtradas siempre deben revocarse o rotarse.
6. Revisa la alerta de GitHub y ciérrala con la resolución que corresponda a lo verificado. Eliminar la cadena de un archivo no la elimina del historial ni de la aplicación publicada.

Documentación de referencia: https://firebase.google.com/docs/projects/api-keys

## Cambios locales

- Las respuestas ocultas de la biblioteca del bot quedan limitadas al equipo de desarrollo mediante las reglas. La búsqueda pública consulta solo las publicadas.
- Las notificaciones en segundo plano solo pueden abrir destinos dentro del portal.
- La revisión de archivos buscó patrones de claves privadas, credenciales de cuentas de servicio y tokens conocidos, además de menciones explícitas a herramientas de generación. La clave web de Firebase aparece en la configuración y en el service worker. Un escaneo por patrones no detecta todos los secretos ni permite determinar quién escribió un archivo.
- App Check requiere una clave de sitio y configuración en Firebase Console. El proyecto local no tiene configurada esa clave.

## Publicación y comprobaciones

Copia los archivos modificados al repositorio y publica las reglas de Firestore antes de usar la nueva búsqueda. Desde la carpeta del sitio, con Firebase CLI autenticado en el proyecto correcto:

    firebase deploy --only firestore:rules

Prueba como visitante y como desarrollador. Una respuesta oculta no debe aparecer a visitantes, mientras que el equipo debe poder editarla. Las pruebas locales de JavaScript no sustituyen pruebas de reglas con el emulador ni la revisión del proyecto desplegado.
