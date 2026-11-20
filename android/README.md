# EduKids: juego para Android (Godot)

Proyecto del videojuego en **Godot 4.7.2** con GDScript, 2D y renderizador Compatibility (OpenGL ES 3.0). Sigue **Clean Architecture** ([ADR-010](../docs/01-analisis-de-sistema/decisiones/ADR-010-clean-architecture.md)): las reglas del juego viven en el dominio y no dependen de Godot, de la base de datos ni de la red.

![Pantalla de inicio en Android](../docs/05-diseno-del-juego/img/pantalla-de-inicio.jpg)

## Requisitos

| Herramienta | Versión | Para qué |
| --- | --- | --- |
| Godot | 4.7.2 estable (sin .NET) | Editor y ejecución |
| Plantillas de exportación | 4.7.2 (Android) | Generar el APK |
| Android SDK | build-tools 34 o superior | Firmar el APK |
| JDK | 17 | Herramientas de Android |
| GdUnit4 | 6.2.3 (incluido en `addons/`) | Pruebas |

En macOS: `brew install --cask godot`. Las plantillas se instalan desde el editor en **Editor → Administrar plantillas de exportación**.

## Ejecutar

1. Abre `android/project.godot` con Godot.
2. Presiona **F5**. La pantalla de inicio se ve en 1280 × 800 y se adapta a otras proporciones.

La primera vez, el botón **Docente** abre la configuración inicial: institución, secciones y PIN docente. Después, el docente registra a sus estudiantes y cada uno entra con su personaje y su PIN.

Desde la portada, **Jugar como invitado** permite entrar sin configurar un aula ni crear un PIN. Al iniciar recibe un personaje que puede personalizar desde el mapa, y puede jugar los módulos incluidos en el juego; sus respuestas, avances y personaje se guardan en este dispositivo para continuar después. Hay un solo perfil de invitado por instalación, separado de los estudiantes y reportes del aula. Los retos asignados a una sección permanecen en el acceso de esa sección. Al desinstalar la aplicación se borra el progreso local, salvo que el dispositivo lo haya respaldado.

### Modo demostración

Para grabar videos o probar los recorridos sin tocar la pantalla. Solo funciona en compilaciones de depuración. Los datos de demostración se guardan en una base aparte (`user://edukids_demo.db`) que se borra en cada arranque, así nunca se mezclan con los datos reales.

| Opción | Qué hace |
| --- | --- |
| `--demo` | Pantalla de inicio: toca a Quwi, Jugar y avanza el diálogo |
| `--demo-data` | Usa un aula ficticia: «Escuela de demostración», secciones A y B, 11 estudiantes (PIN docente 2580; PIN de estudiantes 2468) |
| `--demo-empty` | Usa una base de demostración vacía, como una tablet recién instalada |
| `--demo-profiles` | Elige un perfil, escribe un PIN incorrecto y luego el correcto (con `--demo-data`) |
| `--demo-editor` | Un estudiante sin personaje lo crea (con `--demo-data`) |
| `--demo-teacher` | PIN docente, lista de estudiantes y formulario para agregar uno (con `--demo-data`) |
| `--demo-setup` | Configuración inicial completa (con `--demo-empty`) |
| `--demo-packages` | Modo docente: abre «Paquetes», importa un módulo de muestra copiado «por USB», lo instala y lo habilita para 6.° A con su desafío final abierto (con `--demo-data`) |
| `--demo-catalog` | Modo docente: abre el catálogo en línea de muestra (servidor local), la primera descarga se corta a propósito, se reanuda y se instala, se actualiza el módulo 1 y se habilita el módulo nuevo (con `--demo-data`) |
| `--catalog-url=…` | Usa otro catálogo, por ejemplo uno de pruebas (solo en versiones de depuración) |
| `--demo-retos` | Un reto del panel llega a la tablet: el docente lo descarga del catálogo de la API, lo habilita para 6.° A y un estudiante lo juega desde la escuelita «Retos de tu profe» (con `--demo-data` y `--catalog-url=` de la API con `pnpm --filter @edukids/backend demo:seed`) |
| `--demo-map` | Mapa de la Sierra: entra a Huamanga, abre la ficha de un nivel y lo juega (con `--demo-data`) |
| `--demo-chase` | Persecución de Atoq: saltos con vuelta, tropiezos, un nudo robado y el arco tejido |
| `--demo-caiman` | Coco, el caimán glotón: saltos por la fruta, mordiscos, un nudo perdido y el paseo en su lomo |
| `--demo-bridge` | El puente colgante: tablas que caen del cielo, viento, una caída al río con el rescate del cóndor y el arco iris |
| `--demo-classic` | Tarjetas con Quwi y Atoq que se asoma por el costado |
| `--demo-gameover` | Responde todo mal hasta perder las tres vidas |
| `--demo-final` | Desafío final: portada, respuestas guardadas y calificación con la revisión |
| `--lab` | Laboratorio de personajes: cada títere con sus gestos, caras y emotes, para tocarlo y probarlo; también abre los cortos |
| `--short=prologue` | Reproduce un corto del catálogo (`prologue`, `rope`, `selva`, `costa`); los diálogos avanzan solos |
| `--demo-chapter=selva` | Con un modo de nivel, lo abre con el mundo y el guía de ese capítulo (`selva` o `costa`) |
| `--demo-lab` | El laboratorio se recorre solo: todos los personajes con sus gestos, la carrera y un toque |

