class_name DemoPackages
extends RefCounted
## Paquetes de ejemplo para las demostraciones del modo docente: el módulo 2 de Matemática que
## abre la parada de Quinua (--demo-packages lo deja en la carpeta de importación) y los paquetes
## del catálogo de muestra (--demo-catalog). Se arman como ZIP de verdad, con su lista de SHA-256.
## Su contenido es solo de muestra.

const FILE_NAME := "mod-math-6-02-1.0.0.zip"
const PACKAGE_ID := "mod-math-6-02"


## Escribe el ZIP del módulo de Quinua en `folder` y devuelve su ruta.
static func write_sample(folder: String) -> String:
	DirAccess.make_dir_recursive_absolute(folder)
	var path := folder.path_join(FILE_NAME)
	write_zip(path, _quinua_files(_manifest()))
	return path


## Paquetes del catálogo de muestra: [{"path": ruta del ZIP, "extra": cambios a su entrada}].
## Un módulo nuevo (con una lámina grande, para ver el avance), una versión corregida del módulo 1
## que trae el juego, un reto del código de la demostración, un reto de otro docente (que no debe
## aparecer) y un módulo que pide una EduKids más nueva.
static func write_catalog(folder: String) -> Array[Dictionary]:
	DirAccess.make_dir_recursive_absolute(folder)
	var zips: Array[Dictionary] = []
	var quinua := _quinua_files(_manifest())
	quinua["images/lamina-de-la-pampa.png"] = _plate()
	zips.append(_write(folder, "mod-math-6-02-1.0.0.zip", quinua))
	zips.append(_write(folder, "mod-math-6-01-1.1.0.zip", _bundled_update("res://content/packages/mod-math-6-01", "1.1.0")))
	var mine := _manifest()
	mine.merge({"id": "chl-%s-0001" % DemoClassroom.TEACHER_CODE, "kind": "challenge", "title": "Reto de la profe: fracciones en la feria",
		"number": 1, "stop": "huamanga", "author": {"type": "teacher", "teacher_code": DemoClassroom.TEACHER_CODE}}, true)
	zips.append(_write(folder, "chl-mine.zip", _quinua_files(mine)))
	var other := mine.duplicate(true)
	other.merge({"id": "chl-ZZZ999-0001", "title": "Reto de otro docente", "author": {"type": "teacher", "teacher_code": "ZZZ999"}}, true)
	zips.append(_write(folder, "chl-other.zip", _quinua_files(other)))
	var future := _manifest()
	future.merge({"id": "mod-science-6-02", "area": "science", "title": "Módulo 2 · Los cultivos de la chacra",
		"min_app_version": "2.0.0", "competencies": ["CYT.EXPLICA"]}, true)
	zips.append(_write(folder, "mod-science-6-02-1.0.0.zip", _quinua_files(future)))
	return zips


## Guarda un ZIP con estos archivos ({ ruta: texto o bytes }) y su checksums.sha256.
static func write_zip(path: String, files: Dictionary) -> void:
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var contents := {}
	for entry: String in files:
		contents[entry] = files[entry] if files[entry] is PackedByteArray else String(files[entry]).to_utf8_buffer()
	var lines: Array[String] = []
	for entry: String in contents:
		lines.append("%s  %s" % [_sha256(contents[entry]), entry])
	contents["checksums.sha256"] = ("\n".join(lines) + "\n").to_utf8_buffer()
	var packer := ZIPPacker.new()
	packer.open(path)
	for entry: String in contents:
		packer.start_file(entry)
		packer.write_file(contents[entry])
		packer.close_file()
	packer.close()


static func _write(folder: String, file_name: String, files: Dictionary) -> Dictionary:
	var path := folder.path_join(file_name)
	write_zip(path, files)
	return {"path": path, "extra": {}}


static func _quinua_files(manifest: Dictionary) -> Dictionary:
	return {
		"manifest.json": JSON.stringify(manifest, "  "),
		"levels/l01.json": JSON.stringify(_level("L01", "Proporciones en la pampa", [_lemons(), _potatoes(), _weavers()]), "  "),
		"levels/final.json": JSON.stringify(_level("FINAL", "Desafío de Quinua", [_lemons(), _potatoes(), _weavers()]), "  "),
		"credits.txt": "Paquete de muestra de EduKids para probar la importación y la descarga.\n",
	}


## Una versión corregida de un módulo que trae el juego: los mismos archivos con otra versión.
static func _bundled_update(folder: String, version: String) -> Dictionary:
	var manifest: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(folder.path_join("manifest.json")))
	manifest["version"] = version
	var files := {"manifest.json": JSON.stringify(manifest, "  ")}
	for level: Dictionary in manifest["levels"]:
		files[level["file"]] = FileAccess.get_file_as_string(folder.path_join(level["file"]))
	files["credits.txt"] = "Versión %s de muestra: corrige textos del módulo.\n" % version
	return files


