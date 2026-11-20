class_name GuestPackageStore
extends PackageStore
## El jugador libre usa los módulos del juego, sin acceder a retos asignados a una sección.

var _source: PackageStore


func _init(source: PackageStore) -> void:
	_source = source


func list_packages() -> Array[ContentPackage]:
	var packages: Array[ContentPackage] = []
	for package in _source.list_packages():
		if _allowed(package):
			packages.append(package)
	return packages


func load_level(package_id: String, level_id: String) -> Result:
	for package in list_packages():
		if package.id == package_id:
			return _source.load_level(package_id, level_id)
	return Result.fail(&"level_unavailable", "Este contenido no está disponible para el invitado.")


func refresh() -> void:
	_source.refresh()


func _allowed(package: ContentPackage) -> bool:
	return package.kind == ContentPackage.MODULE and (package.bundled or package.replaces_bundled)