Los modos de nivel se usan con `--demo-data` y juegan el primer nivel que tenga esa mecánica; con `--demo-area=language` o `--demo-area=science` se elige el área. En la base de demostración se completan solos los niveles anteriores del módulo, para que el elegido esté abierto.

```bash
godot --path android -- --demo-data --demo-profiles
```

En un emulador o en la tablet, el lanzador de Android no pasa argumentos: en una compilación de depuración se escriben en `user://demo_args.txt` y se vuelve a abrir la app (para volver al juego normal, se borra el archivo):

```bash
adb shell "run-as pe.edu.unsch.edukids sh -c 'echo --demo-data --demo-chase > /data/user/0/pe.edu.unsch.edukids/files/demo_args.txt'"
```

Grabar un video con el Movie Maker de Godot:

```bash
godot --path android --write-movie builds/demo.avi --fixed-fps 30 --quit-after 450 -- --demo-data --demo-profiles
```

## Pruebas

Desde `android/`:

```bash
godot --headless --path . --import
```

```bash
godot --headless --path . -s -d --remote-debug tcp://127.0.0.1:0 res://addons/gdUnit4/bin/GdUnitCmdTool.gd --ignoreHeadlessMode -a res://tests -c
```

```bash
bash tests/architecture/check_dependencies.sh
```

| Carpeta | Qué prueba |
| --- | --- |
| `tests/unit/domain` | Medidor de peligro (RN-13), vidas y game over (RN-14), estrellas (RN-11), escala AD/A/B/C (RN-12), orden de los niveles (RN-18), escenas narrativas, PIN, avatar, evaluadores de cada tipo de ítem, respuestas escritas y numéricas, la sesión del nivel y el desafío final |
| `tests/unit/application` | Casos de uso con repositorios falsos: aula, mapa del capítulo, niveles cerrados, respuestas, pistas, game over, desafío final con intentos y continuar un nivel |
| `tests/unit/presentation` | Presentadores y modelos de vista: mapa, parada, nivel, vidas, game over y calificación |
| `tests/unit/scenes` (audio) | Cada sonido del banco tiene su archivo y cada capítulo, su ambiente |
| `tests/unit/scenes` | Motor de títeres (curvas, clips, reproducción, resortes y gestos) y revisión de datos: elenco, clips y caras de cada personaje, mundos de cada región y guiones de los cortos |
| `tests/integration` | JSON, paquetes incluidos y sus senderos, SQLite (aula, intentos, respuestas, game over, calificaciones y la migración 002), hash del PIN, reloj, aleatoriedad e identificadores |
| `tests/architecture` | Regla de dependencias entre capas (RNF-15, CA-20) |

El CI ([`.github/workflows/android.yml`](../.github/workflows/android.yml)) ejecuta la verificación de capas y las pruebas en cada cambio dentro de `android/`. Los reportes de GdUnit4 se guardan en `reports/` (ignorado por Git).

## Mapa y mecánicas

Después de entrar con su PIN, el estudiante llega al **mapa de la Sierra**: el Qhapaq Ñan une Huamanga, Quinua, Pampa Galeras y Vilcashuamán. Las paradas sin contenido muestran un candado. En **Huamanga** hay un sendero por área (una cuerda del quipu) con un nudo por nivel: los niveles de cada módulo se abren en orden y el desafío final se abre al completarlos (RN-18).

