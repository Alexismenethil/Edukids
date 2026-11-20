class_name FakeCatalogGateway
extends CatalogGateway
## Catálogo de prueba: devuelve las entradas que se le den (o un error) y recuerda la consulta.

var entries: Array = []
var failure: Result = null
var configured := true
var last_query := {}


func fetch(grade: int, teacher_code: String) -> Result:
	last_query = {"grade": grade, "teacher_code": teacher_code}
	if failure:
		return failure
	return Result.ok(entries.duplicate(true))


func is_configured() -> bool:
	return configured


## Una entrada del catálogo con valores válidos; `changes` reemplaza campos.
static func entry(package_id: String, changes: Dictionary = {}) -> Dictionary:
	var raw := {
		"id": package_id, "kind": "challenge" if package_id.begins_with("chl-") else "module", "title": "Paquete %s" % package_id,
		"area": "math", "grade": 6, "number": 2, "chapter": "sierra", "stop": "quinua", "version": "1.0.0",
		"min_app_version": "0.1.0", "size_bytes": 2048, "sha256": "a".repeat(64),
		"download_url": "https://catalogo.test/v1/packages/%s/1.0.0/download" % package_id, "teacher_code": "",
	}
	raw.merge(changes, true)
	return raw
