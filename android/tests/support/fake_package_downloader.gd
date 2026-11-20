class_name FakePackageDownloader
extends PackageDownloader
## Descargador de prueba: «descarga» archivos que ya están en FakePackageFiles, puede cortarse a la
## mitad y recuerda qué pasó.

var archives := {}
var cut_next := false
var calls := 0
var cancelled := false
var _partials := {}
var _files: FakePackageFiles


func _init(files: FakePackageFiles) -> void:
	_files = files


## Deja disponible en `url` el paquete con estos archivos { ruta: texto }.
func serve(url: String, package_files: Dictionary) -> void:
	archives[url] = package_files


func download(url: String, file_name: String, expected_size: int, on_progress: Callable) -> Result:
	calls += 1
	if not archives.has(url):
		return Result.fail(&"download_failed", "El servidor no entregó el paquete (código 404).")
	if cut_next:
		cut_next = false
		_partials[file_name] = expected_size / 2
		return Result.fail(&"download_interrupted", "Se cortó la conexión con el 50 % descargado.")
	if on_progress.is_valid():
		on_progress.call(int(_partials.get(file_name, 0)), expected_size)
		on_progress.call(expected_size, expected_size)
	_partials.erase(file_name)
	var path := "user://downloads/%s" % file_name
	_files.add_archive(path, archives[url])
	return Result.ok(path)


func cancel() -> void:
	cancelled = true


func partial_bytes(file_name: String) -> int:
	return int(_partials.get(file_name, 0))


func discard(file_name: String) -> void:
	_partials.erase(file_name)
	_files.archives.erase("user://downloads/%s" % file_name)
