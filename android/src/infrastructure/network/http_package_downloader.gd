class_name HttpPackageDownloader
extends PackageDownloader
## Adaptador de salida: descarga por partes con HTTPClient (RF-07 y RF-45). Escribe en
## <carpeta>/<archivo>.part; si ya hay algo guardado, pide el resto con «Range: bytes=N-» y lo
## agrega al final. Si el servidor no acepta rangos (responde 200), empieza de nuevo. Al completar
## el tamaño publicado, lo renombra y devuelve su ruta.

const PART := ".part"

var _folder := ""
var _fetcher: HttpFetcher


func _init(folder: String) -> void:
	_folder = folder


func download(url: String, file_name: String, expected_size: int, on_progress: Callable) -> Result:
	DirAccess.make_dir_recursive_absolute(_folder)
	var part := _folder.path_join(file_name + PART)
	var final := _folder.path_join(file_name)
	if FileAccess.file_exists(final) and _size_of(final) == expected_size:
		return Result.ok(final)
	var offset := _size_of(part)
	if offset > expected_size:
		DirAccess.remove_absolute(part)
		offset = 0
	if offset == expected_size and expected_size > 0:
		return _finish(part, final)
	if on_progress.is_valid():
		on_progress.call(offset, expected_size)
	var headers := PackedStringArray()
	if offset > 0:
		headers.append("Range: bytes=%d-" % offset)
	var state := {"file": null, "written": offset}
	var start := func(status: int, response_headers: Dictionary) -> void:
		if status == 206 and offset > 0 and _range_start(response_headers) == offset:
			var file := FileAccess.open(part, FileAccess.READ_WRITE)
			if file:
				file.seek_end()
			state["file"] = file
		elif status == 200 or status == 206:
			state["file"] = FileAccess.open(part, FileAccess.WRITE)
			state["written"] = 0
	var sink := func(chunk: PackedByteArray) -> void:
		var file: FileAccess = state["file"]
		if file == null:
			return
		file.store_buffer(chunk)
		state["written"] = int(state["written"]) + chunk.size()
		if on_progress.is_valid():
			on_progress.call(state["written"], expected_size)
	_fetcher = HttpFetcher.new()
	var answer: Result = await _fetcher.fetch(url, headers, sink, start)
	var file: FileAccess = state["file"]
	if file:
		file.close()
	_fetcher = null
	var written := int(state["written"])
	if not answer.is_ok():
		if answer.error == &"download_cancelled":
			return Result.fail(&"download_cancelled", "Quedó guardado el %d %%. Toca «Reanudar» para seguir." % _percent(written, expected_size))
		if written > 0:
			return Result.fail(&"download_interrupted", _cut_message(written, expected_size))
		return answer
	var reply: Dictionary = answer.value
	var status := int(reply["status"])
	if status == 416:
		DirAccess.remove_absolute(part)
		return Result.fail(&"download_interrupted", "La descarga guardada ya no coincide con el servidor. Toca «Reanudar» para bajarla de nuevo.")
	if status != 200 and status != 206:
		return Result.fail(&"download_failed", "El servidor no entregó el paquete (código %d)." % status)
	if written > expected_size:
		DirAccess.remove_absolute(part)
		return Result.fail(&"download_size_mismatch", "Llegó un archivo más grande que el publicado. Vuelve a descargarlo.")
	if not reply["complete"] or written < expected_size:
		return Result.fail(&"download_interrupted", _cut_message(written, expected_size))
	return _finish(part, final)


func cancel() -> void:
	if _fetcher:
		_fetcher.cancelled = true


func partial_bytes(file_name: String) -> int:
	return _size_of(_folder.path_join(file_name + PART))


func discard(file_name: String) -> void:
	for path in [_folder.path_join(file_name + PART), _folder.path_join(file_name)]:
		if FileAccess.file_exists(path):
			DirAccess.remove_absolute(path)


func _finish(part: String, final: String) -> Result:
	if FileAccess.file_exists(final):
		DirAccess.remove_absolute(final)
	if DirAccess.rename_absolute(part, final) != OK:
		return Result.fail(&"download_failed", "No se pudo guardar el paquete descargado.")
	return Result.ok(final)


static func _size_of(path: String) -> int:
	if not FileAccess.file_exists(path):
		return 0
	var file := FileAccess.open(path, FileAccess.READ)
	return file.get_length() if file else 0


## Primer byte de «Content-Range: bytes 1000-1999/2000».
static func _range_start(headers: Dictionary) -> int:
	var value := str(headers.get("content-range", "")).strip_edges()
	if not value.begins_with("bytes "):
		return -1
	var span := value.substr(6).get_slice("/", 0)
	return int(span.get_slice("-", 0)) if span.get_slice("-", 0).is_valid_int() else -1


static func _percent(done: int, total: int) -> int:
	return int(100.0 * done / total) if total > 0 else 0


static func _cut_message(done: int, total: int) -> String:
	return "Quedó guardado el %d %%. Toca «Reanudar» para seguir desde ahí." % _percent(done, total)
