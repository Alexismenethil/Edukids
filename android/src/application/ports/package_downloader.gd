@abstract class_name PackageDownloader
extends RefCounted
## Puerto: descarga un paquete por partes (RF-07, RF-45). Lo recibido se guarda en un archivo
## parcial; si la conexión se corta, la siguiente vez continúa desde el último byte (encabezado
## Range) en lugar de empezar de cero.


## Descarga `url` en un archivo llamado `file_name`. `on_progress` recibe (bytes recibidos, total).
## Devuelve Result con la ruta del archivo completo, o el motivo (con lo parcial guardado si se
## cortó). Es una corrutina: se llama con `await`.
@abstract func download(url: String, file_name: String, expected_size: int, on_progress: Callable) -> Result


## Detiene la descarga en curso; lo recibido queda guardado para reanudar.
@abstract func cancel() -> void


## Bytes ya guardados de una descarga anterior que no terminó.
@abstract func partial_bytes(file_name: String) -> int


## Borra lo descargado de un archivo (parcial o completo).
@abstract func discard(file_name: String) -> void
