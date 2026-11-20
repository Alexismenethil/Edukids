# API de contenidos de EduKids

Servicio web del Sprint 8. Hace tres cosas:

- **Catálogo público v1** (RF-06 y RF-45): la tablet lo consulta sin iniciar sesión y descarga los paquetes por rangos. El contrato está en [api-del-catalogo.md](../docs/03-diseno-de-software/api-del-catalogo.md).
- **Cuentas docentes y retos** (RF-02, RF-39, RF-41 y RF-43): el panel docente (`web/`) crea, guarda y publica retos. Al publicar, la API arma el paquete del formato v1 con su `checksums.sha256`, lo revisa con las mismas reglas que la tablet y calcula su SHA-256.
- **Módulos oficiales** (RF-44): el equipo de contenidos, con rol `editor`, sube versiones nuevas como ZIP.

La nube **no guarda datos de estudiantes** (RN-08): solo cuentas docentes, sus sesiones, retos y paquetes.

## Tecnologías

Node.js (22 o posterior) con TypeScript, Fastify 5, Zod 4, Prisma 7 sobre PostgreSQL, Argon2id para las contraseñas y fflate para los ZIP. Las pruebas usan Vitest. La decisión está en [ADR-017](../docs/01-analisis-de-sistema/decisiones/ADR-017-stack-backend-y-panel.md).

## Estructura (Clean Architecture)

```text
backend/
├── src/
│   ├── domain/           Cuenta docente (bloqueo), sesión corta, reto (versiones) y paquete publicado (catálogo)
│   ├── application/      Puertos y casos de uso: cuentas, retos, catálogo y módulos
│   ├── infrastructure/   Prisma, carpeta de paquetes, ZIP y SHA-256, Argon2id, tokens y repositorios en memoria
│   ├── interfaces/http/  Fastify: rutas, esquemas Zod, errores en español, cookies y descargas por rangos
│   └── main/             Configuración, raíz de composición y servidor
├── prisma/               Esquema y migraciones
├── scripts/              Datos de demostración y rol de editor
└── tests/                unit/, http/ e integration/ (PostgreSQL)
```

Las reglas de los retos (tipos de ítem, corrección y formato del paquete) están en [`shared/`](../shared) y son las mismas que usa el panel. La regla de capas se verifica con ESLint (`pnpm lint` en la raíz).

## Empezar

Desde la raíz del repositorio:

```bash
pnpm install
```

```bash
cp backend/.env.example backend/.env
```

Completa `DATABASE_URL` en `backend/.env` y aplica las migraciones:

```bash
pnpm --filter @edukids/backend db:deploy
```

```bash
pnpm dev:api
```

La API queda en `http://localhost:3000` (`GET /v1/health` responde `{"status":"ok"}`). Para probar sin PostgreSQL, `EDUKIDS_MEMORY=1` guarda todo en memoria hasta cerrar la API.

### Datos de demostración

```bash
pnpm --filter @edukids/backend demo:seed
```

Crea una docente con el código `K7M3QX` (el mismo del aula de demostración del juego) y publica los tres retos de ejemplo. También crea una cuenta del equipo de contenidos. La contraseña de las dos está en `scripts/demo-seed.ts` y se puede cambiar con `DEMO_PASSWORD`. Es solo para pruebas.

Para dar el rol de editor a una cuenta:

```bash
pnpm --filter @edukids/backend account:role correo@ejemplo.pe editor
```

## Pruebas

```bash
pnpm --filter @edukids/backend test
```

Las de integración con PostgreSQL corren si existe `TEST_DATABASE_URL` (con las migraciones aplicadas). En CI se usa un servicio de PostgreSQL 17.

## Variables de entorno

Están descritas en [.env.example](.env.example). En producción:

- `NODE_ENV=production` activa las cookies seguras (solo HTTPS).
- `PANEL_DIR=../web/dist` hace que la API sirva también el panel compilado, en el mismo dominio (la cookie de sesión es `SameSite=Strict`).
- `STORAGE_DIR` debe estar en un disco que se conserve entre despliegues. Para varios servidores, se cambia el adaptador por uno compatible con S3 sin tocar los casos de uso.

## Seguridad (RNF-08)

- Contraseñas con Argon2id (19 MiB, 2 pasadas). El inicio de sesión no dice si el correo existe y se bloquea 15 minutos tras 5 intentos fallidos.
- Sesión con un token aleatorio en una cookie `httpOnly` y `SameSite=Strict`. En la base solo queda su SHA-256. Vence tras 2 horas sin uso y nunca dura más de 12 horas.
- Los cambios solo se aceptan desde el propio panel (se revisa el encabezado `Origin`).
- Límite de consultas por dirección en el catálogo, las descargas y el inicio de sesión.
- Cada docente solo ve y cambia sus retos. Los módulos oficiales los publica solo el rol `editor`.
