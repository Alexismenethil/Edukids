# ADR-017: Tecnologías del backend y del panel

**Estado:** Aceptada (Sprint 8, 17/11/2026). Era una propuesta desde la v3.0.

## Contexto

El backend sirve el catálogo público, gestiona las cuentas docentes y genera los paquetes; el panel permite crear y publicar retos. Ambos deben seguir Clean Architecture ([ADR-010](ADR-010-clean-architecture.md)) y tener un costo de operación bajo.

## Decisión

| Parte | Tecnología |
| --- | --- |
| Backend | Node.js (22 o posterior) con TypeScript y Fastify 5 |
| Validación de entradas | Zod 4, en la capa de interfaces |
| Persistencia | PostgreSQL con Prisma 7 y el adaptador `@prisma/adapter-pg` |
| Archivos de paquetes | Carpeta del servidor con descargas por rangos, detrás del puerto `PackageStorage`. Un adaptador compatible con S3 queda para cuando haya varios servidores |
| Autenticación del panel | Contraseñas con Argon2id (`@node-rs/argon2`). Sesión con un token aleatorio en una cookie `httpOnly` y `SameSite=Strict`, de la que solo se guarda el SHA-256: 2 horas sin uso y 12 horas como máximo |
| Empaquetado | ZIP con fflate y SHA-256 con `node:crypto`, generados por el caso de uso `PublishChallenge` |
| Panel docente | React 19 con TypeScript, Vite 7 y React Router 7 |
| Reglas comunes de los retos | Paquete `shared/` en TypeScript, usado por la API y el panel ([ADR-018](ADR-018-reglas-comunes-de-los-retos.md)) |
| Pruebas | Vitest; las de PostgreSQL usan una base real (servicio en CI) |
| Repositorio | Espacio de trabajo pnpm con `shared/`, `backend/` y `web/` |

**Razones:** el autor ya trabaja con TypeScript, Prisma y Zod. Con Clean Architecture, Fastify, Prisma y el almacenamiento son adaptadores que se reemplazan sin tocar el dominio.

## Pendientes

- [POR CONFIRMAR: proveedor de hosting con plan gratuito o de bajo costo]
- [POR CONFIRMAR: dominio y certificado HTTPS]
- [POR CONFIRMAR: responsable de operar el servicio después del proyecto]
- La conversión de PDF a imágenes con pdf.js (RF-42, P2) y las imágenes en los ítems se agregan en la sesión siguiente.

## Consecuencias

- El formato de paquete es el contrato entre el backend y el juego, y se versiona.
- La API sirve también el panel compilado (`PANEL_DIR`), así panel y API comparten el dominio y la cookie de sesión no necesita CORS.
- Las pruebas de la parte TypeScript corren en un flujo de CI aparte (`.github/workflows/web.yml`).
