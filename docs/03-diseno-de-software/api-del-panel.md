# API del panel docente v1

Rutas que usa el panel docente (`web/`). Las implementa `backend/` (Sprint 8). Las del catálogo público y las descargas están en [API del catálogo](api-del-catalogo.md).

## Reglas generales

- JSON en UTF-8. Los errores siempre tienen la forma `{ "error": { "code", "message", "details"? } }`, con `message` en español para mostrarlo tal cual. `details.fields` dice qué campo revisar, y `details.problems` qué le falta a un reto.
- La sesión viaja en la cookie `edukids_session` (`httpOnly`, `SameSite=Strict` y `Secure` en producción). El panel nunca ve el token.
- Los cambios (`POST`, `PUT` y `DELETE`) solo se aceptan desde el propio panel: si llega un encabezado `Origin` de otro sitio, la API responde `403`.
- El inicio de sesión y el registro tienen un límite de 10 intentos por minuto y dirección. Además, la cuenta se bloquea 15 minutos tras 5 contraseñas equivocadas (`429` con `Retry-After`).

| Código | Cuándo |
| --- | --- |
| `400` | Datos con forma equivocada o campos que revisar |
| `401` | Sin sesión o sesión vencida (`session_expired`) |
| `403` | Sin permiso (por ejemplo, un docente que intenta publicar un módulo oficial) |
| `404` | El reto no existe o es de otro docente |
| `409` | Correo ya registrado o versión de módulo que no es mayor |
| `422` | El reto no se puede publicar todavía (`challenge_incomplete`, `confirmation_required`) o el ZIP no pasa la revisión |
| `429` | Demasiados intentos |

## Cuenta (RF-02)

| Ruta | Para qué | Respuesta |
| --- | --- | --- |
| `POST /v1/auth/register` | Crear la cuenta: `name`, `email`, `password`, `institutionName`, `grade` | `201 { teacher }` y la cookie de sesión |
| `POST /v1/auth/login` | Iniciar sesión: `email`, `password` | `200 { teacher }` y la cookie |
| `POST /v1/auth/logout` | Cerrar sesión | `204` |
| `GET /v1/auth/me` | El docente de la sesión | `{ teacher }` o `401` |
| `PUT /v1/auth/me` | Cambiar nombre, institución y grado | `{ teacher }` |

`teacher` tiene `id`, `name`, `email`, `institutionName`, `grade`, `teacherCode` y `role` (`teacher` o `editor`). Nunca incluye la contraseña ni su hash.

## Retos (RF-39, RF-40, RF-41 y RF-43)

| Ruta | Para qué |
| --- | --- |
| `GET /v1/challenges` | Los retos del docente, los más recientes primero |
| `POST /v1/challenges` | Crear un reto: `{ content }` |
| `GET /v1/challenges/:id` | Un reto con su contenido, sus problemas y su última descarga |
| `PUT /v1/challenges/:id` | Guardar el reto completo (el panel lo hace solo, mientras se escribe) |
| `DELETE /v1/challenges/:id` | Quitar el reto del panel y retirarlo del catálogo; las tablets que ya lo tienen lo conservan |
| `POST /v1/challenges/:id/duplicate` | Copiarlo como borrador nuevo |
| `POST /v1/challenges/:id/publish` | Publicarlo: `{ "confirmNoPersonalData": true }` |

`content` es el reto con la forma del formato de paquete: `title`, `area`, `chapter`, `mechanic`, `guideIntro`, `competencies` e `items`. Los ítems son los mismos del archivo de nivel ([formato de paquete](formato-de-paquete.md)). Los campos que no están en el formato se descartan.

Un reto se guarda aunque esté incompleto: la respuesta trae `problems` (qué falta y dónde) y `ready`. Para publicar:

1. No debe tener problemas (si no, `422 challenge_incomplete` con la lista).
2. El docente confirma que no hay datos personales de estudiantes (RN-19). La API devuelve en `warnings` lo que parece un correo, un celular o un DNI.
3. La API arma el paquete `chl-<código>-<número>-<versión>.zip` con su `checksums.sha256` y lo revisa con las mismas reglas que la tablet. Después calcula el SHA-256 del ZIP y lo agrega al catálogo.

La versión sigue el formato de paquete: la primera es 1.0.0; corregir textos sube el PATCH, agregar o quitar preguntas el MINOR, y cambiar el área, el capítulo o la mecánica el MAJOR. Si no hubo cambios, devuelve la versión publicada con `unchanged: true`.

La respuesta de publicar trae `packageId`, `version`, `sizeBytes`, `sha256` y `downloadPath`. Esa misma dirección sirve para descargar el paquete para USB (RF-43).

## Módulos oficiales (RF-44, rol editor)

| Ruta | Para qué |
| --- | --- |
| `GET /v1/modules` | Los módulos oficiales con todas sus versiones |
| `POST /v1/modules` | Subir una versión nueva: el cuerpo es el ZIP (`Content-Type: application/zip`, hasta 100 MB) |

El ZIP se revisa como en la tablet: rutas y extensiones, `checksums.sha256`, manifiesto `kind: module` con grado, número y parada, y niveles que se pueden jugar. La versión debe ser mayor que la última publicada; las anteriores se conservan.
