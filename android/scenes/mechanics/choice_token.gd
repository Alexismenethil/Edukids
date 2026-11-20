class_name ChoiceToken
extends Control
## Una opción convertida en objeto del mundo (ver WorldChoices): un nudo que cuelga con su
## etiqueta, una fruta sobre un nenúfar o una tabla con la respuesta tallada. Se mece, crece al
## tocarla y reacciona al resultado. Formas vectoriales, sin imágenes.

signal tapped(option_id: String)

const OUTLINE := Color("#3A2418")
const PAPER := Color("#FFF8EC")
const WOOD := Color("#B97A43")
const WOOD_DARK := Color("#7A4A24")
const LEAF := Color("#4FAF5B")
const LEAF_DARK := Color("#2E7A3E")
const FRUITS := [Color("#E2487A"), Color("#7BB342"), Color("#F29A2E"), Color("#F5C542")]
const SIZES := {&"knot": Vector2(184, 228), &"fruit": Vector2(214, 170), &"plank": Vector2(204, 120)}

var option_id := ""
var text := ""
var kind: StringName = &"knot"
var tint := Color("#C2185B")
var accent := Color("#1F7A70")
## Centro en la pantalla donde se queda meciéndose.
var home := Vector2.ZERO
var _time := randf() * 10.0
var _swing := 1.0
var _glow := 0.0
var _label: Label
var _busy := false
var _pieces := 0.0


func _init(id: String, option_text: String, token_kind: StringName, color: Color, area: Color) -> void:
	option_id = id
	text = option_text
	kind = token_kind
	tint = color
	accent = area
	size = SIZES.get(kind, Vector2(180, 180))
	pivot_offset = size * 0.5
	mouse_filter = Control.MOUSE_FILTER_STOP
	focus_mode = Control.FOCUS_NONE


func _ready() -> void:
	# El texto más grande que quepa en la etiqueta (de 30 a 16 puntos).
	var font := ThemeDB.get_project_theme().get_font("font", &"Button")
	var room := _label_rect().size.x - 16.0
	var font_size := 30
	while font_size > 16 and font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x > room:
		font_size -= 1
	_label = ActivityStyle.label(text, font_size, ActivityStyle.INK, false)
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_label.clip_text = true
	_label.add_theme_font_override("font", font)
	if kind == &"plank":
		_label.add_theme_color_override("font_color", Color("#FFF4DC"))
		_label.add_theme_constant_override("outline_size", 8)
		_label.add_theme_color_override("font_outline_color", WOOD_DARK.darkened(0.3))
	_label.size = _label_rect().size
	_label.position = _label_rect().position
	add_child(_label)
	position = home - size * 0.5


func _label_rect() -> Rect2:
	match kind:
		&"fruit":
			return Rect2(18, 112, size.x - 36, 46)
		&"plank":
			return Rect2(20, 26, size.x - 40, 64)
	return Rect2(14, 162, size.x - 28, 54)


func _process(delta: float) -> void:
	_time += delta
	if not _busy:
		var bob := sin(_time * (2.2 if kind == &"knot" else 1.6)) * (7.0 if kind != &"plank" else 5.0) * _swing
		position = home - size * 0.5 + Vector2(0, bob)
		rotation = sin(_time * 1.3 + 0.7) * (0.05 if kind == &"knot" else 0.025) * _swing
	queue_redraw()


func _gui_input(event: InputEvent) -> void:
	var pressed: bool = (event is InputEventMouseButton and (event as InputEventMouseButton).pressed) \
		or (event is InputEventScreenTouch and (event as InputEventScreenTouch).pressed)
	if pressed and not _busy:
		accept_event()
		tapped.emit(option_id)


func appear(delay: float) -> void:
	scale = Vector2(0.2, 0.2)
	modulate.a = 0.0
	var tween := create_tween()
	tween.tween_interval(delay)
	tween.tween_property(self, "modulate:a", 1.0, 0.12)
	tween.parallel().tween_property(self, "scale", Vector2.ONE, 0.45).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## Elegido: crece un poco y brilla mientras se corrige.
