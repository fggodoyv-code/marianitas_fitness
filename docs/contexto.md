# Contexto del proyecto

Marianitas Fitness ayuda a una entrenadora a preparar y compartir un plan semanal para cada deportista. La marca usa una portada rosada, un panel de gestión y una vista de rutina para el celular.

## Flujo principal

1. El deportista completa **Solicita la tuya aquí** con su contacto, objetivo, experiencia, preferencias y disponibilidad.
2. La entrenadora revisa la ficha en **Mis Marianitas**. **Resumen** cuenta las fichas, las rutinas con ejercicios y el catálogo; **Ejercicios** permite clasificar movimientos y asociarles una foto, un video o un enlace.
3. En **Rutina semanal**, la entrenadora selecciona un ejercicio por nombre o zona corporal, lo asigna a uno o varios días y define series, repeticiones, peso, descanso e indicaciones. Puede cambiar el orden de cada día.
4. La **Vista del cliente** muestra la rutina guardada en el navegador. Para compartirla entre dispositivos, la entrenadora publica una copia privada en Supabase desde la ficha.
5. El panel coloca el enlace de esa ficha en el mensaje de **Gmail** o **WhatsApp**. La entrenadora puede modificar las plantillas desde **Mensajes tipo**.

## Decisiones técnicas

- **GitHub Pages** publica la interfaz estática. Los archivos `app/admin/` siguen el menú y los scripts de `app/comun/` conservan las claves y formatos del navegador entre páginas.
- **Supabase** guarda la copia publicada con un número estable y el correo autorizado. La base de datos comprueba los permisos de cada consulta. El material explicativo se guarda en un almacenamiento privado y se abre con enlaces temporales.
- Publicar una rutina comparte el nombre, el correo de acceso y los datos de entrenamiento necesarios para esa vista. Las fichas y sus respuestas se trabajan en el navegador y se respaldan en una tabla privada de Supabase que solo lee administración.
- La rutina publicada se comparte mediante un enlace, como `/marianitas_fitness/1042` en GitHub Pages. El correo recibe un código de acceso. Cambiar el número en la dirección no concede permisos sobre otra rutina.
- **Gmail** usa la autorización de Google para la cuenta remitente. **WhatsApp** abre el chat con un mensaje preparado para revisión y envío.

## Estado y pendientes

- La interfaz y las rutinas locales funcionan. La publicación privada y la vista con código se comprobaron con datos y respuestas simuladas.
- Falta ejecutar el [esquema SQL](../supabase/rutinas.sql) en el proyecto remoto, configurar el envío de códigos y verificar con cuentas de prueba que cada deportista solo vea su rutina y su material.
- Recibir solicitudes desde dispositivos de clientes requerirá guardar esas fichas en un servicio compartido. Por ahora, la solicitud de prueba y la gestión deben abrirse en el mismo navegador y origen.
- El dominio propio se puede conectar cuando esté registrado y configurado. La dirección actual del sitio pertenece a GitHub Pages.
