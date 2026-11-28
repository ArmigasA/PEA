# Firebase en el PEA

La app usa Firebase Authentication y Cloud Firestore. Las fotos se comprimen en el navegador y se guardan en Firestore; Firebase Storage no es necesario. Las reglas deben publicarse desde `firestore.rules` después de cada cambio; este cliente no publica reglas.

## Firestore

Crea la base Standard en modo de producción y publica `firestore.rules` desde **Firestore → Rules**. Las reglas cubren perfiles privados/públicos, imágenes comprimidas en subdocumentos, tokens privados de notificaciones y las invitaciones adulto-estudiante. El acceso SYSTEM se valida por UID fijo en reglas; los campos del perfil público no otorgan permisos administrativos. El rango de cuenta `Padre` ya está admitido.

### App Check

`firebase-config.js` ya inicializa App Check si se completa `appCheckSiteKey`. En Firebase/Google Cloud crea y registra una clave web de reCAPTCHA Enterprise para el dominio publicado, pega únicamente su **clave pública de sitio** en esa variable y publica los cambios. Primero revisa las métricas de App Check; después activa la aplicación forzosa para Firestore (y los servicios usados) desde Firebase Console. App Check aún no está activo hasta completar esos pasos. No agregues una clave secreta al repositorio. Para pruebas locales, sigue la guía oficial del proveedor Debug y no publiques ese token.

## Notificaciones

Los avisos dentro del sitio funcionan al activar el control en Perfil → Configuración. Para notificaciones push, en Firebase Console ve a **Project settings → Cloud Messaging → Web Push certificates**, genera o copia la clave pública y colócala en `fcmVapidKey` dentro de `firebase-config.js`. Publica `firebase-messaging-sw.js` en la raíz del sitio HTTPS. La persona usuaria debe permitir notificaciones en su navegador. La app guarda su token de forma privada en `users/{uid}/pushTokens`; desde Configuración puede copiarlo para una prueba.

El navegador puede recibir notificaciones en segundo plano cuando Firebase Cloud Messaging envíe un mensaje. Para probar, Firebase permite enviar una notificación de prueba a un token desde **Messaging → Notifications composer → Send test message**. El envío automático de campañas para todos los usuarios requiere una aplicación de servidor de confianza; nunca pongas credenciales Admin en el HTML o JavaScript público.

## Idiomas

La preferencia de idioma (español, inglés o portugués) se guarda en `users/{uid}.settings.language`. `i18n.js` traduce navegación, controles y resúmenes seleccionados; el aviso de idioma señala que algunos textos extensos aún se muestran en español.

## Vinculación adulto-estudiante

Cada cuenta debe completar el perfil con el rango correspondiente. El estudiante crea un código aleatorio de un solo uso y lo comparte en privado. La invitación y un bloqueo por estudiante se escriben juntos; Firestore Rules impide crear otra relación mientras la primera exista. El adulto la canjea con correo verificado y rango Padre, Adulto o Equipo de Desarrollo; las reglas exigen un correo distinto y rango Estudiante para la otra cuenta. Cualquiera de las dos cuentas puede desvincularse, eliminando en un mismo lote el vínculo y su bloqueo. Las invitaciones antiguas sin bloqueo se mantienen legibles para permitir su cancelación.

La verificación de correo comprueba acceso a esa dirección, no edad ni identidad legal. La vinculación no sustituye la supervisión de un adulto ni controles parentales del dispositivo.

## Límites del plan gratuito

Cada documento de Firestore admite hasta 1 MiB. Las imágenes se reducen a un máximo de 220.000 caracteres para el avatar y 500.000 para el banner, en un documento aparte. Controla las cuotas de Firestore en Firebase Console si aumenta el uso.

## Acceso de desarrollador

El UID autorizado para el rango Equipo de Desarrollo se valida en profile.js y en las reglas de Firestore. Los nombres ADMIN, AD y Desarrollador quedan reservados por Rules. La contraseña no se guarda en el código: el panel vuelve a autenticar la cuenta mediante Firebase Authentication. Por eso, el texto ingresado debe coincidir con la contraseña actual de esa cuenta; el sitio no contiene ni compara una clave fija llamada `SystemAccess`. La cuenta autorizada debe tener proveedor Correo/Contraseña. La insignia se muestra solo para ese UID con el rango autorizado; en ese perfil puede habilitarse una insignia GOB complementaria.

## Votos privados y acceso SYSTEM

El portal usa Authentication Anónima para que visitantes puedan enviar un voto sin crear una cuenta. En Firebase Console, abre **Authentication → Sign-in method** y habilita **Anonymous**. Los votos se guardan en `votes/{contentId}/ballots/{uid}` sin correo ni perfil público. Cada persona puede cambiar su voto; solo el Equipo de Desarrollo puede leer los documentos y consultar el resumen desde **Perfil → insignia (tres clics) → SYSTEM**. La interfaz muestra resultados agregados, nunca correos ni nombres de quienes votaron.

