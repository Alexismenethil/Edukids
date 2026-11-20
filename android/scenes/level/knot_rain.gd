class_name KnotRain
extends Control
## ¡Lluvia de nudos! Al completar un nivel caen nudos del quipu desde el cielo durante unos segundos
## y se atrapan tocándolos; los dorados valen tres. Es un festejo para jugar con las manos: no
## cambia las estrellas ni la nota. Al terminar avisa cuántos se atraparon.

signal finished(caught: int)

const SECONDS := 6.0
const GOLD := Color("#F2C14E")
const OUTLINE := Color("#3A2418")

var title := ""
var hint := ""
var accent := Color("#1F7A70")
## Modo demostración: atrapa nudos solo, para grabar el video.
var auto_play := false

## Cada nudo: posición, velocidad, color, radio, si es dorado, si sigue en el aire y su giro.
var _knots: Array[Dictionary] = []
var _time := 0.0
var _spawn := 0.0
var _caught := 0
var _done := false
var _auto := 0.0
var _counter: Label
var _bar: ColorRect
var _bar_back: ColorRect
var _banner: Control


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var view := size if size.x > 64.0 else get_viewport_rect().size
	_banner = Ui.vbox(2)
	_banner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ribbon := PanelContainer.new()
	ribbon.theme_type_variation = &"RibbonPanel"
	ribbon.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	var heading := Ui.label(title, &"BannerLabel", HORIZONTAL_ALIGNMENT_CENTER)
	heading.add_theme_font_size_override("font_size", 34)
	ribbon.add_child(heading)
	_banner.add_child(ribbon)
	var tip := ActivityStyle.label(hint, 24, Color.WHITE, false)
	tip.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tip.add_theme_constant_override("outline_size", 8)
	tip.add_theme_color_override("font_outline_color", Color(0.1, 0.07, 0.05, 0.8))
	_banner.add_child(tip)
	add_child(_banner)
	_banner.reset_size()
	_banner.position = Vector2((view.x - _banner.size.x) * 0.5, 74.0)
	_bar_back = ColorRect.new()
	_bar_back.color = Color(0.1, 0.07, 0.05, 0.35)
	_bar_back.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bar_back.position = Vector2(view.x * 0.3, 64.0)
	_bar_back.size = Vector2(view.x * 0.4, 8.0)
	add_child(_bar_back)
	_bar = ColorRect.new()
	_bar.color = GOLD
	_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bar.position = _bar_back.position
	_bar.size = _bar_back.size
	add_child(_bar)
	_counter = ActivityStyle.label("0", 54, Color.WHITE, false)
	_counter.add_theme_font_override("font", ThemeDB.get_project_theme().get_font("font", &"Button"))
	_counter.add_theme_constant_override("outline_size", 12)
	_counter.add_theme_color_override("font_outline_color", OUTLINE)
	_counter.position = Vector2(view.x - 190.0, 70.0)
	add_child(_counter)
	Ui.pop_in(_banner, 0.0)
	Sounds.play(&"draw", 1.1, -4.0)


