class_name DrawReveal
extends Control
## «¡Sorteo de retos!» (banco de retos): una fila de cartas boca abajo, una por ronda, que se
## voltean una por una y muestran el sello que tocó (Inti, Killa, Chakana…). Es el momento de la
## curiosidad: cada estudiante ve sus retos y los compara con los de su compañero. Al terminar, las
## cartas suben y se van; un toque lo adelanta.

signal finished

const CARD_SIZE := Vector2(132, 178)
const BACK := Color("#5B2A86")
const BACK_LINE := Color("#F2C14E")
const PAPER := Color("#FFF8EC")
const INK := Color("#2A2220")

var _seals: Array[StringName] = []
var _names: Array[String] = []
var _title := ""
var _detail := ""
var _tap := ""
var _accent := Color("#1F7A70")
var _cards: Array[_Card] = []
var _veil: ColorRect
var _heading: Control
var _note: Label
var _note_pill: PanelContainer
var _done := false
var _revealed := false


func _init(seals: Array[StringName], names: Array[String], title: String, detail: String, tap: String,
		accent: Color = Color("#1F7A70")) -> void:
	_seals = seals
	_names = names
	_title = title
	_detail = detail
	_tap = tap
	_accent = accent
	mouse_filter = Control.MOUSE_FILTER_STOP


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_veil = ColorRect.new()
	_veil.color = Color(0.09, 0.06, 0.12, 0.0)
	_veil.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_veil.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_veil)
	var ribbon := PanelContainer.new()
	ribbon.theme_type_variation = &"RibbonPanel"
	ribbon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var title := Ui.label(_title, &"BannerLabel", HORIZONTAL_ALIGNMENT_CENTER)
	title.add_theme_font_size_override("font_size", 40)
	ribbon.add_child(title)
	_heading = ribbon
	add_child(ribbon)
	_note_pill = PanelContainer.new()
	_note_pill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var pill := StyleBoxFlat.new()
	pill.bg_color = Color(0.12, 0.08, 0.16, 0.78)
	pill.set_corner_radius_all(22)
	pill.content_margin_left = 22
	pill.content_margin_right = 22
	pill.content_margin_top = 6
	pill.content_margin_bottom = 8
	_note_pill.add_theme_stylebox_override("panel", pill)
	_note = ActivityStyle.label(_detail, 24, Color.WHITE, false)
	_note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_note_pill.add_child(_note)
	_note_pill.modulate.a = 0.0
	add_child(_note_pill)
	var count := _seals.size()
	for i in count:
		var card := _Card.new()
		card.seal = _seals[i]
		card.seal_name = _names[i] if i < _names.size() else ""
		card.number = i + 1
		card.accent = _accent
		add_child(card)
		_cards.append(card)
	resized.connect(_layout)
	_layout()
	_play()


func _layout() -> void:
	var view := size if size.x > 64.0 else get_viewport_rect().size
	var count := maxi(1, _cards.size())
	var gap := 18.0
	var card_scale := minf(1.0, (view.x - 120.0 - gap * (count - 1)) / (CARD_SIZE.x * count))
	var width := CARD_SIZE.x * card_scale
	var total := width * count + gap * (count - 1)
	var top := view.y * 0.5 - CARD_SIZE.y * card_scale * 0.5 + 10.0
	for i in _cards.size():
		var card := _cards[i]
		card.size = CARD_SIZE
		card.pivot_offset = CARD_SIZE * 0.5
		card.base_scale = card_scale
		card.position = Vector2((view.x - total) * 0.5 + i * (width + gap) - (CARD_SIZE.x - width) * 0.5, top - (CARD_SIZE.y - CARD_SIZE.y * card_scale) * 0.5)
	_heading.reset_size()
	_heading.position = Vector2((view.x - _heading.size.x) * 0.5, top - _heading.size.y - 46.0)
	_note_pill.reset_size()
	_note_pill.position = Vector2((view.x - _note_pill.size.x) * 0.5, top + CARD_SIZE.y * card_scale + 26.0)


