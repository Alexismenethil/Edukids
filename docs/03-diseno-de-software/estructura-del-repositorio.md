# Estructura del repositorio

## Vista general

```text
Edukids/
├── docs/              Documentación (Sprint 1)
├── android/           Juego en Godot 4.7 (desde el Sprint 2)
├── shared/            Reglas comunes de los retos en TypeScript (Sprint 8, ADR-018)
├── backend/           API de contenidos en Node.js y TypeScript (Sprint 8)
├── web/               Panel docente en React y TypeScript (Sprint 8)
├── .github/workflows/ CI: android.yml (juego) y web.yml (API y panel)
├── package.json       Espacio de trabajo pnpm de shared/, backend/ y web/
├── pnpm-workspace.yaml
├── eslint.config.js   Estilo y regla de dependencias de las tres carpetas de TypeScript
├── README.md
├── CONTRIBUTING.md
├── .gitignore
├── .gitattributes
└── .editorconfig
```

Cada carpeta tiene su propio README con instrucciones de instalación, pruebas y ejecución. Los números de capa corresponden a [Clean Architecture](../02-arquitectura-software/clean-architecture.md).

## Juego: `android/`

```text
android/
├── project.godot
├── export_presets.cfg            Ajustes de exportación (sin credenciales)
├── addons/                       Plugins con versión fijada: godot-sqlite y GdUnit4
├── src/
│   ├── domain/                   1. Dominio: sin nodos, sin archivos y sin red
│   │   ├── entities/             Institution, Section, Teacher, Student, StoryScene, ContentPackage, LevelEntry, Level, Item,
│   │   │                         Attempt, AttemptAnswer, Chapter (paradas del mapa) y CatalogEntry (paquete publicado)
│   │   ├── value_objects/        Pin, PinCredential, PersonName, TeacherCode, Avatar, AudioSettings, CnebGrade, TextAnswer,
│   │   │                         NumberAnswer, Evaluation, SessionStep, AnswerOutcome, LevelSummary, QuestionReview y
│   │   │                         SemanticVersion
│   │   ├── rules/                PinLockout, DangerMeter, StarRule, CnebGradeScale, LevelSession, TrailRule (RN-18) y
│   │   │                         PackageRules (contenido permitido, SHA-256, compatibilidad y habilitación por defecto)
│   │   ├── evaluators/           ItemEvaluator, EvaluatorRegistry y un evaluador por tipo de ítem P1
│   │   └── errors/
│   ├── application/              2. Aplicación
│   │   ├── use_cases/
│   │   │   ├── classroom/        ConfigureInstitution, UnlockTeacherMode, RegisterStudent, UpdateStudent, SetStudentActive,
│   │   │   │                     ResetStudentPin, LoginStudent, ListStudents, CustomizeAvatar, SuggestPin, SuggestAvatar,
│   │   │   │                     SetTeacherCode (escribir el código del panel después de configurar)
│   │   │   ├── play/             GetChapterMap (paradas y la escuelita de los retos del docente), StartLevel, SubmitAnswer, RequestHint, ContinueLevel, FinishLevel,
│   │   │   │                     RegisterBundledPackages, LevelRecords y StepBuilder (prepara cada pregunta para la vista)
│   │   │   ├── packages/         InstallPackage, ListPackages, SetPackageAccess (RF-09) y ListImportFiles (RF-19)
│   │   │   ├── catalog/          FetchCatalog (RF-06) y DownloadPackage (RF-07 y RF-08: espacio, descarga por partes
│   │   │   │                     e instalación verificada)
│   │   │   ├── rewards/          GrantRewards (los accesorios de RF-32 amplían CustomizeAvatar)
│   │   │   ├── reports/          GetSectionReport, ExportReportCsv
│   │   │   ├── settings/         GetAudioSettings, RestoreAudioSettings, ToggleSound
│   │   │   └── story/            GetStoryScene (escenas narrativas)
│   │   ├── ports/                Clases base abstractas: repositorios, gateways, Clock, IdGenerator, RandomSource
│   │   └── dto/                  Objetos de petición y respuesta
│   ├── infrastructure/           3. Adaptadores de salida
│   │   ├── sqlite/               Repositorios y migraciones
│   │   ├── packages/             FolderPackageStore (lee paquetes de carpetas) y ZipPackageFiles (lee el ZIP, calcula
│   │   │                         los SHA-256 e instala en user://packages pasando por una carpeta temporal)
│   │   ├── network/              HttpFetcher (HTTP y HTTPS sin congelar la pantalla), HttpCatalogGateway (catálogo v1)
│   │   │                         y HttpPackageDownloader (descarga por rangos que se reanuda)
│   │   ├── security/             Hash del PIN (PBKDF2-HMAC-SHA256 con sal)
│   │   ├── memory/               Repositorios en memoria si SQLite no está disponible y sesiones de nivel en curso
│   │   ├── content/              Escenas narrativas del juego base en JSON
│   │   └── system/               Reloj, identificadores, archivos y exportación CSV
│   ├── presentation/             3. Adaptadores de entrada
│   │   ├── presenters/           Un presentador por pantalla
│   │   ├── view_models/
│   │   ├── styles/               Paleta del avatar y colores e iconos de cada área
│   │   └── play_session.gd       Quién entró y qué se vio mientras el juego está abierto
│   └── main/                     Raíz de composición, navegador, modo demostración y LocalCatalogServer (servidor del
│                                 catálogo para las pruebas y la demostración)
├── scenes/                       4. Vistas (escenas de Godot)
│   ├── ui/                       title/ (portada), profiles/ (perfiles y PIN), avatar/ (editor), teacher/ (configuración,
│   │                             PIN docente, estudiantes y paquetes) y components/ (teclado del PIN, quipu, carrusel,
│   │                             fondo de la Sierra)
│   ├── map/                      Mapa del capítulo, parada con sus senderos, nudo de cada nivel y ficha antes de jugar
│   ├── level/                    Nivel, vidas, medidor de peligro, quipu de avance, retroalimentación, resultados, game over,
│   │                             portada y calificación del desafío final
│   ├── mechanics/                Persecución, puente, caimán y clásica (Atoq que se asoma), con sus efectos y su cámara
│   ├── world/                    Mundo por capas con paralaje (ParallaxWorld), sombreadores de cielo, rayos, neblina,
│   │                             agua y viento, lo que flota en el aire (polen, pétalos, mariposas, pájaros), el humo
│   │                             de las chimeneas y fauna/ (llamas y ovejas que pastan: GrazingAnimal y sus rigs)
│   ├── activities/               Un componente visual por tipo de ítem, tarjetas, canastas y el panel de lectura
│   └── characters/               Avatar, Quwi, Atoq, Coco el caimán y fauna (cóndor); el rig de cada personaje se genera
├── assets/
│   ├── art/                      Personajes, fondos, mundos de las mecánicas (worlds/), interfaz e iconos
│   ├── audio/                    music/ y sfx/
│   ├── fonts/
│   └── themes/                   Tema de la interfaz
├── content/                      Escenas narrativas del juego base y módulos 0 de práctica (packages/)
├── art-src/                      Fuentes del arte (SVG maestros, rigs): characters/, fauna/ e icons/; tiene .gdignore y no
│                                 se exporta
├── tools/art/                    Herramientas del flujo de arte: rigs por piezas, fauna.py (animales del paisaje) y
│                                 generadores de mundos y de la portada (worlds/, Python; no se exporta)
├── tools/preview/                Galería de avatares y laboratorio de poses para revisar el arte (no se exporta)
├── builds/                       APK y videos generados (ignorado por Git)
└── tests/
    ├── unit/                     Dominio, casos de uso y presentadores, sin escenas
    ├── integration/              JSON, SQLite, paquetes y adaptadores del sistema
    └── architecture/             Verificación de dependencias (check_dependencies.sh)
```

