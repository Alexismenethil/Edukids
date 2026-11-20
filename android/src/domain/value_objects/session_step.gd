class_name SessionStep
extends RefCounted
## Una pregunta en la fila del nivel. Si pertenece a una unidad de lectura, `unit` es esa unidad
## (su estímulo queda a la vista). `retry` indica que vuelve al final porque se falló (RF-29); en
## ese caso `item` puede ser su reto gemelo (otra variante de la misma ronda, RN-20) y `origin_id`
## sigue siendo la pregunta del primer intento, que es la que marca el quipu.

var item: Item
var unit: Item
var retry := false
## Pregunta del primer intento (la que cuenta en el avance y en la revisión).
var origin_id := ""
## Ronda del nivel de la que salió (posición en el archivo, desde 0).
var round_index := 0
## Variante que tocó en la ronda y cuántas tiene la ronda.
var variant := 0
var variants := 1


func _init(question: Item = null, reading_unit: Item = null, is_retry: bool = false, origin: String = "",
		from_round: int = 0, drawn_variant: int = 0, variant_count: int = 1) -> void:
	item = question
	unit = reading_unit
	retry = is_retry
	origin_id = origin if not origin.is_empty() else (question.id if question else "")
	round_index = from_round
	variant = drawn_variant
	variants = variant_count


## true si es un repaso con otra variante (no la misma pregunta).
func is_twin() -> bool:
	return retry and item != null and item.id != origin_id