| Mecánica | Escena (`scenes/mechanics/`) | Mundo | Qué pasa con cada respuesta |
| --- | --- | --- | --- |
| Persecución (`chase`) | `ChaseStage` | Valle del Qhapaq Ñan, corre sin fin | El avatar acelera y salta una piedra con una vuelta; con un error tropieza y Atoq se acerca riendo. En 0, Atoq se lanza y se lleva un nudo. Al final, el avatar cruza el arco tejido |
| Puente (`bridge`) | `BridgeStage` | Cañón con río y cascada | Cada acierto hace caer un tramo de tablas desde el cielo; con un error sopla el viento y el puente se sacude. En 0, el avatar cae al río y un cóndor lo rescata. Al final cruza y sale un arco iris |
| Caimán (`caiman`) | `CaimanStage` | Laguna con muelle, totoras y nenúfares | Cada acierto lanza una fruta y Coco salta fuera del agua para atraparla; con un error se acerca, salpica y muerde el aire. En 0, salta hasta el muelle y se lleva un nudo. Al final, lleva al avatar en su lomo a la otra orilla |
| Clásica (`classic`) | `ClassicStage` | Valle de los menús | Atoq se asoma por el borde de la tarjeta según el medidor |

**Mundo a pantalla completa.** Cada mecánica arma su mundo con `ParallaxWorld` (`scenes/world/`): capas
con paralaje, cielo con sol, rayos de luz, neblina, agua con corriente, pasto que se mece, polen,
pétalos, mariposas y pájaros. La cámara tiene tres encuadres: mientras se responde, la franja de arriba
de la tarjeta (`QUESTION`); al responder, la tarjeta baja y la cámara abre a toda la pantalla para la
reacción (`ACTION`); y un primer plano para los momentos fuertes, como cuando se pierde una vida
(`CLOSE`). La tarjeta vuelve con la explicación. Los menús y el mapa usan el mismo valle
(`SierraBackdrop`).

**Personajes con vida.** Quwi, el avatar, Atoq y Coco son títeres del mismo motor (`scenes/characters/puppet/`,
guía en [`scenes/characters/README.md`](scenes/characters/README.md)): la pose se arma por capas (reposo,
carrera, clips, cara, mirada y resortes), así que respiran, parpadean, siguen el dedo con la mirada, giran la
cabeza, y el pelo, las orejas, las colas y la chalina rebotan solos. Tienen expresiones con nombre, emotes
sobre la cabeza, gestos de biblioteca y reaccionan cuando los tocan o los acarician. Un personaje nuevo se
declara con datos y se prueba en el laboratorio (`--lab`).

**Regiones.** Cada capítulo tiene su mundo que corre sin fin y su guía (`WorldSets.REGION_WORLDS`,
`Cast.GUIDES` y `RegionStyle`): el valle con Quwi en la Sierra, la selva del Apurímac con Tunki y la costa con
Humbi. La persecución y la pantalla del nivel los eligen solos según el capítulo del nivel. Los tres mundos
tienen día, atardecer y noche.

**Cortos.** Las escenas de la historia se escriben como una lista de pasos y las reproduce `ShortPlayer`
(guía en [`scenes/cine/README.md`](scenes/cine/README.md)): el prólogo se ve al crear el personaje y desde el
botón «Historia» del mapa; al superar un desafío final, Mama Sisa recibe la cuerda; y cada región tiene su
corto de llegada. El elenco (`scenes/characters/cast.gd`) suma a Mama Sisa, Kuntur (el cóndor que rescata al
avatar en el puente), Tunki y Humbi.

**Ritmo y variedad.** Para que un nivel no se alargue ni se repita, solo los momentos grandes bajan la
tarjeta y se ven a pantalla completa: la primera respuesta, una vida perdida y cada racha de tres. En el resto
la escena reacciona en su franja mientras llega la explicación. Cada mecánica alterna variantes barajadas (en
la persecución: voltereta, dos saltitos, un nudo atrapado en el aire o una carrera a toda velocidad; Atoq que
acecha o se burla en vez del tropezón), y la luz del mundo avanza del día al atardecer con el nivel. Tras un
acierto, la explicación se cierra sola en unos segundos (una barra verde muestra cuánto falta).