## Reglas comunes: `shared/`

```text
shared/
├── src/
│   ├── package-format.ts         Áreas, capítulos, mecánicas, rutas permitidas y checksums.sha256
│   ├── semantic-version.ts, teacher-code.ts
│   ├── items/                    Los 9 tipos de ítem: forma, lectura (parseItem), corrección (evaluate),
│   │                             respuestas escritas y numéricas, y completar con [corchetes]
│   ├── rules/                    Medidor de peligro, vidas y estrellas (RN-11, RN-13 y RN-14)
│   ├── challenge/                Reto, validación para el docente (RF-39), datos personales (RN-19),
│   │                             armado del paquete y retos de ejemplo
│   └── package/                  Manifiesto, niveles y la revisión completa de un paquete (verifyPackage)
└── tests/                        Incluye la paridad con los paquetes del juego (android/content/packages)
```

Es dominio puro: no usa Node, el navegador ni bibliotecas (lo verifica ESLint).

## Backend: `backend/`

```text
backend/
├── src/
│   ├── domain/                   1. Cuenta docente (bloqueo), sesión corta, reto (versiones) y paquete publicado (catálogo)
│   ├── application/              2. Aplicación
│   │   ├── use-cases/            auth/ (RegisterTeacher, Login, Authenticate, Logout, UpdateProfile),
│   │   │                         challenges/ (List, Get, Create, Update, Duplicate, Archive y PublishChallenge),
│   │   │                         catalog/ (ListCatalog, GetPackageDownload) y modules/ (PublishOfficialModule, ListModules)
│   │   ├── ports/                Repositorios, PackageStorage, PackageArchiver, PasswordHasher, TokenService, Clock
│   │   └── dto.ts                Lo que ven la API y el panel (nunca las entidades)
│   ├── infrastructure/           3. Prisma, carpeta de paquetes, ZIP y SHA-256, Argon2id, tokens y repositorios en memoria
│   ├── interfaces/http/          3. Fastify: rutas, esquemas Zod, errores en español, cookies y descargas por rangos
│   └── main/                     Configuración, raíz de composición y servidor
├── prisma/                       Esquema y migraciones
├── scripts/                      demo-seed.ts (datos de demostración) y set-role.ts (rol de editor)
├── tests/                        unit/, http/ e integration/ (PostgreSQL real)
├── .env.example
└── package.json
```