func _play() -> void:
	var tween := create_tween()
	tween.tween_property(_veil, "color:a", 0.42, 0.25)
	_heading.pivot_offset = _heading.size * 0.5
	_heading.scale = Vector2(0.6, 0.6)
	_heading.modulate.a = 0.0
	tween.parallel().tween_property(_heading, "modulate:a", 1.0, 0.2)
	tween.parallel().tween_property(_heading, "scale", Vector2.ONE, 0.4).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	for i in _cards.size():
		var card := _cards[i]
		card.modulate.a = 0.0
		card.scale = Vector2.ONE * card.base_scale * 0.7
		card.position.y += 40.0
		tween.parallel().tween_property(card, "modulate:a", 1.0, 0.18).set_delay(0.12 + i * 0.06)
		tween.parallel().tween_property(card, "scale", Vector2.ONE * card.base_scale, 0.35).set_delay(0.12 + i * 0.06) \
			.set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		tween.parallel().tween_property(card, "position:y", card.position.y - 40.0, 0.35).set_delay(0.12 + i * 0.06) \
			.set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_interval(0.25)
	# Las cartas se voltean una por una, con un tono que sube como un redoble.
	for i in _cards.size():
		tween.tween_callback(_flip.bind(i))
		tween.tween_interval(0.26)
	tween.tween_interval(0.25)
	tween.tween_callback(func() -> void:
		_revealed = true
		Sounds.play(&"draw", 1.0, -3.0)
		var note := create_tween()
		note.tween_property(_note_pill, "modulate:a", 1.0, 0.3))
	tween.tween_interval(2.4)
	tween.tween_callback(_leave)


