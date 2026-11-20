class_name GuestFileStore
extends RefCounted
## Perfil y progreso del jugador libre, separados del aula. Cada escritura reemplaza el
## archivo en la misma carpeta para conservar la versión anterior si falla el guardado.

const VERSION := 1

var _path := ""
var _data := {}


static func open_file(path: String) -> Result:
	var store := GuestFileStore.new()
	store._path = path
	if FileAccess.file_exists(path):
		var file := FileAccess.open(path, FileAccess.READ)
		if file == null:
			return Result.fail(&"guest_read_failed", "No se pudo leer el progreso del invitado.")
		var json := JSON.new()
		var parsed := json.parse(file.get_as_text())
		file.close()
		if parsed != OK or not store._valid(json.data):
			return Result.fail(&"guest_invalid_data", "No se pudo leer el progreso guardado del invitado.")
		store._data = (json.data as Dictionary).duplicate(true)
		return Result.ok(store)
	var initial := {"version": VERSION, "avatar": {}, "attempts": [], "answers": []}
	var saved := store.save(initial)
	return Result.ok(store) if saved.is_ok() else saved


func snapshot() -> Dictionary:
	return _data.duplicate(true)


func save(data: Dictionary) -> Result:
	if not _valid(data):
		return Result.fail(&"guest_invalid_data", "No se pudo guardar el progreso del invitado.")
	var temporary := _path + ".tmp"
	var file := FileAccess.open(temporary, FileAccess.WRITE)
	if file == null:
		return Result.fail(&"guest_write_failed", "No se pudo guardar el progreso del invitado.")
	file.store_string(JSON.stringify(data))
	file.flush()
	var error := file.get_error()
	file.close()
	if error != OK:
		return Result.fail(&"guest_write_failed", "No se pudo guardar el progreso del invitado.")
	if DirAccess.rename_absolute(ProjectSettings.globalize_path(temporary), ProjectSettings.globalize_path(_path)) != OK:
		return Result.fail(&"guest_write_failed", "No se pudo guardar el progreso del invitado.")
	_data = data.duplicate(true)
	return Result.ok()


func _valid(data: Variant) -> bool:
	if not data is Dictionary:
		return false
	var version: Variant = data.get("version")
	if typeof(version) not in [TYPE_INT, TYPE_FLOAT] or int(version) != VERSION or not data.get("avatar") is Dictionary:
		return false
	if not data.get("attempts") is Array or not data.get("answers") is Array:
		return false
	var avatar: Dictionary = data["avatar"]
	if not avatar.is_empty() and Avatar.from_dict(avatar) == null:
		return false
	for attempt: Variant in data["attempts"]:
		if not attempt is Dictionary or not _has_fields(attempt, ["id", "student_id", "level_key", "package_version", "kind", "status", "started_at_ms", "finished_at_ms", "correct_count", "total_count", "percent", "stars", "cneb_grade", "lives_lost", "hints_used"]):
			return false
		if not _fields_have_type(attempt, ["id", "student_id", "level_key", "package_version", "kind", "status", "cneb_grade"], [TYPE_STRING]):
			return false
		if not _fields_have_type(attempt, ["started_at_ms", "finished_at_ms", "correct_count", "total_count", "percent", "stars", "lives_lost", "hints_used"], [TYPE_INT, TYPE_FLOAT]):
			return false
	for answer: Variant in data["answers"]:
		if not answer is Dictionary or not _has_fields(answer, ["id", "attempt_id", "item_id", "value", "is_correct", "first_try", "with_hint", "time_ms", "answered_at_ms"]):
			return false
		if not _fields_have_type(answer, ["id", "attempt_id", "item_id"], [TYPE_STRING]):
			return false
		if not _fields_have_type(answer, ["is_correct", "first_try", "with_hint"], [TYPE_BOOL]):
			return false
		if not _fields_have_type(answer, ["time_ms", "answered_at_ms"], [TYPE_INT, TYPE_FLOAT]):
			return false
	return true


func _has_fields(data: Dictionary, fields: Array) -> bool:
	for field: String in fields:
		if not data.has(field):
			return false
	return true


func _fields_have_type(data: Dictionary, fields: Array, types: Array) -> bool:
	for field: String in fields:
		if typeof(data[field]) not in types:
			return false
	return true