## Panel docente: `web/`

```text
web/
├── src/
│   ├── domain/                   Preguntas nuevas con el mínimo de partes de cada tipo
│   ├── application/              Puerto PanelApi, cambios del editor (funciones puras) y PreviewSession (RF-40)
│   ├── infrastructure/           Cliente HTTP de la API
│   ├── ui/                       Pantallas (pages/), editor de preguntas (editor/), vista previa (preview/),
│   │                             componentes y estilos con la identidad del juego
│   └── main.tsx                  Raíz de composición
├── public/                       Arte del juego para la web (personajes, valle, escenas en WebP) y fuentes WOFF2
├── tools/                        prepare_art.py y build_scenes.py (generan public/art desde android/)
├── tests/
└── package.json
```

## Convenciones de nombres

| Elemento | Convención | Ejemplo |
| --- | --- | --- |
| Archivos GDScript | `snake_case` | `submit_answer.gd` |
| Clases GDScript | `PascalCase` con `class_name` | `SubmitAnswer` |
| Escenas | `snake_case` | `level_chase.tscn` |
| Archivos TypeScript | `kebab-case` | `publish-challenge.ts` |
| Recursos de arte | `tipo_nombre_variante` | `char_quwi_idle.png`, `bg_sierra_huamanga_l1.webp` |
| Paquetes | Ver [formato de paquete](formato-de-paquete.md) | `mod-math-6-01-1.0.0.zip` |