func _flip(index: int) -> void:
	var card := _cards[index]
	Sounds.play(&"flip", 0.92 + index * 0.06, -2.0)
	var flip := card.create_tween()
	flip.tween_property(card, "scale:x", 0.0, 0.11).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN)
	flip.parallel().tween_property(card, "position:y", card.position.y - 18.0, 0.11)
	flip.tween_callback(func() -> void:
		card.face_up = true
		card.queue_redraw())
	flip.tween_property(card, "scale:x", card.base_scale, 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	flip.parallel().tween_property(card, "position:y", card.position.y, 0.24).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
	flip.parallel().tween_property(card, "glow", 1.0, 0.12)
	flip.tween_property(card, "glow", 0.0, 0.5)
	flip.tween_callback(func() -> void:
		Sounds.play(&"sparkle", 1.0 + index * 0.05, -9.0)
		ToonFx.sparkles(self, card.position + card.size * 0.5, 6, 70.0))


func _gui_input(event: InputEvent) -> void:
	var pressed: bool = (event is InputEventMouseButton and (event as InputEventMouseButton).pressed) \
		or (event is InputEventScreenTouch and (event as InputEventScreenTouch).pressed)
	if not pressed:
		return
	accept_event()
	if _revealed:
		_leave()
	else:
		# Un toque adelanta el sorteo: todas las cartas se voltean de una vez.
		for i in _cards.size():
			if not _cards[i].face_up:
				_cards[i].face_up = true
				_cards[i].queue_redraw()
		_revealed = true
		_note_pill.modulate.a = 1.0


func skip() -> void:
	_leave()


func _leave() -> void:
	if _done:
		return
	_done = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tween := create_tween().set_parallel(true)
	for i in _cards.size():
		var card := _cards[i]
		card.face_up = true
		card.queue_redraw()
		tween.tween_property(card, "position:y", card.position.y - 420.0, 0.45).set_delay(i * 0.04) \
			.set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
		tween.tween_property(card, "modulate:a", 0.0, 0.35).set_delay(0.1 + i * 0.04)
	tween.tween_property(_heading, "modulate:a", 0.0, 0.3)
	tween.tween_property(_note_pill, "modulate:a", 0.0, 0.25)
	tween.tween_property(_veil, "color:a", 0.0, 0.45)
	tween.chain().tween_callback(func() -> void:
		finished.emit()
		queue_free())


## Una carta del sorteo: el dorso tejido y, al voltearse, el sello con su nombre.
class _Card:
	extends Control

	var seal: StringName = &"inti"
	var seal_name := ""
	var number := 1
	var accent := Color("#1F7A70")
	var face_up := false
	var base_scale := 1.0
	var glow := 0.0:
		set(value):
			glow = value
			queue_redraw()
	var _icon: SealIcon
	var _label: Label

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		_icon = SealIcon.new(seal, 86.0)
		_icon.position = Vector2((DrawReveal.CARD_SIZE.x - 86.0) * 0.5, 30.0)
		_icon.size = Vector2(86, 86)
		_icon.visible = false
		add_child(_icon)
		_label = ActivityStyle.label(seal_name, 24, DrawReveal.INK, false)
		_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_label.add_theme_font_override("font", ThemeDB.get_project_theme().get_font("font", &"Button"))
		_label.position = Vector2(0, 122)
		_label.size = Vector2(DrawReveal.CARD_SIZE.x, 32)
		_label.visible = false
		add_child(_label)

	func _draw() -> void:
		var rect := Rect2(Vector2.ZERO, DrawReveal.CARD_SIZE)
		var shadow := StyleBoxFlat.new()
		shadow.bg_color = Color(0.1, 0.06, 0.04, 0.3)
		shadow.set_corner_radius_all(18)
		draw_style_box(shadow, Rect2(rect.position + Vector2(0, 7), rect.size))
		if glow > 0.0:
			var halo := StyleBoxFlat.new()
			halo.bg_color = Color(1.0, 0.93, 0.6, 0.55 * glow)
			halo.set_corner_radius_all(26)
			draw_style_box(halo, rect.grow(10.0 * glow))
		var style := StyleBoxFlat.new()
		style.set_corner_radius_all(18)
		style.set_border_width_all(4)
		style.anti_aliasing = true
		if face_up:
			var tones := SealIcon.colors_of(seal)
			style.bg_color = DrawReveal.PAPER
			style.border_color = tones[1]
			draw_style_box(style, rect)
			var band := StyleBoxFlat.new()
			band.bg_color = tones[0]
			band.corner_radius_top_left = 14
			band.corner_radius_top_right = 14
			draw_style_box(band, Rect2(4, 4, rect.size.x - 8, 20))
			var font := ThemeDB.get_project_theme().get_font("font", &"Button")
			draw_string(font, Vector2(0, rect.size.y - 14), "Reto %d" % number, HORIZONTAL_ALIGNMENT_CENTER,
				rect.size.x, 19, DrawReveal.INK.lightened(0.35))
		else:
			style.bg_color = DrawReveal.BACK
			style.border_color = DrawReveal.BACK.darkened(0.35)
			draw_style_box(style, rect)
			# Dorso tejido: rombos y franjas como una lliclla.
			var inner := rect.grow(-14.0)
			for row in 5:
				var y := inner.position.y + inner.size.y * (row + 0.5) / 5.0
				var w := inner.size.x * 0.5
				var h := inner.size.y / 10.0
				var c := Vector2(inner.get_center().x, y)
				var diamond := PackedVector2Array([c + Vector2(0, -h), c + Vector2(w * 0.45, 0), c + Vector2(0, h), c + Vector2(-w * 0.45, 0)])
				draw_colored_polygon(diamond, DrawReveal.BACK_LINE if row % 2 == 0 else accent.lightened(0.2))
				draw_line(Vector2(inner.position.x, y), Vector2(inner.position.x + 12, y), DrawReveal.BACK_LINE, 3.0)
				draw_line(Vector2(inner.end.x - 12, y), Vector2(inner.end.x, y), DrawReveal.BACK_LINE, 3.0)
			var font := ThemeDB.get_project_theme().get_font("font", &"Button")
			draw_string(font, Vector2(0, rect.get_center().y + 16), "?", HORIZONTAL_ALIGNMENT_CENTER, rect.size.x, 46, Color.WHITE)
		if _icon:
			_icon.visible = face_up
			_label.visible = face_up