func lift() -> void:
	Sounds.play(&"tap", 1.05, -4.0)
	_swing = 0.3
	var tween := create_tween().set_parallel(true)
	tween.tween_property(self, "scale", Vector2(1.12, 1.12), 0.18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_method(func(v: float) -> void: _glow = v, 0.0, 1.0, 0.2)


func dim() -> void:
	var tween := create_tween()
	tween.tween_property(self, "modulate", Color(1, 1, 1, 0.55), 0.2)


func leave() -> void:
	_busy = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tween := create_tween().set_parallel(true)
	tween.tween_property(self, "scale", Vector2(0.4, 0.4), 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	tween.tween_property(self, "modulate:a", 0.0, 0.28)
	tween.chain().tween_callback(queue_free)


## Correcto: brilla dorado y vuela en arco hasta su destino, donde se deshace en chispas.
func fly_to(target: Vector2, seconds: float) -> void:
	_busy = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_glow = 1.0
	var from := position + size * 0.5
	var parent := get_parent()
	var tween := create_tween()
	tween.tween_interval(0.12)
	tween.tween_method(func(t: float) -> void:
		var peak := Vector2((from.x + target.x) * 0.5, minf(from.y, target.y) - 120.0)
		var point := from.lerp(peak, t).lerp(peak.lerp(target, t), t)
		position = point - size * 0.5
		rotation = t * (TAU if kind == &"knot" else PI * 0.25)
		scale = Vector2.ONE * lerpf(1.1, 0.45, t), 0.0, 1.0, seconds).set_trans(Tween.TRANS_SINE)
	tween.tween_callback(func() -> void:
		if parent:
			ToonFx.sparkles(parent, target, 10, 60.0)
			ToonFx.ring(parent, target, 26.0, Color(1.0, 0.93, 0.6, 0.95))
		queue_free())


## Equivocado: el nudo se deshace en humo (era un truco de Atoq), la fruta se hunde y la tabla se
## parte en dos.
func fail() -> void:
	_busy = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_glow = 0.0
	var parent := get_parent()
	var center := position + size * 0.5
	var tween := create_tween()
	for offset in [12.0, -10.0, 8.0, -5.0, 0.0]:
		tween.tween_property(self, "position:x", position.x + offset, 0.05)
	match kind:
		&"fruit":
			tween.tween_callback(func() -> void:
				Sounds.play(&"splash", 0.9, -6.0)
				if parent:
					ToonFx.splash(parent, center + Vector2(0, 40), 10, 0.7))
			tween.tween_property(self, "position:y", position.y + 70.0, 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
			tween.parallel().tween_property(self, "modulate:a", 0.0, 0.5)
		&"plank":
			tween.tween_callback(func() -> void:
				Sounds.play(&"impact", 0.8, -6.0)
				_pieces = 0.01)
			tween.tween_method(func(t: float) -> void:
				_pieces = t
				position.y = center.y - size.y * 0.5 + t * t * 420.0, 0.01, 1.0, 0.7).set_trans(Tween.TRANS_LINEAR)
			tween.parallel().tween_property(self, "modulate:a", 0.0, 0.7).set_delay(0.3)
		_:
			tween.tween_callback(func() -> void:
				Sounds.play(&"whoosh", 0.7, -8.0)
				if parent:
					ToonFx.puff(parent, center + Vector2(0, -10), 9, 26.0, Vector2.ZERO, Color("#D8CFC4"))
					StageFx.float_text(parent, "¡Puf!", center + Vector2(0, -90), Color("#FFE0C2"), 38))
			tween.tween_property(self, "scale", Vector2(1.3, 1.3), 0.12)
			tween.parallel().tween_property(self, "modulate:a", 0.0, 0.2)
	tween.tween_callback(queue_free)


func _draw() -> void:
	match kind:
		&"fruit":
			_draw_fruit()
		&"plank":
			_draw_plank()
		_:
			_draw_knot()


func _draw_knot() -> void:
	var center := Vector2(size.x * 0.5, 104)
	# Cordón que cuelga desde arriba.
	draw_line(Vector2(size.x * 0.5, -260), center + Vector2(0, -40), Color("#7A4A24"), 5.0, true)
	draw_line(Vector2(size.x * 0.5 + 1.5, -260), center + Vector2(1.5, -40), Color("#B97A43"), 2.0, true)
	if _glow > 0.0:
		draw_circle(center, 66.0 + 8.0 * _glow, Color(1.0, 0.92, 0.55, 0.45 * _glow))
	draw_circle(center + Vector2(0, 5), 50, Color(0.1, 0.06, 0.04, 0.25))
	draw_circle(center, 50, OUTLINE)
	draw_circle(center, 45, tint)
	# Vueltas de la lana del nudo.
	for i in 4:
		var y := -28.0 + i * 18.0
		var half := sqrt(maxf(0.0, 45.0 * 45.0 - y * y)) * 0.92
		draw_arc(center + Vector2(0, y + 10), half, PI * 1.08, PI * 1.92, 14, tint.darkened(0.28), 4.0, true)
	draw_circle(center + Vector2(-16, -18), 9, Color(1, 1, 1, 0.55))
	# Hilos sueltos debajo del nudo.
	for side in [-1.0, 0.0, 1.0]:
		var from := center + Vector2(side * 14.0, 44)
		draw_line(from, from + Vector2(side * 6.0, 18), tint.darkened(0.2), 4.0, true)
	_tag(Rect2(14, 162, size.x - 28, 54))


func _draw_fruit() -> void:
	var pad := Vector2(size.x * 0.5, 118)
	if _glow > 0.0:
		_ellipse(pad + Vector2(0, -20), Vector2(96, 70) * (1.0 + 0.1 * _glow), Color(1.0, 0.92, 0.55, 0.4 * _glow))
	_ellipse(pad + Vector2(0, 6), Vector2(92, 30), Color(0.05, 0.25, 0.35, 0.25))
	_ellipse(pad, Vector2(88, 30), LEAF_DARK)
	_ellipse(pad + Vector2(0, -3), Vector2(82, 25), LEAF)
	draw_colored_polygon(PackedVector2Array([pad, pad + Vector2(60, -14), pad + Vector2(64, 4)]), LEAF_DARK)
	draw_line(pad + Vector2(-50, -4), pad + Vector2(-8, -2), Color(1, 1, 1, 0.35), 3.0, true)
	var fruit_center := pad + Vector2(-4, -48)
	var color: Color = FRUITS[absi(option_id.hash()) % FRUITS.size()]
	draw_circle(fruit_center + Vector2(0, 4), 34, Color(0.1, 0.06, 0.04, 0.22))
	draw_circle(fruit_center, 34, OUTLINE)
	draw_circle(fruit_center, 30, color)
	draw_circle(fruit_center + Vector2(-11, -11), 8, Color(1, 1, 1, 0.6))
	for dot in [Vector2(10, 6), Vector2(-4, 14), Vector2(14, -10)]:
		draw_circle(fruit_center + dot, 2.5, color.darkened(0.3))
	var stem := fruit_center + Vector2(0, -30)
	draw_line(stem, stem + Vector2(4, -12), WOOD_DARK, 4.0, true)
	_ellipse(stem + Vector2(14, -12), Vector2(12, 6), LEAF)
	_tag(Rect2(18, 112, size.x - 36, 46))


func _draw_plank() -> void:
	var rect := Rect2(10, 22, size.x - 20, 72)
	# Remolinos de viento que la sostienen.
	for i in 2:
		var at := Vector2(rect.position.x + 40 + i * (rect.size.x - 80), rect.end.y + 14 + sin(_time * 3.0 + i) * 4.0)
		draw_arc(at, 12, PI * 0.2, PI * 1.6, 12, Color(1, 1, 1, 0.75), 3.0, true)
	if _glow > 0.0:
		var halo := StyleBoxFlat.new()
		halo.bg_color = Color(1.0, 0.92, 0.55, 0.45 * _glow)
		halo.set_corner_radius_all(22)
		draw_style_box(halo, rect.grow(12.0 * _glow))
	if _pieces > 0.0:
		# Partida en dos: cada mitad cae girando.
		var half := Vector2(rect.size.x * 0.5, rect.size.y)
		for side in [-1.0, 1.0]:
			var piece := Rect2(Vector2(rect.get_center().x - (half.x if side < 0 else 0.0), rect.position.y), half)
			var pivot := piece.get_center()
			draw_set_transform(pivot + Vector2(side * _pieces * 60.0, 0), side * _pieces * 0.9, Vector2.ONE)
			_board(Rect2(-half * 0.5, half))
			draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		return
	_board(rect)


func _board(rect: Rect2) -> void:
	var shadow := StyleBoxFlat.new()
	shadow.bg_color = Color(0.1, 0.06, 0.04, 0.28)
	shadow.set_corner_radius_all(14)
	draw_style_box(shadow, Rect2(rect.position + Vector2(0, 6), rect.size))
	var style := StyleBoxFlat.new()
	style.bg_color = WOOD
	style.border_color = OUTLINE
	style.set_border_width_all(3)
	style.set_corner_radius_all(14)
	style.anti_aliasing = true
	draw_style_box(style, rect)
	for i in 3:
		var y := rect.position.y + rect.size.y * (0.28 + i * 0.22)
		draw_line(Vector2(rect.position.x + 14, y), Vector2(rect.end.x - 14, y + sin(i * 2.0) * 3.0), WOOD_DARK.lerp(WOOD, 0.4), 2.0, true)
	draw_line(rect.position + Vector2(14, 7), Vector2(rect.end.x - 30, rect.position.y + 7), Color(1, 1, 1, 0.35), 3.0, true)
	for x in [rect.position.x + 16, rect.end.x - 16]:
		draw_circle(Vector2(x, rect.get_center().y), 6, WOOD_DARK)


func _tag(rect: Rect2) -> void:
	var shadow := StyleBoxFlat.new()
	shadow.bg_color = Color(0.1, 0.06, 0.04, 0.25)
	shadow.set_corner_radius_all(16)
	draw_style_box(shadow, Rect2(rect.position + Vector2(0, 5), rect.size))
	var style := StyleBoxFlat.new()
	style.bg_color = PAPER if _glow <= 0.0 else PAPER.lerp(Color("#FFF1B8"), _glow)
	style.border_color = accent if _glow <= 0.0 else Color("#E0A526")
	style.set_border_width_all(4)
	style.border_width_bottom = 7
	style.set_corner_radius_all(16)
	style.anti_aliasing = true
	draw_style_box(style, rect)


func _ellipse(center: Vector2, radii: Vector2, color: Color) -> void:
	var points := PackedVector2Array()
	for i in 28:
		var t := TAU * i / 28.0
		points.append(center + Vector2(cos(t) * radii.x, sin(t) * radii.y))
	draw_colored_polygon(points, color)
