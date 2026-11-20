class_name HttpCatalogGateway
extends CatalogGateway
## Adaptador de salida: consulta el catálogo público de la API v1 (GET /v1/catalog?grade=…&
## teacherCode=…, JSON sobre HTTPS) y resuelve las direcciones de descarga relativas.

const MAX_BYTES := 2 * 1024 * 1024

var _base := ""


func _init(base_url: String) -> void:
	_base = base_url.strip_edges().trim_suffix("/")


func is_configured() -> bool:
	return not _base.is_empty()


func fetch(grade: int, teacher_code: String) -> Result:
	var url := "%s/v1/catalog?grade=%d" % [_base, grade]
	if not teacher_code.is_empty():
		url += "&teacherCode=%s" % teacher_code.uri_encode()
	var parts: Array[PackedByteArray] = []
	var collect := func(chunk: PackedByteArray) -> void:
		parts.append(chunk)
	var answer: Result = await HttpFetcher.new().fetch(url, PackedStringArray(["Accept: application/json"]), collect)
	if not answer.is_ok():
		return answer
	var reply: Dictionary = answer.value
	var status := int(reply["status"])
	if status == 400:
		return Result.fail(&"catalog_rejected", "El catálogo no aceptó la consulta. Revisa el código de docente de la tablet.")
	if status == 429:
		return Result.fail(&"catalog_busy", "El catálogo recibió muchas consultas seguidas. Espera un minuto y vuelve a intentarlo.")
	if status != 200 or not reply["complete"]:
		return Result.fail(&"catalog_unavailable", "El catálogo no respondió bien (código %d). Vuelve a intentarlo en un rato." % status)
	var body := PackedByteArray()
	for chunk in parts:
		body.append_array(chunk)
		if body.size() > MAX_BYTES:
			return Result.fail(&"catalog_invalid", "La respuesta del catálogo es demasiado grande.")
	var json := JSON.new()
	if json.parse(body.get_string_from_utf8()) != OK or typeof(json.data) != TYPE_DICTIONARY:
		return Result.fail(&"catalog_invalid", "La respuesta del catálogo no es un JSON válido.")
	var packages: Variant = (json.data as Dictionary).get("packages")
	if typeof(packages) != TYPE_ARRAY:
		return Result.fail(&"catalog_invalid", "La respuesta del catálogo no trae la lista «packages».")
	var entries: Array = []
	for raw: Variant in packages:
		if typeof(raw) == TYPE_DICTIONARY:
			var entry: Dictionary = (raw as Dictionary).duplicate()
			entry["download_url"] = HttpFetcher.resolve(url, str(entry.get("download_url", "")))
			entries.append(entry)
	return Result.ok(entries)