func _process(delta: float) -> void:
	_time += delta
	var view := size if size.x > 64.0 else get_viewport_rect().size
	if _time < SECONDS:
		_spawn -= delta
		if _spawn <= 0.0:
			_spawn = lerpf(0.34, 0.16, _time / SECONDS)
			var golden := randf() < 0.14
			_knots.append({"pos": Vector2(randf_range(120.0, view.x - 120.0), -40.0),
				"vel": Vector2(randf_range(-30.0, 30.0), randf_range(120.0, 190.0)),
				"color": GOLD if golden else ActivityStyle.THREADS[randi() % ActivityStyle.THREADS.size()],
				"r": 34.0 if golden else randf_range(26.0, 32.0), "golden": golden, "alive": true,
				"spin": randf_range(-2.0, 2.0), "turn": randf() * TAU, "phase": randf() * TAU})
		_bar.size.x = _bar_back.size.x * (1.0 - _time / SECONDS)
	else:
		_bar.size.x = 0.0
	for knot in _knots:
		if not knot["alive"]:
			continue
		var vel: Vector2 = knot["vel"]
		vel.y += 220.0 * delta
		knot["vel"] = vel
		knot["pos"] += Vector2(vel.x + sin(_time * 2.4 + knot["phase"]) * 40.0, vel.y) * delta
		knot["turn"] += knot["spin"] * delta
		if knot["pos"].y > view.y + 60.0:
			knot["alive"] = false
	_knots = _knots.filter(func(knot: Dictionary) -> bool: return knot["alive"] or knot.has("fade"))
	if auto_play and _time < SECONDS:
		_auto -= delta
		if _auto <= 0.0:
			_auto = randf_range(0.3, 0.55)
			for knot in _knots:
				if knot["alive"] and knot["pos"].y > 140.0:
					_catch(knot)
					break
	queue_redraw()
	if not _done and _time >= SECONDS and (_knots.is_empty() or _time > SECONDS + 1.4):
		_finish()


func _gui_input(event: InputEvent) -> void:
	var at := Vector2.INF
	if event is InputEventMouseButton and (event as InputEventMouseButton).pressed:
		at = (event as InputEventMouseButton).position
	elif event is InputEventScreenTouch and (event as InputEventScreenTouch).pressed:
		at = (event as InputEventScreenTouch).position
	if at == Vector2.INF:
		return
	accept_event()
	var best: Dictionary = {}
	var best_distance := 70.0
	for knot in _knots:
		var distance: float = (knot["pos"] as Vector2).distance_to(at)
		if knot["alive"] and distance < best_distance:
			best = knot
			best_distance = distance
	if not best.is_empty():
		_catch(best)


func _catch(knot: Dictionary) -> void:
	knot["alive"] = false
	var golden: bool = knot["golden"]
	_caught += 3 if golden else 1
	_counter.text = str(_caught)
	ActivityStyle.pop(_counter, 0.25)
	Sounds.play(&"bead", randf_range(0.92, 1.12), -4.0)
	var at: Vector2 = knot["pos"]
	ToonFx.sparkles(self, at, 8 if golden else 5, 40.0)
	if golden:
		ToonFx.stars(self, at, 6)
		StageFx.float_text(self, "+3", at + Vector2(0, -50), Color("#FFF3B0"), 38)
	else:
		ToonFx.ring(self, at, 22.0, Color(1, 1, 1, 0.85))


func _finish() -> void:
	_done = true
	var tween := create_tween()
	tween.tween_property(self, "modulate:a", 0.0, 0.3)
	tween.tween_callback(func() -> void:
		finished.emit(_caught)
		queue_free())


func _draw() -> void:
	for knot in _knots:
		if not knot["alive"]:
			continue
		var at: Vector2 = knot["pos"]
		var r: float = knot["r"]
		var color: Color = knot["color"]
		draw_circle(at + Vector2(0, 4), r + 4.0, Color(0.1, 0.06, 0.04, 0.22))
		draw_circle(at, r + 4.0, OUTLINE)
		draw_circle(at, r, color)
		var turn: float = knot["turn"]
		for i in 3:
			var y := (-0.55 + i * 0.5) * r
			var half := sqrt(maxf(0.0, r * r - y * y)) * 0.9
			var offset := Vector2(0, y + r * 0.2).rotated(turn)
			draw_arc(at + offset, half, turn + PI * 1.1, turn + PI * 1.9, 12, color.darkened(0.3), 3.0, true)
		draw_circle(at + Vector2(-r * 0.32, -r * 0.36), r * 0.2, Color(1, 1, 1, 0.6))
		if knot["golden"]:
			var glint := 0.5 + 0.5 * sin(_time * 9.0 + knot["phase"])
			draw_circle(at + Vector2(r * 0.4, -r * 0.5), r * 0.16 * (0.6 + glint), Color(1, 1, 1, 0.9))
