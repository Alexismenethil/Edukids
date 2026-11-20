# Panel docente de EduKids

Aplicación web del Sprint 8 para que el docente cree retos sobre lo que trabaja en clase, los pruebe como los verá su estudiante y los publique para la tablet (RF-39, RF-40, RF-41 y RF-43). Tiene la misma identidad del juego: el valle de Huamanga, las letras Fredoka y Andika, los colores de cada área y los personajes.

## Pantallas

| Ruta | Pantalla |
| --- | --- |
| `/ingresar`, `/crear-cuenta` | Ingreso y registro sobre el valle de la portada del juego |
| `/` | Mis retos: el código de docente en fichas grandes, los retos con su estado y cómo llegan a la tablet |
| `/retos/nuevo` | Crear un reto en cuatro pasos: área, forma de juego, capítulo y nombre (en blanco o desde un ejemplo) |
| `/retos/:id` | Editor: lista de preguntas, la pregunta elegida y su vista previa en una tablet, con guardado automático |
| `/retos/:id/probar` | El reto completo con las reglas del juego: vidas, medidor de Atoq, pistas, repaso y estrellas |
| `/cuenta` | Datos del docente y su código |
| `/modulos` | Módulos oficiales (solo el equipo de contenidos) |

Los 9 tipos de pregunta del formato v1 tienen su editor. Para completar, el docente escribe la respuesta entre corchetes («El Perú tiene [tres] regiones»). La vista previa corrige con el mismo código del juego (`shared/`).

## Estructura (Clean Architecture)

```text
web/
├── src/
│   ├── domain/          Preguntas nuevas con el mínimo de partes de cada tipo
│   ├── application/     Puertos (PanelApi), cambios del editor como funciones puras y la vista previa (PreviewSession)
│   ├── infrastructure/  Cliente HTTP de la API (cookie de sesión)
│   ├── ui/              Pantallas, componentes y estilos (React)
│   └── main.tsx         Raíz de composición
├── public/art/          Arte del juego para la web (lo genera tools/)
├── tools/               prepare_art.py y build_scenes.py
└── tests/
```

## Empezar

Con la API corriendo (ver [backend/README.md](../backend/README.md)):

```bash
pnpm dev:web
```

El panel queda en `http://localhost:5173`. Vite reenvía `/v1` a la API en `http://localhost:3000`; si la API usa otro puerto, se indica con `EDUKIDS_API=http://127.0.0.1:<puerto>`.

## Pruebas y compilación

```bash
pnpm --filter @edukids/web test
```

```bash
pnpm --filter @edukids/web build
```

El resultado queda en `web/dist`. En producción la API lo sirve con `PANEL_DIR` (mismo dominio, sin CORS).

## Arte

El arte sale del juego. Si cambian los personajes o los mundos:

```bash
pnpm --filter @edukids/web art
```

`prepare_art.py` copia los personajes (una pose por archivo), las capas de la portada, los iconos, las letras del logotipo y las fuentes en WOFF2 con solo los caracteres del español. `build_scenes.py` arma las escenas de cada mecánica y capítulo en WebP con rsvg-convert e ImageMagick.