## Una lámina de colores (imagen grande) para que la descarga dure lo suficiente y se vea su avance.
static func _plate() -> PackedByteArray:
	var random := RandomNumberGenerator.new()
	random.seed = 2026
	var width := 640
	var data := PackedByteArray()
	data.resize(width * width * 3)
	for i in range(0, data.size(), 3):
		var band := (i / 3 / width) * 6 / width
		data[i] = mini(255, [232, 59, 63, 194, 242, 31][band] + random.randi_range(0, 23))
		data[i + 1] = mini(255, [131, 125, 163, 24, 140, 162][band] + random.randi_range(0, 23))
		data[i + 2] = mini(255, [58, 216, 77, 91, 40, 166][band] + random.randi_range(0, 23))
	return Image.create_from_data(width, width, false, Image.FORMAT_RGB8, data).save_png_to_buffer()


static func _manifest() -> Dictionary:
	return {
		"format_version": "1.0", "id": PACKAGE_ID, "kind": "module", "title": "Módulo 2 · Proporciones en Quinua",
		"area": "math", "grade": 6, "number": 2, "chapter": "sierra", "stop": "quinua", "version": "1.0.0",
		"min_app_version": "0.1.0", "author": {"type": "official"}, "created_at": "2026-11-12T00:00:00-05:00",
		"competencies": ["MAT.REGULARIDAD"],
		"levels": [
			{"id": "L01", "kind": "short", "mechanic": "chase", "file": "levels/l01.json", "estimated_minutes": 4,
				"lives": 3, "danger": {"start": 2, "max": 4}},
			{"id": "FINAL", "kind": "final", "mechanic": "classic", "file": "levels/final.json", "estimated_minutes": 8,
				"max_attempts": 2},
		],
	}


static func _level(level_id: String, title: String, items: Array) -> Dictionary:
	var numbered: Array = []
	for i in items.size():
		var item: Dictionary = items[i].duplicate(true)
		item["id"] = "MAT02-%s-%02d" % [level_id, i + 1]
		numbered.append(item)
	return {"id": level_id, "title": title, "guide_intro": ["En Quinua todo va en proporción: ¡a resolver!"], "items": numbered}


static func _metadata(seconds: int) -> Dictionary:
	return {"competency": "MAT.REGULARIDAD", "capacity": "Usa estrategias y procedimientos para encontrar equivalencias",
		"pisa": {"category": "change_relationships", "process": "employ"}, "difficulty": 1, "estimated_seconds": seconds}


static func _lemons() -> Dictionary:
	return {"type": "numeric", "prompt": "Para 3 jarras de limonada se usan 2 kg de limones. ¿Cuántos kilos se usan para 12 jarras?",
		"answer": 8, "tolerance": 0, "unit": "kg", "accepted_formats": ["decimal"],
		"feedback": {"correct": "¡Bien! 12 jarras son 4 veces 3 jarras: 4 × 2 = 8 kg.", "incorrect": "¿Cuántas veces cabe 3 en 12? Multiplica los kilos por ese número."},
		"metadata": _metadata(60)}


static func _potatoes() -> Dictionary:
	return {"type": "multiple_choice", "prompt": "Una receta lleva 2 papas por cada 5 personas. ¿Cuántas papas hacen falta para 20 personas?",
		"options": [{"id": "a", "text": "8", "correct": true}, {"id": "b", "text": "10", "feedback": "20 personas son 4 grupos de 5."},
			{"id": "c", "text": "4"}, {"id": "d", "text": "40"}],
		"feedback": {"correct": "¡Exacto! 4 grupos de 5 personas: 4 × 2 = 8 papas.", "incorrect": "Cuenta cuántos grupos de 5 personas hay en 20."},
		"metadata": _metadata(45)}


static func _weavers() -> Dictionary:
	return {"type": "true_false", "prompt": "Decide si cada afirmación es verdadera o falsa.",
		"statements": [{"id": "s1", "text": "Si 4 cuadernos cuestan S/ 10, entonces 8 cuadernos cuestan S/ 20.", "answer": true},
			{"id": "s2", "text": "Si 2 tejedoras hacen una manta en 6 días, 4 tejedoras la hacen en 12 días.", "answer": false,
				"feedback": "Con más tejedoras se termina antes: 4 tejedoras tardarían 3 días."}],
		"feedback": {"correct": "¡Muy bien! Distingues cuándo crecen juntas las cantidades.", "incorrect": "Piensa: ¿más tejedoras terminan antes o después?"},
		"metadata": _metadata(60)}


static func _sha256(bytes: PackedByteArray) -> String:
	var context := HashingContext.new()
	context.start(HashingContext.HASH_SHA256)
	context.update(bytes)
	return context.finish().hex_encode()
