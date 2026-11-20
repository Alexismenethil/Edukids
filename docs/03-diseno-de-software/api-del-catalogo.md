# API del catálogo v1

Contrato entre la API de contenidos y la tablet. Lo implementa `backend/` (Sprint 8, [ADR-017](../01-analisis-de-sistema/decisiones/ADR-017-stack-backend-y-panel.md)) y lo usa la tablet desde el Sprint 7. `LocalCatalogServer` (`android/src/main/local_catalog_server.gd`) también lo cumple, para las pruebas del juego y la demostración. Las rutas del panel docente están en [API del panel](api-del-panel.md).

## Principios

- Es **pública y de solo lectura**: la tablet no inicia sesión ([ADR-012](../01-analisis-de-sistema/decisiones/ADR-012-catalogo-publico-sin-login.md)).
- Va siempre sobre **HTTPS** (RNF-08).
- La tablet la consulta solo en la Dirección, que tiene internet (RNF-01).
- Limita la cantidad de peticiones, porque quien conozca un código de docente puede consultar sus retos.

## Consultar el catálogo

```text
GET /v1/catalog?grade=6&teacherCode=K7M3QX
```

| Parámetro | Obligatorio | Descripción |
| --- | --- | --- |
| `grade` | Sí | Grado, de 1 a 6. |
| `teacherCode` | No | Código de docente: 6 caracteres sin 0, O, 1 ni I. Sin él, solo se devuelven módulos. |

Respuesta `200`, en JSON UTF-8:

```json
{
  "format_version": "1.0",
  "generated_at": "2026-11-14T12:00:00Z",
  "packages": [
    {
      "id": "mod-math-6-02",
      "kind": "module",
      "title": "Módulo 2 · Proporciones en Quinua",
      "area": "math",
      "grade": 6,
      "number": 2,
      "chapter": "sierra",
      "stop": "quinua",
      "version": "1.0.0",
      "min_app_version": "0.1.0",
      "size_bytes": 798284,
      "sha256": "9f2c…64 caracteres hexadecimales…",
      "download_url": "/v1/packages/mod-math-6-02/1.0.0/download",
      "published_at": "2026-11-12T00:00:00Z"
    }
  ]
}
```

| Campo | Descripción |
| --- | --- |
| `id`, `kind`, `title`, `area`, `grade`, `chapter` | Los mismos valores que el manifiesto del paquete ([formato v1](formato-de-paquete.md)). |
| `number`, `stop` | Solo en módulos. |
| `teacher_code` | Solo en retos: el código de su docente. |
| `number`, `stop` | En los retos no van: un reto aparece en la escuelita «Retos de tu profe» de su capítulo, no en una parada. |
| `version` | Versión semántica. El catálogo publica solo la **última** versión de cada paquete (RF-44). |
| `min_app_version` | Versión mínima de la aplicación. Si la tablet tiene una anterior, el paquete se muestra pero no se descarga. |
| `size_bytes` | Tamaño exacto del ZIP, hasta 100 MB. |
| `sha256` | SHA-256 del ZIP completo, en hexadecimal. La tablet lo compara al terminar la descarga. |
| `download_url` | Dirección de descarga, absoluta o relativa a la del catálogo. |
| `published_at` | Fecha de publicación en ISO 8601. |

Reglas de la respuesta:

- Trae los módulos del grado y solo los retos del `teacherCode` pedido. La tablet vuelve a filtrar por las dudas.
- Nunca incluye datos de estudiantes (RN-19).
- La tablet descarta en silencio las entradas a las que les falte algo para descargarlas con seguridad: un `sha256` válido, el tamaño, la versión o la dirección.

Errores:

| Código | Cuándo | Qué muestra la tablet |
| --- | --- | --- |
| `400` | El grado o el código de docente no son válidos | Que revise el código de docente |
| `429` | Demasiadas consultas; puede enviar `Retry-After` | Que espere un minuto |
| `5xx` | Falla del servidor | Que vuelva a intentarlo en un rato |

## Descargar un paquete

```text
GET {download_url}
Range: bytes=359227-        (solo al reanudar)
```

- **Sin `Range`:** responde `200` con el ZIP entero (`application/zip`), `Content-Length` y `Accept-Ranges: bytes`. Conviene enviar también `ETag` con el SHA-256.
- **Con `Range: bytes=N-`:** responde `206 Partial Content`, con lo que falta desde el byte N y `Content-Range: bytes N-(total-1)/total`. Si N es igual o mayor que el tamaño, responde `416` con `Content-Range: bytes */total`.
- **Si el servidor no acepta rangos** y responde `200`, la tablet descarta lo guardado y empieza de nuevo.
- **Redirecciones:** puede responder `301`, `302`, `303`, `307` o `308`, por ejemplo hacia el almacenamiento o una dirección firmada. La tablet sigue hasta 4.

## Cómo descarga la tablet

1. **Espacio (RF-08).** Antes de empezar, compara el espacio libre con 3 veces el tamaño del paquete más 10 MB: el ZIP, su contenido y un margen. Descuenta lo que ya se descargó. Si no alcanza, dice cuántos MB faltan y no descarga.
2. **Descarga por partes (RF-07, RF-45).** Escribe en `user://downloads/<id>-<versión>.zip.part`. Si ya hay un archivo parcial, pide el resto con `Range` y lo agrega al final.
3. **Corte.** Si pasan 15 segundos sin recibir nada o se cierra la conexión, guarda lo recibido y muestra el porcentaje con el botón «Reanudar». La parte guardada sirve aunque se cierre la aplicación.
4. **Verificación.** Al completar el tamaño publicado, instala con el flujo verificado (`InstallPackage`): el SHA-256 del ZIP debe coincidir con el del catálogo y cada archivo con su `checksums.sha256`.
5. **Limpieza.** Si el paquete no pasa la verificación, borra el archivo para descargarlo entero la próxima vez. Al instalarlo, borra el ZIP descargado.

## Dirección del catálogo en la tablet

- Se define en `android/project.godot`, en la clave `edukids/catalog/base_url`. Por ejemplo, `https://api.edukids.pe`; la tablet le agrega `/v1/catalog`.
- Está vacía hasta que se decida el servidor (ver los pendientes del plan de trabajo). Sin dirección, la ventana del catálogo explica que los paquetes se pueden importar por USB (RNF-18).
- En una versión de prueba se puede pasar `--catalog-url=http://…`. Con `--demo-catalog`, la aplicación levanta su servidor de muestra en `127.0.0.1`.