**Banco de retos (versión 0.3.0, RN-20).** Cada nivel de práctica tiene 5 rondas de lo fácil a lo difícil, y
cada ronda trae variantes del mismo reto: en cada intento se sortea una, con el id del intento como semilla
(`RoundDraw` y `SeededRandom` en el dominio), así al continuar el nivel se rehace el mismo sorteo. Al empezar,
el **¡Sorteo de retos!** (`DrawReveal`) voltea una carta por ronda con su sello andino (Inti, Killa, Chakana,
Tika, Chaska o Sara, dibujados por `SealIcon`); cada pregunta llega volteándose como carta, con su sello en la
esquina. La revancha prefiere variantes que no tocaron antes y una pregunta fallada vuelve como su **reto
gemelo** (otra variante de la ronda).

**Responder en el mundo.** Las preguntas de opción única con 2 a 4 opciones cortas se responden tocando
objetos de la mecánica (`WorldChoices` y `ChoiceToken` en `scenes/mechanics/`): nudos que cuelgan sobre el
camino en la persecución, frutas sobre nenúfares en la laguna de Coco y tablas que flotan sobre el cañón en el
puente. La tarjeta baja, la pregunta queda en un cartel arriba (`QuestionBanner`) y el objeto correcto vuela a
su destino (las manos del avatar, la boca de Coco o su tramo del puente); el equivocado se deshace, se hunde o
se parte. Cada mecánica dice dónde van los objetos con `choice_spots()`, adónde vuela el correcto con
`choice_target()` y usa `world_prop` para no lanzar otra fruta ni otra tabla.

**Festejo.** Al completar un nivel, la **lluvia de nudos** (`KnotRain`) da 6 segundos para atrapar nudos con
el dedo (los dorados valen 3) y los resultados muestran una **medalla chakana en 3D** (`Medal3D`: malla
extruida con código en su propio `SubViewport`), de oro, plata o bronce según las estrellas.

**Agua con profundidad.** `scenes/world/water.gdshader` refleja el paisaje de la orilla (lee la pantalla),
junta las olas hacia el horizonte, agrega destellos del sol y abre ondas donde algo cae al agua
(`ParallaxWorld.ripple()`: Coco, las frutas y el avatar que cae al río).

**Sonido.** La música es real: un tema de Firage (CC BY 4.0) por momento del juego, elegido por
`MusicDirector` (`scenes/audio/music_director.gd`) con fundidos cruzados y el volumen igualado entre
pistas: portada, mapa, paradas, cada mecánica, el desafío final y los cortos. Los efectos se piden por nombre
(`Sounds.play(&"correct")`, en `scenes/audio/sounds.gd`): la mayoría son grabaciones CC0 de Kenney (cuerdas
pizzicato para acierto, error y racha; tambores metálicos para la victoria; tabla de madera, crujido de soga,
papel, tela y fichas de barro para la acción) y algunos se sintetizan con `tools/audio/make_sfx.py`
(salpicón, mordisco, silbido y la portada). El navegador mezcla la música con un ambiente por región
(viento en la Sierra, río y pájaros en la Selva, olas en la Costa): la música baja mientras se piensa y sube
en los menús, sin cambios bruscos.

**Dirección de cine.** `MechanicStage` da a cada mecánica una pausa de impacto (`hit_stop`), un golpe de zoom
(`punch`), un destello suave (`flash`), barras de cine para los momentos grandes (`cinema`) y cambios de luz
(`light`: fría cuando el peligro alcanza al avatar, dorada en la victoria). Los efectos son formas vectoriales
(`scenes/fx/`: polvo, estrellas, brillitos, salpicaduras, anillos, golpes y papel picado).

Todas usan la misma regla del dominio: el medidor de peligro y las vidas (RN-13 y RN-14). Sin vidas, el nivel termina en game over y se puede reintentar. El desafío final no tiene medidor, vidas ni pistas: guarda cada respuesta sin decir si está bien y al entregar muestra la calificación AD, A, B o C, la cuerda recuperada y la explicación de cada pregunta.

## Dónde está cada cosa (para seguir creando)

