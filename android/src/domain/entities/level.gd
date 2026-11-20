class_name Level
extends RefCounted
## Nivel listo para jugar: sus datos del manifiesto, el saludo del guía y los ítems validados.
##
## Banco de retos (RN-20): los ítems con el mismo `round` son variantes de un mismo reto y en cada
## intento se juega una sola; un ítem sin `round` es una ronda con una sola variante. Con `draw`,
## cada intento juega solo esa cantidad de rondas, sorteadas sin cambiar su orden.

## Ítems del banco (todas las variantes).
const MAX_ITEMS := 60
## Preguntas que puede tener un intento.
const MAX_QUESTIONS := 20

var package_id := ""
var package_title := ""
var package_version := ""
var area: StringName = ContentPackage.MATH
var entry: LevelEntry
var title := ""
var guide_intro: Array[String] = []
## Todos los ítems del banco, en el orden del archivo.
var items: Array[Item] = []
## Rondas en el orden del archivo; cada una es la lista de sus variantes (Array[Item]).
var rounds: Array = []
## Cuántas rondas juega cada intento (todas, si el archivo no dice otra cosa).
var draw_count := 0
## Carpeta del paquete, para ubicar sus imágenes; la completa el almacén de paquetes.
var location := ""


## Arma el nivel desde su archivo JSON. El archivo debe tener el mismo id que el manifiesto.
static func parse(raw: Variant, package: ContentPackage, level_entry: LevelEntry, registry: EvaluatorRegistry) -> Result:
	if typeof(raw) != TYPE_DICTIONARY:
		return Result.fail(&"level_invalid", "El nivel %s no es un objeto JSON." % level_entry.id)
	if str(raw.get("id", "")) != level_entry.id:
		return Result.fail(&"level_invalid", "El archivo %s no corresponde al nivel %s." % [level_entry.file, level_entry.id])
	var level := Level.new()
	level.package_id = package.id
	level.package_title = package.title
	level.package_version = package.version
	level.area = package.area
	level.entry = level_entry
	level.title = str(raw.get("title", "")).strip_edges()
	if level.title.is_empty():
		return Result.fail(&"level_invalid", "El nivel %s no tiene título." % level_entry.id)
	var intro: Variant = raw.get("guide_intro", [])
	if typeof(intro) == TYPE_ARRAY:
		for line: Variant in intro:
			if not str(line).strip_edges().is_empty():
				level.guide_intro.append(str(line).strip_edges())
	var raw_items: Variant = raw.get("items")
	if typeof(raw_items) != TYPE_ARRAY or raw_items.is_empty() or raw_items.size() > MAX_ITEMS:
		return Result.fail(&"level_invalid", "El nivel %s debe tener de 1 a %d ítems." % [level_entry.id, MAX_ITEMS])
	var seen := {}
	var round_of := {}
	for raw_item: Variant in raw_items:
		var parsed := registry.parse_item(raw_item)
		if not parsed.is_ok():
			return parsed
		for item_id in _ids_inside(parsed.value):
			if seen.has(item_id):
				return Result.fail(&"level_invalid", "El ítem %s está repetido." % item_id)
			seen[item_id] = true
		var item: Item = parsed.value
		level.items.append(item)
		var key := str((raw_item as Dictionary).get("round", "")).strip_edges()
		if key.is_empty():
			key = "#" + item.id
		if not round_of.has(key):
			round_of[key] = level.rounds.size()
			level.rounds.append([])
		(level.rounds[round_of[key]] as Array).append(item)
	level.draw_count = level.rounds.size()
	if raw.has("draw"):
		var draw: Variant = raw["draw"]
		if typeof(draw) not in [TYPE_INT, TYPE_FLOAT] or int(draw) != draw or int(draw) < 1 or int(draw) > level.rounds.size():
			return Result.fail(&"level_invalid", "En el nivel %s, «draw» debe ser un número de 1 a %d (sus rondas)." % [level_entry.id, level.rounds.size()])
		level.draw_count = int(draw)
	if level.max_questions() > MAX_QUESTIONS:
		return Result.fail(&"level_invalid", "Un intento del nivel %s puede tener más de %d preguntas." % [level_entry.id, MAX_QUESTIONS])
	return Result.ok(level)


func key() -> String:
	return "%s/%s" % [package_id, entry.id]


## Preguntas que juega un intento: cada pregunta de una unidad de lectura cuenta por separado.
## Si las variantes de una ronda no tienen las mismas preguntas, es un valor aproximado (el
## intento lleva la cuenta exacta de su sorteo).
func question_count() -> int:
	var counts: Array[int] = []
	for variants: Array in rounds:
		counts.append(questions_in(variants[0]))
	var total := 0
	for count in counts:
		total += count
	if draw_count >= counts.size() or counts.is_empty():
		return total
	return maxi(draw_count, roundi(float(total) * draw_count / counts.size()))


## Preguntas que caben en el banco, contando todas las variantes.
func bank_count() -> int:
	var total := 0
	for item in items:
		total += questions_in(item)
	return total


## true si alguna ronda tiene variantes o si cada intento juega solo algunas rondas.
func has_draw() -> bool:
	if draw_count < rounds.size():
		return true
	for variants: Array in rounds:
		if variants.size() > 1:
			return true
	return false


## El intento más largo posible: las rondas más largas con su variante más larga.
func max_questions() -> int:
	var longest: Array[int] = []
	for variants: Array in rounds:
		var most := 0
		for item: Item in variants:
			most = maxi(most, questions_in(item))
		longest.append(most)
	longest.sort()
	longest.reverse()
	var total := 0
	for index in mini(draw_count, longest.size()):
		total += longest[index]
	return total


static func questions_in(item: Item) -> int:
	return item.spec["items"].size() if item.type == ItemType.READING_UNIT else 1


static func _ids_inside(item: Item) -> Array[String]:
	var ids: Array[String] = [item.id]
	if item.type == ItemType.READING_UNIT:
		for question: Item in item.spec["items"]:
			ids.append(question.id)
	return ids
