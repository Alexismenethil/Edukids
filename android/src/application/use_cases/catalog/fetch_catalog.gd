class_name FetchCatalog
extends RefCounted
## Caso de uso: consulta el catálogo público (RF-06) con el grado y el código de docente de la
## tablet y dice qué hay para ella: paquetes nuevos, versiones más nuevas de los instalados, los que
## ya tiene y los que piden una EduKids más nueva. Solo deja los retos del código configurado
## (ADR-012), aunque el servidor mande otros, y avisa de las descargas que quedaron a medias.

var _gateway: CatalogGateway
var _institutions: InstitutionRepository
var _store: PackageStore
var _downloader: PackageDownloader
var _app_version := ""


func _init(gateway: CatalogGateway, institutions: InstitutionRepository, store: PackageStore,
		downloader: PackageDownloader, app_version: String) -> void:
	_gateway = gateway
	_institutions = institutions
	_store = store
	_downloader = downloader
	_app_version = app_version


## Es una corrutina: se llama con `await`. Devuelve Result con un CatalogResponse.
func execute() -> Result:
	if not _gateway.is_configured():
		return Result.fail(&"catalog_not_configured",
			"Esta versión de EduKids todavía no tiene la dirección del catálogo. Mientras tanto, importa los paquetes por USB.")
	var institution := _institutions.load_institution()
	var response := CatalogResponse.new()
	response.grade = institution.grade if institution else 6
	response.teacher_code = institution.teacher_code if institution and institution.teacher_code else ""
	var fetched: Result = await _gateway.fetch(response.grade, response.teacher_code)
	if not fetched.is_ok():
		return fetched
	var installed := {}
	for package in _store.list_packages():
		installed[package.id] = package.version
	for raw: Variant in fetched.value:
		var parsed := CatalogEntry.parse(raw)
		if not parsed.is_ok():
			continue
		var entry: CatalogEntry = parsed.value
		if entry.grade != response.grade:
			continue
		if entry.kind == ContentPackage.CHALLENGE and (response.teacher_code.is_empty() or entry.teacher_code != response.teacher_code):
			continue
		response.items.append(_item(entry, str(installed.get(entry.id, ""))))
	response.items.sort_custom(func(a: CatalogItemResponse, b: CatalogItemResponse) -> bool:
		if a.kind != b.kind:
			return a.kind == ContentPackage.MODULE
		var area_a := ContentPackage.AREAS.find(a.area)
		var area_b := ContentPackage.AREAS.find(b.area)
		if area_a != area_b:
			return area_a < area_b
		return a.number < b.number if a.number != b.number else a.title < b.title)
	return Result.ok(response)


func _item(entry: CatalogEntry, installed_version: String) -> CatalogItemResponse:
	var item := CatalogItemResponse.new()
	item.id = entry.id
	item.kind = entry.kind
	item.title = entry.title
	item.area = entry.area
	item.number = entry.number
	item.stop = entry.stop
	item.version = entry.version
	item.installed_version = installed_version
	item.min_app_version = entry.min_app_version
	item.size_bytes = entry.size_bytes
	item.sha256 = entry.sha256
	item.download_url = entry.download_url
	item.file_name = entry.file_name()
	item.status = PackageRules.catalog_status(entry.version, installed_version)
	if item.status != CatalogItemResponse.INSTALLED and not entry.min_app_version.is_empty() \
			and not PackageRules.check_app_version(entry.min_app_version, _app_version).is_ok():
		item.status = CatalogItemResponse.APP_TOO_OLD
	if item.status == CatalogItemResponse.NEW or item.status == CatalogItemResponse.UPDATE:
		item.partial_bytes = mini(_downloader.partial_bytes(item.file_name), item.size_bytes)
	return item
