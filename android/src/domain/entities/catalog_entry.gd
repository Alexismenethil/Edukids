class_name CatalogEntry
extends RefCounted
## Un paquete publicado en el catálogo de EduKids (API v1): módulo oficial o reto de un docente,
## con su versión, tamaño, SHA-256 y dónde descargarlo (RF-06).

var id := ""
var kind: StringName = ContentPackage.MODULE
var title := ""
var area: StringName = ContentPackage.MATH
var grade := 6
var number := 0
var chapter: StringName = &"sierra"
var stop := ""
var version := ""
var min_app_version := ""
var size_bytes := 0
var sha256 := ""
var download_url := ""
var teacher_code := ""


## Lee una entrada del catálogo. Falla si le falta algo para descargarla con seguridad.
static func parse(raw: Variant) -> Result:
	if typeof(raw) != TYPE_DICTIONARY:
		return Result.fail(&"catalog_invalid", "Una entrada del catálogo no es un objeto JSON.")
	var entry := CatalogEntry.new()
	entry.id = str(raw.get("id", "")).strip_edges()
	entry.kind = StringName(str(raw.get("kind", "")))
	entry.title = str(raw.get("title", "")).strip_edges()
	entry.area = StringName(str(raw.get("area", "")))
	entry.grade = int(raw.get("grade", 0))
	entry.number = int(raw.get("number", 0))
	entry.chapter = StringName(str(raw.get("chapter", "sierra")))
	entry.stop = str(raw.get("stop", "")).strip_edges()
	entry.version = str(raw.get("version", "")).strip_edges()
	entry.min_app_version = str(raw.get("min_app_version", "")).strip_edges()
	entry.size_bytes = int(raw.get("size_bytes", 0))
	entry.sha256 = str(raw.get("sha256", "")).strip_edges().to_lower()
	entry.download_url = str(raw.get("download_url", "")).strip_edges()
	entry.teacher_code = str(raw.get("teacher_code", "")).strip_edges().to_upper()
	if entry.id.is_empty() or entry.title.is_empty() or entry.download_url.is_empty():
		return Result.fail(&"catalog_invalid", "A una entrada del catálogo le falta «id», «title» o «download_url».")
	if not ContentPackage.KINDS.has(entry.kind) or not ContentPackage.AREAS.has(entry.area):
		return Result.fail(&"catalog_invalid", "%s: tipo o área desconocidos." % entry.id)
	if entry.size_bytes <= 0 or entry.size_bytes > PackageRules.MAX_BYTES:
		return Result.fail(&"catalog_invalid", "%s: el tamaño publicado no es válido." % entry.id)
	if entry.sha256.length() != 64 or not entry.sha256.is_valid_hex_number():
		return Result.fail(&"catalog_invalid", "%s: el catálogo no trae un SHA-256 válido." % entry.id)
	var version := SemanticVersion.parse(entry.version)
	if not version.is_ok():
		return Result.fail(&"catalog_invalid", "%s: %s" % [entry.id, version.message])
	return Result.ok(entry)


## Nombre del archivo descargado: id y versión, como en el formato de paquete.
func file_name() -> String:
	return "%s-%s.zip" % [id, version]