| Quiero… | Voy a… |
| --- | --- |
| Crear o cambiar un personaje | [`scenes/characters/README.md`](scenes/characters/README.md): SVG por piezas → `tools/art/scaffold_rig.gd` → `build_cutout_rig.gd` → script que hereda de `Puppet` (o de `GuideCharacter` si es un guía) → `Cast.ROSTER` |
| Agregar un gesto | El diccionario `CLIPS` del personaje, o `PuppetMoves` si sirve para todos |
| Escribir un corto | [`scenes/cine/README.md`](scenes/cine/README.md): una clase que hereda de `ShortScript` y su entrada en `Shorts.CATALOG` |
| Pintar o cambiar un mundo | [`tools/art/worlds/README.md`](tools/art/worlds/README.md) y `WorldSets` (`scenes/world/world_sets.gd`) |
| Crear una mecánica de juego | Una clase que hereda de `MechanicStage` (`scenes/mechanics/`): arma su mundo en `_build_world()` y responde en `react()` |
| Cambiar o agregar un sonido | Un WAV mono en `assets/audio/sfx/sfx_<nombre>.wav` y su nombre en `Sounds.NAMES` (`scenes/audio/sounds.gd`); las grabaciones de Kenney se importan con `tools/audio/import_kenney_sfx.py` y los sintetizados salen de `tools/audio/make_sfx.py` |
| Cambiar la música de un momento | `TRACKS` en `scenes/audio/music_director.gd` (archivo y ganancia) y sus créditos en `assets/audio/music/CREDITOS.md` |
| Agregar variantes a un nivel | En el JSON del nivel, el mismo `round` en cada variante y, si se quiere, `draw` (ver el [formato de paquete](../docs/03-diseno-de-software/formato-de-paquete.md#banco-de-retos-rondas-y-variantes)) |
| Cambiar dónde aparecen las opciones en el mundo | `choice_kind()`, `choice_spots()` y `choice_target()` de cada mecánica (`scenes/mechanics/`) |
| Cambiar la mezcla de música y ambientes | `_mix()` en `src/main/navigator.gd` |
| Cambiar el icono | `art-src/icons/` (fuentes SVG) → `icon.svg` y `assets/art/icons/` |
| Cambiar la portada | `tools/art/worlds/cover.py` (horizonte, lomas con andenes y chacras, pueblito, pradera y primer plano) y `_build_valley()` en `scenes/ui/title/title_screen.gd` (capas, humo, animales y personajes) |
| Configurar el catálogo en línea | `edukids/catalog/base_url` en `project.godot` (contrato en [`docs/03-diseno-de-software/api-del-catalogo.md`](../docs/03-diseno-de-software/api-del-catalogo.md)) |
| Agregar animales al paisaje | `tools/art/fauna.py` → `art-src/fauna/*.svg` y su `.rig.json` → `build_cutout_rig.gd`; `GrazingAnimal` (`scenes/world/fauna/`) los hace pastar, rumiar y caminar |
| Probar personajes y cortos | `godot --path . -- --lab` |

Pendiente para los capítulos 2 y 3: sus mapas (`ChapterMapScreen` hoy dibuja solo la Sierra), sus paquetes de
contenido y enlazar los cortos `selva` y `costa` a la llegada. El puente y el caimán todavía usan sus mundos
de la Sierra en cualquier región.

## Paquetes y catálogo (Sprint 7)

Un paquete llega a la tablet como ZIP (formato v1) y se instala con el flujo verificado de la arquitectura
(`InstallPackage`): el SHA-256 del archivo si viene del catálogo, solo rutas y extensiones permitidas, espacio
suficiente, la lista `checksums.sha256` de cada archivo, el manifiesto válido y compatible con la versión de la
aplicación, y cada nivel que se pueda jugar. Recién entonces se descomprime en una carpeta temporal y se mueve a
`user://packages/<id>`; nunca queda un paquete a medias. Una versión instalada reemplaza a la que trae el juego,
y no se instala una versión más antigua que la que ya está.

En el modo docente, la pestaña **Paquetes** muestra los paquetes de la tablet por sección: el docente los habilita
para el mapa de cada sección y puede abrir antes un desafío final (RF-09). Los paquetes del juego vienen
habilitados; los instalados esperan a que el docente los habilite. **Importar paquete** lista los `.zip` copiados
por USB o por cable a `Download/EduKids` o `Documents/EduKids` de la tablet (RF-19), y en Android también abre el
selector de archivos del sistema.

**Catálogo en línea** (en la Dirección, que tiene internet) consulta la [API del catálogo](../docs/03-diseno-de-software/api-del-catalogo.md)
con el grado y el código de docente de la tablet: muestra los módulos oficiales y los retos de ese código, cuáles
son nuevos, cuáles traen una versión corregida y cuáles piden una EduKids más nueva (RF-06). Antes de descargar
compara el tamaño con el espacio libre y dice cuánto falta (RF-08). La descarga va por partes con una barra de
avance: si se corta la conexión o el docente la pausa, lo recibido queda guardado y «Reanudar» pide el resto con
`Range` (RF-07 y RF-45). Al terminar, el paquete se instala con el mismo flujo verificado, comparando el SHA-256
publicado. La dirección del catálogo se define en `project.godot` (`edukids/catalog/base_url`) cuando se decida el
servidor; mientras esté vacía, la ventana explica que se puede importar por USB.

| Pieza | Dónde |
| --- | --- |
| Reglas del paquete y versiones | `PackageRules` y `SemanticVersion` (`src/domain/`) |
| Casos de uso | `InstallPackage`, `ListPackages`, `SetPackageAccess`, `ListImportFiles` (`src/application/use_cases/packages/`) |
| Lectura del ZIP e instalación | `ZipPackageFiles` (`src/infrastructure/packages/`) |
| Catálogo y descarga | `FetchCatalog` y `DownloadPackage` (`src/application/use_cases/catalog/`), `HttpCatalogGateway` y `HttpPackageDownloader` (`src/infrastructure/network/`) |
| Servidor de muestra | `LocalCatalogServer` (`src/main/`): imita la API v1 para las pruebas y la demostración, puede ir lento, cortar una descarga o no aceptar rangos |
| Habilitación por sección | `SqlitePackageAccessRepository` (tabla `package_section`) |
| Pantallas | `PackagesView` y `CatalogDialog` (`scenes/ui/teacher/`) con `PackagesPresenter` y `CatalogPresenter` |

Una versión instalada de un paquete que trae el juego (por ejemplo, una corrección del módulo 1) lo reemplaza y
conserva su habilitación. Queda por probar en la tablet real el acceso a la carpeta de descargas (en Android 13 o
posterior se usa el selector del sistema).

## Retos del docente (Sprint 8, versión 0.2.0)

El docente crea sus retos en el panel web (`web/`) y los publica con su código. En la tablet:

- **Código de docente:** se escribe en la configuración inicial o, después, en **Catálogo en línea**, con
  «Escribir código» o «Cambiar» (`SetTeacherCode`). Con él, el catálogo muestra los retos de ese docente.
- **Descarga y habilitación:** el reto se descarga como cualquier paquete y espera a que el docente lo habilite para
  la sección (RN-15).
- **En el mapa:** si la sección tiene retos habilitados del capítulo, aparece la escuelita con la pizarra
  **Retos de tu profe**. Al tocarla se abre como una parada, con un sendero por área (`GetChapterMap` arma esa parada
  con los paquetes `challenge`).

Los retos piden la versión 0.2.0 o posterior: una tablet con la 0.1.0 los ve en el catálogo como «Necesita EduKids 0.2.0».

Para probar todo en una computadora, con la API y los datos de demostración corriendo:

```bash
godot --path android -- --demo-data --demo-retos --catalog-url=http://127.0.0.1:3000
```

## Motor de actividades

Los niveles se leen de paquetes con el [formato v1](../docs/03-diseno-de-software/formato-de-paquete.md). El juego trae en `content/packages/` los módulos 0 de calentamiento, los retos adicionales de práctica y un borrador del módulo 1 de cada área, todos con mecánica (persecución, puente o caimán) y banco de retos, y un desafío final de 7 u 8 preguntas sorteadas. Son contenidos de prueba pendientes de revisión docente; los módulos oficiales se validan en el Sprint 9. En la versión 1.1.0 de los paquetes (EduKids 0.3.0) los niveles se reorganizaron en rondas: un intento abierto de la versión anterior empieza de nuevo (RN-05).

Desde la versión 0.3.0, cada intento sortea sus retos del banco del nivel (RN-20): una variante por ronda, de 2 a 4 en la primera, así dos estudiantes casi nunca tienen las mismas preguntas. Además se mezclan los elementos de las actividades de ordenar, emparejar, clasificar y completar.

| Tipo de ítem | Evaluador (dominio) | Actividad (vista) |
| --- | --- | --- |
| `multiple_choice`, `multi_select` | `MultipleChoiceEvaluator`, `MultiSelectEvaluator` | `ChoiceActivity`: tarjetas con letra o casilla |
| `true_false` | `TrueFalseEvaluator` | `TrueFalseActivity`: Verdadero o Falso en cada afirmación |
| `ordering` | `OrderingEvaluator` | `OrderingActivity`: arrastrar, o tocar dos tarjetas para intercambiarlas |
| `matching` | `MatchingEvaluator` | `MatchingActivity`: cuerdas tejidas entre dos columnas |
| `classification` | `ClassificationEvaluator` | `ClassificationActivity`: canastas tejidas |
| `fill_blank` | `FillBlankEvaluator` | `FillBlankActivity`: espacios en el texto y banco de palabras |
| `numeric` | `NumericEvaluator` | `NumericActivity`: pizarra y teclado del juego |
| `reading_unit` | `ReadingUnitEvaluator` | `ReadingPanel` a la izquierda y cada pregunta a la derecha |

Para agregar un tipo de ítem:

1. Crea su evaluador en `src/domain/evaluators/` (hereda de `ItemEvaluator`) y regístralo en `EvaluatorRegistry.standard()`.
2. Prepara sus datos de pantalla en `StepBuilder` (`src/application/use_cases/play/`), sin incluir la respuesta correcta.
3. Crea su actividad en `scenes/activities/` (hereda de `ActivityView`) y agrégala a `ActivityFactory`.
4. Escribe sus pruebas en `tests/unit/domain/evaluators_test.gd`.

## Exportar el APK de prueba

```bash
godot --headless --path android --export-debug "Android" builds/edukids-debug.apk
```

```bash
adb install -r android/builds/edukids-debug.apk
```

- El editor crea su propio keystore de depuración la primera vez que se abre. Ningún keystore va al repositorio.
- Para una versión de publicación se usan las variables `GODOT_ANDROID_KEYSTORE_RELEASE_PATH`, `GODOT_ANDROID_KEYSTORE_RELEASE_USER` y `GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD`.
- `builds/` está ignorada por Git.

## Organización

```text
android/
├── src/
│   ├── domain/          1. Reglas: aula (Pin, PinLockout, Avatar, Student…), LevelSession, DangerMeter, StarRule,
│   │                       CnebGradeScale, TrailRule y los evaluadores de cada tipo de ítem
│   ├── application/     2. Casos de uso (aula, ajustes, historia), puertos y DTO
│   ├── infrastructure/  3. Adaptadores de salida: SQLite, memoria, hash del PIN, JSON, reloj, UUID
│   ├── presentation/    3. Presentadores, modelos de vista y paleta del avatar
│   └── main/            Raíz de composición (autoload), navegador y modo demostración
├── scenes/              4. Vistas: inicio, perfiles y PIN, editor del avatar, mapa y paradas, nivel y mecánicas,
│                           mundos con paralaje, actividades, modo docente y personajes (avatar, Quwi, Atoq y Coco)
├── assets/              Arte importado, fuentes y tema de la interfaz
├── content/story/       Escenas narrativas del juego base (JSON)
├── content/packages/    Paquetes de la parada de Huamanga que vienen con el juego
├── art-src/             Fuentes del arte (SVG maestros); Godot no las importa
├── tools/art/           Herramientas del flujo de arte (rigs por piezas y generadores de mundos)
├── tools/preview/       Galería de avatares para revisar el arte
├── tests/               Pruebas y verificación de capas
└── addons/gdUnit4/      Pruebas (versión fijada)
```

El detalle está en la [estructura del repositorio](../docs/03-diseno-de-software/estructura-del-repositorio.md).

## Flujo de arte

| Recurso | Fuente | Cómo llega al juego |
| --- | --- | --- |
| Fondos por capas | `assets/art/backgrounds/huamanga/*.svg` (plaza de la parada) | Godot importa el SVG a 1,5× |
| Mundos de las mecánicas | `tools/art/worlds/*.py` → `assets/art/worlds/<mundo>/*.svg` | Los scripts escriben capas SVG limpias (valle, cañón, laguna, selva, costa y la portada); Godot importa cada capa a su escala, con mipmaps. Ver `tools/art/worlds/README.md` |
| Animales del paisaje | `tools/art/fauna.py` → `art-src/fauna/*.svg` y `.rig.json` | `build_cutout_rig.gd` arma el atlas y el rig en `scenes/world/fauna/`; la llama se tiñe (blanca, caramelo o café) |
| Interfaz e iconos | `assets/art/ui/*.svg` | Godot importa el SVG a 2× |
| Personajes por piezas | `art-src/characters/<personaje>.svg` y `<personaje>.rig.json` | `tools/art/build_cutout_rig.gd` rasteriza cada pieza a 2×, arma un atlas y genera la escena del rig |
| Avatar del estudiante | `art-src/characters/avatar.svg` y `avatar.rig.json` | Igual que Quwi, pero las piezas de piel, cabello y ropa van en gris y el juego las tiñe con la paleta de `src/presentation/styles/avatar_palette.gd` |
| Letras del logotipo | Fredoka Bold (OFL) | `art-src/tools/make_logo_letters.py` genera una letra por SVG y su escena |
| Ícono de la app | `icon.svg` y `art-src/icons/` | PNG de 192 y 432 px para Android |

Reconstruir el rig de un personaje después de editar su SVG (`quwi`, `atoq` o `caiman`):

```bash
godot --headless --path android -s res://tools/art/build_cutout_rig.gd -- res://art-src/characters/atoq.rig.json
```

Reconstruir el avatar y revisar todas sus combinaciones en una captura:

```bash
godot --headless --path android -s res://tools/art/build_cutout_rig.gd -- res://art-src/characters/avatar.rig.json
godot --path android res://tools/preview/avatar_gallery.tscn -- /tmp/avatares.png
```

En el SVG del avatar, `#EDEDED` es el color base, `#FFFFFF` la luz, `#C9C9C9` y `#AEAEAE` las sombras y `#595959` el contorno: al teñir, el contorno queda del color de la sombra de cada pieza, como pide la guía de arte. Los ojos, la boca, los zapatos, la franja tejida, las medias y los lazos tienen color propio y no se tiñen.

Regenerar las letras del logotipo (requiere `pip install fonttools`):

```bash
python3 android/art-src/tools/make_logo_letters.py
```

Cada grupo `part_*` del SVG maestro es una pieza; el archivo `.rig.json` define la jerarquía y el pivote de cada una. La escena del rig se genera y no se edita a mano; la animación vive en el script del personaje.

## Mediciones del Sprint 2

| Medida | Resultado | Meta |
| --- | --- | --- |
| Tamaño del APK de depuración (arm64-v8a y armeabi-v7a) | 59 MB | 150 MB o menos (RNF) |
| Memoria en el emulador Android 17 (PSS) | 110 MB | 400 MB o menos (RNF) |
| CPU por cuadro de la pantalla de inicio (Mac, Movie Maker) | 1,7 ms | Cuadros de 33 ms para 30 fps |
| Atlas de Quwi | 1024 × 624 px, 17 piezas | 2048 × 2048 px o menos |

Falta medir en la tablet real del piloto: arranque, fps y memoria.

## Panel de medición

En la pantalla de inicio, tres toques seguidos sobre el texto de la versión abren un panel con el modelo, Android, la arquitectura, la GPU, la memoria, los cuadros por segundo, el tiempo de arranque y el estado de SQLite. Una captura de ese panel en la tablet real cierra la medición del Sprint 2. También se abre con `godot --path android -- --diagnostics`.

## Audio de la versión actual

El juego usa ocho temas de Firage, uno por momento (ver «Sonido» arriba y `assets/audio/music/CREDITOS.md`); «Through the Llama Passage», inspirada en los Andes, queda para los cortos de la historia. Se conserva el sonido del cuy Quwi y el mismo efecto cuando los nudos del quipu se desprenden y regresan. El botón de sonido permite activar o silenciar el audio.

## Licencias de terceros

| Recurso | Licencia |
| --- | --- |
| Música de [Firage](https://firage.bandcamp.com): «Dawn of a Brave New World», «Wanderer», «Village of the Fox Mother», «Expedition», «Be Strong, Be Brave», «By the Riverside», «The Friendly Kamu Tribe» y «Through the Llama Passage» | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); audio sin modificar. Lista con enlaces en `assets/audio/music/CREDITOS.md` y en los créditos del juego. |
| Efectos de [Kenney](https://www.kenney.nl) (*Music Jingles*, *Interface Sounds*, *Casino Audio*, *Impact Sounds* y *RPG Audio*) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Fredoka y Andika (`assets/fonts/`) | SIL Open Font License 1.1 (incluida en la carpeta) |
| GdUnit4 (`addons/gdUnit4/`) | MIT (incluida en la carpeta) |
| godot-sqlite 4.9 (`addons/godot-sqlite/`) | MIT (incluida en la carpeta) |
| Godot Engine | MIT |
