class_name WorldChoices
extends Control
## Responder en el mundo: las opciones de una pregunta corta aparecen como objetos de la mecánica
## y se elige tocando uno. En la persecución son nudos del quipu que cuelgan sobre el camino; en la
## laguna, frutas sobre nenúfares; en el cañón, tablas que flotan sobre el río. El objeto correcto
## vuela a su destino (las manos del avatar, la boca de Coco o su lugar en el puente); el
## equivocado se deshace (era un truco de Atoq), se hunde o se parte.

signal picked(option_id: String)

const KNOT := &"knot"
const FRUIT := &"fruit"
const PLANK := &"plank"

var _tokens: Array[ChoiceToken] = []
var _locked := true


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


## Muestra las opciones (`id` y `text`) en los lugares indicados (centros, en la pantalla).
func show_options(options: Array, kind: StringName, spots: Array[Vector2], accent: Color) -> void:
	clear()
	_locked = true
	for index in options.size():
		var option: Dictionary = options[index]
		var token := ChoiceToken.new(str(option["id"]), str(option["text"]), kind,
			ActivityStyle.THREADS[(index * 2 + 1) % ActivityStyle.THREADS.size()], accent)
		token.home = spots[mini(index, spots.size() - 1)]
		token.tapped.connect(_on_tapped)
		add_child(token)
		_tokens.append(token)
		token.appear(0.08 + index * 0.11)
		Sounds.play(&"pop", 1.0 + index * 0.08, -10.0)
	# Un instante sin toques: así no se elige por accidente mientras aparecen.
	get_tree().create_timer(0.35 + options.size() * 0.11).timeout.connect(func() -> void: _locked = false)


func has_options() -> bool:
	return not _tokens.is_empty()


func _on_tapped(option_id: String) -> void:
	if _locked:
		return
	_locked = true
	for token in _tokens:
		if token.option_id == option_id:
			token.lift()
		else:
			token.dim()
	picked.emit(option_id)


## Elige una opción sin toque (modo demostración).
func pick(option_id: String) -> void:
	_locked = false
	_on_tapped(option_id)


## Lo que pasa con el objeto elegido: si es correcto vuela a `target` en `seconds`; si no, se
## deshace según su tipo. Los demás se van.
func resolve(option_id: String, correct: bool, target: Vector2, seconds: float = 0.6) -> void:
	for token in _tokens:
		if token.option_id != option_id:
			token.leave()
		elif correct:
			token.fly_to(target, seconds)
		else:
			token.fail()
	_tokens.clear()


func clear() -> void:
	for token in _tokens:
		token.leave()
	_tokens.clear()
