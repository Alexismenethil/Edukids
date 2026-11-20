class_name QuestionBanner
extends PanelContainer
## La pregunta cuando se responde en el mundo: un cartel arriba, sobre el paisaje, con el sello del
## reto, el enunciado, qué tocar y la pista. Las opciones están en el mundo (WorldChoices). Baja con
## un rebote y sube al terminar.

signal hint_requested

var hint_button: Button
var _seal: SealIcon
var _round: Label
var _prompt: Label
var _tip: Label


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	visible = false


func _ready() -> void:
	var row := Ui.hbox(18)
	add_child(row)
	_seal = SealIcon.new(&"inti", 72.0)
	_seal.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(_seal)
	var column := Ui.vbox(2)
	column.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	column.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_child(column)
	_round = ActivityStyle.label("", 19, ActivityStyle.MUTED, false)
	column.add_child(_round)
	_prompt = ActivityStyle.label("", 27, ActivityStyle.INK, true, 420)
	_prompt.add_theme_font_override("font", ThemeDB.get_project_theme().get_font("font", &"Button"))
	column.add_child(_prompt)
	_tip = ActivityStyle.label("", 19, ActivityStyle.PRIMARY, true, 420)
	column.add_child(_tip)
	hint_button = Ui.compact(Ui.button("", "hint", &"SoftButton"), 22)
	hint_button.custom_minimum_size = Vector2(132, 58)
	hint_button.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hint_button.pressed.connect(func() -> void: hint_requested.emit())
	row.add_child(hint_button)


func fill(step: StepViewModel, accent: Color) -> void:
	var style := ActivityStyle.box(ActivityStyle.CREAM, accent, 8, 28, 4)
	style.content_margin_left = 18
	style.content_margin_right = 18
	style.content_margin_top = 12
	style.content_margin_bottom = 14
	style.shadow_color = Color(0.12, 0.08, 0.05, 0.28)
	style.shadow_size = 16
	style.shadow_offset = Vector2(0, 6)
	add_theme_stylebox_override("panel", style)
	_seal.visible = step.seal != &""
	_seal.seal = step.seal
	_round.text = step.round_label if not step.round_label.is_empty() else step.counter
	if step.twin:
		_round.text = "%s · %s" % [step.twin_label, _round.text]
	_prompt.text = step.prompt
	_tip.text = step.world_tip
	hint_button.text = step.hint_label
	hint_button.visible = step.hint_available
	hint_button.disabled = false
	hint_button.modulate = Color.WHITE


## Baja desde arriba hasta `top`, centrado en un ancho de `width`.
func drop_in(view: Vector2, top: float, width: float) -> void:
	custom_minimum_size.x = width
	reset_size()
	visible = true
	var target := Vector2((view.x - size.x) * 0.5, top)
	position = Vector2(target.x, -size.y - 20.0)
	modulate.a = 1.0
	var tween := create_tween()
	tween.tween_property(self, "position:y", target.y, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	ActivityStyle.pop(_seal, 0.2)


func lift_out() -> void:
	if not visible:
		return
	var tween := create_tween()
	tween.tween_property(self, "position:y", -size.y - 30.0, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	tween.tween_callback(hide)