SYSTEM incorpora herramientas para consultar/exportar votos, buscar perfiles por UID y asignar/revocar el rango GOB, editar páginas de forma segura con historial de versiones, revisar el registro de actividad, consultar avisos publicados y verificar el estado local de sesión/App Check. Esa revisión no puede confirmar desde el cliente qué reglas están publicadas ni si Firebase fuerza App Check; ambos datos se comprueban en Firebase Console. Al guardar o restaurar desde SYSTEM las páginas Términos, Privacidad o U. Actualización, se añade un documento inmutable a `siteNotifications`; las cuentas registradas pueden verlo en la campana y en el registro de U. Actualización. Se conserva la preferencia de lectura en `users/{uid}.settings.notificationReadIds`.

El editor guarda las publicaciones en `sitePages/{pageId}`, las copias previas en `sitePageRevisions/{pageId}/versions/{versionId}` y la auditoría en `systemAudit/{entryId}`. Revisa que los archivos HTML tengan cargado `page-content-runtime.js` para aplicar las publicaciones de Firestore. HTML y CSS pasan filtros en el navegador y el renderizador público vuelve a limpiar el HTML antes de insertarlo; no se admiten scripts desde el editor. El modo visual del editor es una herramienta básica para contenido; el modo HTML permite ajustes precisos.

Las reglas de Firestore son la autoridad real de acceso: solo el UID inicial de desarrollo puede recibir el rango Equipo de Desarrollo, y las operaciones administrativas requieren ese UID. Las asignaciones de rango y las acciones administrativas quedan en `systemAudit`; solo Desarrollo puede consultar ese registro. `firebase.json` apunta a `firestore.rules`; publica las reglas actualizadas antes de utilizar estas funciones.

### Directorio administrativo y bajas con espera

El directorio privado `adminUserDirectory` mantiene el correo para búsqueda CE, el perfil, el rango y el N°ID secuencial. Solo Firebase Functions lo escribe; las reglas solo permiten su lectura al UID del desarrollador. El identificador público se copia a `publicProfiles/{uid}.publicId` desde el servidor y los clientes no pueden asignarlo ni cambiarlo. Tras desplegar Functions, entra en SYSTEM → Usuarios y pulsa **SINCRONIZAR REGISTRO EXISTENTE** una vez para crear los registros históricos. El inicio de sesión/registro crea un perfil base si aún no existe; así, los usuarios nuevos se sincronizan desde ese primer alta.

La eliminación de otras cuentas requiere Firebase Functions: SYSTEM solicita de nuevo la contraseña de la cuenta de desarrollo, el servidor comprueba una autenticación reciente y programa la baja cinco minutos después. Una tarea programada procesa la solicitud; durante ese plazo se puede cancelar desde SYSTEM. Las tareas programadas de Cloud Functions requieren el plan Blaze y pueden generar cargos de Cloud Scheduler/ejecución. El código del navegador por sí solo no tiene permiso para borrar otra identidad de Firebase Authentication.

Para desplegarlo, abre una terminal en la carpeta del sitio `La historia de Anérica`, confirma que Firebase Console tiene habilitado el plan necesario y ejecuta:

```powershell
firebase login
npm --prefix functions install
firebase deploy --only functions,firestore:rules,firestore:indexes
```

El proyecto predeterminado está fijado a `registro-pea` en `.firebaserc`. La tarea `processAccountDeletions` revisa solicitudes cada minuto; por ello la eliminación ocurre a los cinco minutos o en el siguiente ciclo. Si mantienes el plan gratuito Spark, la interfaz y las reglas se pueden publicar, pero la sincronización del directorio y la eliminación programada no quedarán activas hasta habilitar y desplegar Functions.

### Modos administrativos globales

El documento `siteStatus/global` refleja el modo vigente. Todas las páginas escuchan ese documento: Blindado muestra un bloqueo de interacción, Update presenta una pantalla de mantenimiento integrada y Lockdown cierra la sesión de cualquier cuenta distinta del UID de desarrollo y mantiene bloqueado el sitio. La pantalla y URL específica **Error UPD** queda pendiente para el próximo cambio. Como el portal está alojado como archivos estáticos, estos modos restringen la aplicación web; no pueden impedir que alguien inspeccione archivos públicos o bloquee las APIs fuera de las reglas de Firebase.

La descarga `.txt` de Configuración reúne los datos de perfil y cuenta que la propia persona puede consultar, preferencias, fechas disponibles de Authentication y datos aproximados del dispositivo de esa sesión. No incluye contraseñas, tokens de seguridad ni inventario de otros dispositivos: el portal no dispone de ese inventario en el cliente.

La preferencia **Epilepsia · reducir movimiento** apaga nieve, partículas, GIF y animaciones del portal. También se respeta `prefers-reduced-motion` del dispositivo.
