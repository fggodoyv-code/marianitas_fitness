# Marianitas Fitness

Sitio de una entrenadora personal: recibe solicitudes, gestiona fichas, arma rutinas semanales y las publica a cada deportista. Responde y escribe textos, código y commits en español.

## Stack

- HTML, CSS y JavaScript puro, sin build, npm, framework ni pruebas automatizadas.
- Los scripts son clásicos (`<script defer>`), no módulos: comparten el ámbito global y **el orden de carga en cada HTML importa**. Un `const` o `function` repetido entre archivos de una misma página la rompe.
- Un push a `main` publica en GitHub Pages: https://fggodoyv-code.github.io/marianitas_fitness/

## Comandos

```bash
python -m http.server 8000 --bind 127.0.0.1   # abrir http://127.0.0.1:8000/
git ls-files '*.js' | xargs -n1 node --check  # revisar sintaxis
```

El chat de ejemplo, sin sesión: `/mis-rutinas.html?demo-chat=1` (solo en local).

## Mapa

- `index.html`, `solicitud.html`, `acceso.html`: portada, formulario público e ingreso.
- `mis-rutinas.html`, `rutina-cliente.html` → `app/cliente/`: vistas del deportista.
- `administracion.html` → `app/admin/`: panel de la entrenadora.
- `app/comun/`: código compartido entre páginas. `app/integraciones/`: Supabase y Gmail.
- `404.html` convierte `/marianitas_fitness/1042` en `rutina-cliente.html?numero=1042`. No lo quites.
- `archivo/`: prototipo antiguo, sin uso.

## Dónde viven los datos

| Dato | Lugar |
| --- | --- |
| Fichas, rutinas en edición y plantillas de mensajes | `localStorage` del navegador de la entrenadora |
| Catálogo de ejercicios | `localStorage`; fotos y videos en IndexedDB |
| Respaldo de los dos anteriores | Supabase `respaldo_panel` y carpeta `catalogo/` del bucket `rutinas-marianitas`; lo sincroniza `app/admin/respaldo.js` |
| Solicitudes | Supabase `solicitudes_rutina`; el panel las copia a las fichas locales |
| Rutinas publicadas | Supabase `rutinas_publicadas` + bucket privado `rutinas-marianitas` |
| Series registradas | Supabase `registros_entrenamiento` |
| Chat | Supabase `mensajes_entrenadora` y `cierres_chat_marianita` |
| Foto de perfil | Bucket privado `perfiles-marianitas` |

No cambies las claves `marianitas_fitness.*` ni sus formatos sin migrar los datos existentes. Después de guardar fichas, ejercicios o mensajes en `localStorage`, llama a `avisarDatosGuardados()` para que se respalden.

## Supabase

- Proyecto `yhzkltwulvzrqkmpoqwz`, organización **Marianitas-Fitness**. Comprueba esta referencia antes de cualquier operación remota.
- Dos cuentas distintas: el conector usa la cuenta del panel de Supabase dueña de la organización; `marianitasfitness@gmail.com` es la usuaria administradora **de la app** (Supabase Auth) y la remitente de Gmail.
- Orden de los scripts en `supabase/`: `rutinas.sql` → `seguimiento.sql` → `chat.sql`; `solicitudes.sql` y `respaldo.sql` después de `rutinas.sql`; `perfiles.sql` es independiente. Todos se pueden volver a ejecutar.
- El usuario administrador debe existir en Auth antes de ejecutar `rutinas.sql`.
- Los permisos se aplican con RLS y `es_admin_marianitas()`. Ocultar algo en la interfaz no protege datos.
- Toda tabla nueva lleva RLS, `revoke all` y permisos mínimos. Las funciones `security definer` llevan `set search_path = ''`, comprueban al usuario y revocan `public, anon`.
- Cada cambio de esquema se guarda también en `supabase/*.sql`. Consulta antes de ejecutar escrituras, borrados o migraciones en el proyecto remoto.
- Borrar una fila de `rutinas_publicadas` borra en cascada sus `registros_entrenamiento`.
- En el navegador solo va la clave `sb_publishable_…`. Nunca subas `sb_secret_…`, `service_role` ni contraseñas: el repositorio es público.

## Convenciones

- Nombres en español, `const`/`let`, comillas dobles y sangría de 2 espacios.
- Muestra datos con `textContent` y `createElement`, nunca con `innerHTML`.
- Valida enlaces externos con `enlaceMaterial()`.
- Las fechas de rutina y seguimiento usan `America/Santiago` (`fechaActualEnChile()`).
- Al modificar un JS o CSS, actualiza su `?v=` en todos los HTML que lo cargan.
- Usa datos ficticios al probar. Las fichas incluyen información de salud.
