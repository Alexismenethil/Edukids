# ADR-018: Reglas comunes de los retos en `shared/`

**Estado:** Aceptada (Sprint 8, 17/11/2026).

## Contexto

El panel docente debe corregir la vista previa con las mismas reglas que el juego (RF-40). La API debe rechazar un reto incompleto (RF-39) y armar un paquete que la tablet acepte. Si el panel, la API y el juego validan y corrigen cada uno a su manera, un reto podría verse bien en el panel y fallar en la tablet.

El juego está en GDScript y no puede compartir código con el panel ni con la API.

## Decisión

- Crear el paquete `shared/` (`@edukids/shared`) en TypeScript, usado por la API y el panel. Contiene:
  - el formato de paquete v1: rutas, extensiones, `checksums.sha256`, manifiesto y niveles;
  - los 9 tipos de ítem con su lectura y su corrección;
  - las respuestas escritas y numéricas, el medidor de peligro y las estrellas;
  - el modelo del reto, su validación con mensajes para el docente (RF-39), el aviso de datos personales (RN-19), el armado del paquete y los retos de ejemplo.
- Es dominio puro: no usa Node, el navegador ni bibliotecas. ESLint lo verifica.
- El juego es la referencia. `shared/` traduce `android/src/domain` y sus pruebas leen los paquetes del juego (`android/content/packages`): cada nivel debe leerse y su respuesta correcta debe corregirse bien con las reglas de TypeScript.
- Antes de guardar un paquete, la API lo revisa con `verifyPackage`, la misma revisión que hace la tablet al instalar.

## Alternativas consideradas

- **Validar solo en la API:** el panel no podría mostrar la vista previa ni los avisos sin consultar al servidor en cada tecla.
- **Generar el código desde GDScript:** demasiado trabajo para un proyecto de un solo autor.
- **Repetir las reglas en el panel y la API:** dos copias que se separan con el tiempo.

## Consecuencias

- Si cambia una regla de corrección o del formato en el juego, se cambia también en `shared/`. La prueba de paridad avisa cuando un nivel del juego deja de corregirse igual.
- El panel y la API se publican desde el mismo repositorio (espacio de trabajo pnpm).
