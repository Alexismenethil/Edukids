class_name DownloadPackage
extends RefCounted
## Caso de uso: descarga e instala un paquete del catálogo (CU-02, RF-07 y RF-08). Antes de empezar
## compara su tamaño con el espacio libre; si no alcanza, dice cuánto falta y no descarga. Si la
## conexión se corta, lo recibido queda guardado y la próxima vez continúa desde ahí. Al terminar,
## InstallPackage comprueba el SHA-256 publicado y todo el contenido; si algo no está bien, el
## archivo se borra para descargarlo de nuevo.

var _downloader: PackageDownloader
var _files: PackageFiles
var _install: InstallPackage


func _init(downloader: PackageDownloader, files: PackageFiles, install: InstallPackage) -> void:
	_downloader = downloader
	_files = files
	_install = install


## Es una corrutina: se llama con `await`. `on_progress` recibe (bytes recibidos, total).
## Devuelve Result con un InstallResponse.
func execute(item: CatalogItemResponse, on_progress: Callable = Callable()) -> Result:
	if item.status == CatalogItemResponse.INSTALLED:
		return Result.fail(&"already_installed", "La tablet ya tiene «%s» en su versión %s." % [item.title, item.installed_version])
	if item.status == CatalogItemResponse.APP_TOO_OLD:
		return Result.fail(&"app_too_old", "«%s» necesita EduKids %s o posterior." % [item.title, item.min_app_version])
	var already := mini(_downloader.partial_bytes(item.file_name), item.size_bytes)
	var needed := PackageRules.download_space(item.size_bytes) - already
	var free := _files.free_space()
	if free < needed:
		return Result.fail(&"no_space", "No hay espacio para «%s»: faltan %s MB. Libera espacio en la tablet y vuelve a intentarlo." % [
			item.title, PackageRules.megabytes(needed - free)])
	var downloaded: Result = await _downloader.download(item.download_url, item.file_name, item.size_bytes, on_progress)
	if not downloaded.is_ok():
		return downloaded
	var installed := _install.execute(str(downloaded.value), item.sha256)
	# Instalado o no, el ZIP descargado ya no sirve: si estaba dañado, la próxima vez se baja entero.
	_downloader.discard(item.file_name)
	return installed


## Pausa la descarga en curso; lo recibido queda guardado para reanudar.
func pause() -> void:
	_downloader.cancel()
