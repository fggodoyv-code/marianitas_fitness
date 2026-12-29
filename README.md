# Marianitas Fitness

Sitio de entrenamiento personalizado para recibir solicitudes, gestionar fichas de deportistas, mantener un catálogo de ejercicios y armar rutinas semanales.

## Abrir el proyecto

El sitio usa HTML, CSS y JavaScript. Si tienes Python 3, ejecuta desde la raíz:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Abre [el inicio local](http://127.0.0.1:8000/) o [el panel de administración](http://127.0.0.1:8000/administracion.html). Usa el mismo origen para abrir el formulario, el panel y la vista del deportista, porque los datos de prueba se guardan en el navegador.

Para probar la lista de chats cerrados y abrir conversaciones ficticias sin iniciar sesión, abre [el ejemplo local](http://127.0.0.1:8000/mis-rutinas.html?demo-chat=1).

## Dónde editar

| Sección | Archivos |
| --- | --- |
| Portada | [index.html](index.html) |
| Acceso de clientes y administradores | [acceso.html](acceso.html) y [formulario de acceso](app/acceso.js) |
| Ingreso con Google y perfil | [Botón de Google](app/integraciones/google.js) y [estado de la cuenta](app/comun/cuenta-cliente.js) |
| Privacidad | [privacidad.html](privacidad.html) |
| Mis rutinas | [mis-rutinas.html](mis-rutinas.html) y [listado del deportista](app/cliente/mis-rutinas.js) |
| Solicitud de rutina | [solicitud.html](solicitud.html) y [su formulario](app/solicitudes/formulario.js) |
| Menú y Resumen | [administracion.html](administracion.html), [menú](app/admin/menu.js) y [contadores](app/admin/resumen.js) |
| Mis Marianitas | [Fichas, planificación, publicación y mensajes](app/admin/clientes/) |
| Progreso | [Cálculos](app/admin/analisis-progreso.js) y [pantalla](app/admin/progreso.js) |
| Ejercicios | [Catálogo, filtros y vista de archivos](app/admin/ejercicios/) |
| Vista del deportista | [rutina-cliente.html](rutina-cliente.html) y [su aplicación](app/cliente/vista-rutina.js) |
| Código compartido | [Fichas locales, archivos e interpretación de enlaces](app/comun/) |
| Servicios externos | [Integraciones de Gmail y Supabase](app/integraciones/) |
| Estilos e imágenes | [assets/](assets/) |

Los HTML principales están en la raíz para conservar las direcciones que usa GitHub Pages. [404.html](404.html) resuelve los enlaces numerados de rutinas para los navegadores. [archivo/](archivo/) conserva el primer prototipo de rutinas para referencia.

## Datos y publicación

- Las fichas, los borradores de rutinas, los mensajes tipo y el catálogo se guardan en el navegador y se respaldan en Supabase al iniciar sesión y después de cada cambio. Al entrar desde otro equipo, se recuperan solos. El estado aparece bajo el menú de administración. Usa datos ficticios durante el desarrollo.
- Para habilitar el cierre de entrenamientos de **Comenzar rutina** (esfuerzo, duración y nota), ejecuta [supabase/sesiones.sql](supabase/sesiones.sql) después de `supabase/rutinas.sql`.
- Para habilitar el pulso opcional desde archivos de Garmin, ejecuta [supabase/pulso.sql](supabase/pulso.sql) después de `supabase/sesiones.sql`.
- Para habilitar ese respaldo, ejecuta [supabase/respaldo.sql](supabase/respaldo.sql) en **SQL Editor** después de `supabase/rutinas.sql`.
- La versión pública se sirve desde `main` en GitHub Pages. [Abrir el sitio publicado](https://fggodoyv-code.github.io/marianitas_fitness/)
- Para entrar como administrador y probar la publicación privada, crea primero el usuario administrador en Supabase Auth y ejecuta [supabase/rutinas.sql](supabase/rutinas.sql) en **SQL Editor**. Mantén activa la confirmación de correo y configura las plantillas **Confirm sign up** y **Magic link or OTP** con `{{ .Token }}` antes de probar el acceso del deportista.
- Para habilitar **Continuar con Google**, activa el proveedor Google en Supabase con el ID de cliente de [google.js](app/integraciones/google.js). El origen `https://fggodoyv-code.github.io` debe figurar en **Orígenes autorizados de JavaScript** de ese cliente en Google Cloud. El botón aparece solo cuando el proveedor está activo.
- Quien entra con Google por primera vez completa su perfil en `solicitud.html`, que envía la solicitud a la entrenadora. Puede dejarlo para después; **Mis rutinas** se lo recuerda.
- La recuperación de contraseña envía un código con la plantilla **Magic link or OTP**.
- Para usar **Enviar Gmail**, abre el panel público desde el origen autorizado en Google y autoriza la cuenta remitente en el diálogo de Google.
- Para habilitar el chat, ejecuta [supabase/chat.sql](supabase/chat.sql) en **SQL Editor** después de `supabase/rutinas.sql`. La cliente entra desde **Chat con Marianita**, junto a **Mis rutinas** y **Mi progreso**. Marianita abre la conversación con el ícono 💬 en **Acciones**, dentro de **Mis Marianitas**. El ícono se destaca cuando hay una respuesta pendiente. El correo de la ficha debe coincidir con el de la cuenta confirmada.
- Si ya habilitaste el chat, vuelve a ejecutar `supabase/chat.sql` para actualizarlo. El chat se archiva al pasar 24 horas desde el último mensaje si lo envió Marianita. Si la cliente escribió al final, el chat queda activo hasta recibir respuesta. La cliente puede consultar su historial en **Chat con Marianita → Chats cerrados** y administración en **Mis Marianitas → Chat → Historial archivado**.
- La cliente también puede elegir **Cerrar chat** desde una conversación activa. El historial se conserva, deja de figurar como pendiente para administración y se puede abrir en modo lectura desde la lista de **Chats cerrados**, que muestra la fecha de cierre.

Consulta el [contexto del proyecto](docs/contexto.md) para entender el flujo y el estado de la integración.
