class_name CatalogDialog
extends Control
## Ventana del catálogo en línea del modo docente (RF-06, RF-07 y RF-08): consulta el catálogo,
## muestra cada paquete con su estado y lo descarga con una barra de avance que se puede pausar y
## reanudar. Se usa en la Dirección, que tiene internet.

## Se instaló un paquete (la lista de paquetes se actualiza).
signal installed
## Avanza una descarga (el modo docente no se cierra solo mientras tanto).
signal activity
signal closed

const OK_COLOR := Color("#1F7A70")
const ALERT_COLOR := Color("#B23A48")
const BADGES := {&"ok": &"Badge", &"alert": &"BadgeAlert", &"muted": &"BadgeMuted"}

var _presenter: CatalogPresenter
var _subtitle: Label
var _scroll: ScrollContainer
var _list := Ui.vbox(10)
var _state: VBoxContainer
var _state_label: Label
var _spinner: TextureRect
var _retry: Button
var _rows := {}
var _busy := ""
var _spin: Tween
var _code_row: HBoxContainer
var _code_feedback: Label


func open(presenter: CatalogPresenter) -> void:
	_presenter = presenter
	_build()
	refresh()


func _build() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var veil := ColorRect.new()
	veil.set_anchors_preset(Control.PRESET_FULL_RECT)
	veil.color = Color(0.13, 0.1, 0.09, 0.55)
	add_child(veil)
	var card := PanelContainer.new()
	card.theme_type_variation = &"CardPanel"
	card.custom_minimum_size = Vector2(920, 0)
	var content := Ui.vbox(12)
	var title := Ui.label("Catálogo de EduKids", &"TitleLabel")
	title.add_theme_font_size_override("font_size", 34)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var close_button := Ui.compact(Ui.button("Cerrar", "", &"SoftButton"))
	close_button.pressed.connect(close)
	content.add_child(Ui.hbox(16, [title, close_button]))
	_subtitle = Ui.label("Se consulta en la Dirección, que tiene internet.", &"HintLabel", HORIZONTAL_ALIGNMENT_LEFT, true, 860)
	content.add_child(_subtitle)
	if _presenter.can_change_code():
		_code_row = Ui.hbox(10)
		content.add_child(_code_row)
		_code_feedback = Ui.label("", &"HintLabel", HORIZONTAL_ALIGNMENT_LEFT, true, 860)
		_code_feedback.visible = false
		content.add_child(_code_feedback)
		_show_code()
	_scroll = ScrollContainer.new()
	_scroll.custom_minimum_size = Vector2(0, 440)
	_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_scroll.add_child(_list)
	content.add_child(_scroll)
	_state = Ui.vbox(16)
	_state.custom_minimum_size = Vector2(0, 440)
	_state.alignment = BoxContainer.ALIGNMENT_CENTER
	_spinner = TextureRect.new()
	_spinner.texture = Ui.icon("packages")
	_spinner.custom_minimum_size = Vector2(64, 64)
	_spinner.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_spinner.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_spinner.pivot_offset = Vector2(32, 32)
	_spinner.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	_spinner.modulate = OK_COLOR
	_state_label = Ui.label("", &"HeadingLabel", HORIZONTAL_ALIGNMENT_CENTER, true, 700)
	_state_label.add_theme_font_size_override("font_size", 24)
	_state_label.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	_retry = Ui.compact(Ui.button("Volver a intentar", "replay"), 24)
	_retry.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	_retry.pressed.connect(refresh)
	_state.add_child(_spinner)
	_state.add_child(_state_label)
	_state.add_child(_retry)
	content.add_child(_state)
	card.add_child(content)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.add_child(card)
	add_child(center)
	Ui.pop_in(card)


## El código de docente del panel web: se ve en fichas y se puede escribir o cambiar aquí.
func _show_code() -> void:
	for child in _code_row.get_children():
		child.queue_free()
	var key := TextureRect.new()
	key.texture = Ui.icon("key")
	key.modulate = OK_COLOR
	key.custom_minimum_size = Vector2(30, 30)
	key.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	key.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	key.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_code_row.add_child(key)
	var code := _presenter.teacher_code()
	if code.is_empty():
		_code_row.add_child(Ui.label("¿Tienes un código de docente? Escríbelo para ver tus retos.", &"HeadingLabel"))
		_code_row.add_child(Ui.spacer())
		var add := Ui.compact(Ui.button("Escribir código", "edit"), 22)
		add.pressed.connect(_edit_code)
		_code_row.add_child(add)
		return
	_code_row.add_child(Ui.label("Código de docente", &"HeadingLabel"))
	var tiles := Ui.hbox(4)
	for index in code.length():
		var tile := PanelContainer.new()
		tile.add_theme_stylebox_override("panel", ActivityStyle.box(Color("#FFFDF8"), Color("#C9B79F"), 2, 10, 3))
		var letter := ActivityStyle.label(code[index], 26, ActivityStyle.BROWN, false)
		letter.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		letter.custom_minimum_size = Vector2(30, 0)
		tile.add_child(letter)
		tiles.add_child(tile)
		if index == 2:
			tiles.add_child(Control.new())
	_code_row.add_child(tiles)
	_code_row.add_child(Ui.spacer())
	var change := Ui.compact(Ui.button("Cambiar", "edit", &"SoftButton"), 22)
	change.pressed.connect(_edit_code)
	_code_row.add_child(change)


func _edit_code() -> void:
	for child in _code_row.get_children():
		child.queue_free()
	var edit := LineEdit.new()
	edit.text = _presenter.teacher_code()
	edit.placeholder_text = "Ej.: K7M3QX"
	edit.max_length = 8
	edit.custom_minimum_size = Vector2(220, 56)
	edit.add_theme_font_size_override("font_size", 26)
	edit.text_changed.connect(func(text: String) -> void:
		var upper := text.to_upper()
		if upper != text:
			edit.text = upper
			edit.caret_column = upper.length())
	_code_row.add_child(Ui.label("Código del panel web", &"HeadingLabel"))
	_code_row.add_child(edit)
	var save := Ui.compact(Ui.button("Guardar", "check"), 22)
	var cancel := Ui.compact(Ui.button("Cancelar", "", &"SoftButton"), 22)
	save.pressed.connect(func() -> void: _save_code(edit.text))
	edit.text_submitted.connect(_save_code)
	cancel.pressed.connect(_show_code)
	_code_row.add_child(save)
	_code_row.add_child(cancel)
	edit.grab_focus.call_deferred()


func _save_code(text: String) -> void:
	var feedback := _presenter.change_code(text)
	_code_feedback.visible = true
	if not feedback.ok:
		_code_feedback.text = str(feedback.errors.get("teacher_code", feedback.errors.get("general", "Revisa el código.")))
		_code_feedback.add_theme_color_override("font_color", ALERT_COLOR)
		return
	_code_feedback.text = feedback.notice
	_code_feedback.add_theme_color_override("font_color", OK_COLOR)
	_show_code()
	refresh()


## Para el modo demostración: escribe el código como lo haría el docente.
func demo_set_code(code: String) -> void:
	_save_code(code)


## Consulta el catálogo y arma la lista. Es una corrutina.
func refresh() -> void:
	_show_state("Buscando paquetes en el catálogo…", true, false)
	var view: CatalogViewModel = await _presenter.load()
	if not is_inside_tree():
		return
	if not view.subtitle.is_empty():
		_subtitle.text = view.subtitle
	if not view.error.is_empty():
		_show_state(view.error, false, view.can_retry)
		return
	if view.items.is_empty():
		_show_state(view.empty_message, false, true)
		return
	_stop_spinner()
	_state.visible = false
	_scroll.visible = true
	for child in _list.get_children():
		child.queue_free()
	_rows.clear()
	for i in view.items.size():
		var row := _make_row(view.items[i])
		_list.add_child(row)
		Ui.pop_in(row, 0.04 * i)


## Descarga e instala un paquete de la lista (lo usa también el modo demostración).
func download(item_id: String) -> void:
	if not _busy.is_empty() or not _rows.has(item_id):
		return
	_busy = item_id
	var row: Dictionary = _rows[item_id]
	_lock(true)
	var button: Button = row["button"]
	button.text = "Pausar"
	button.theme_type_variation = &"SoftButton"
	button.disabled = false
	(row["bar"] as ProgressBar).visible = true
	(row["progress"] as Label).visible = true
	(row["message"] as Label).visible = false
	var feedback: InstallFeedbackViewModel = await _presenter.download(item_id, func(fraction: float, text: String) -> void:
		(row["bar"] as ProgressBar).value = fraction * 100.0
		(row["progress"] as Label).text = text
		activity.emit())
	_busy = ""
	if not is_inside_tree():
		return
	_lock(false)
	var message: Label = row["message"]
	message.visible = true
	message.text = "%s. %s" % [feedback.title, feedback.message]
	message.add_theme_color_override("font_color", OK_COLOR if feedback.ok else ALERT_COLOR)
	button.theme_type_variation = &""
	if feedback.ok:
		_mark_installed(row)
		installed.emit()
	elif feedback.resumable:
		button.text = "Reanudar · %d %%" % int((row["bar"] as ProgressBar).value)
	else:
		button.text = "Reintentar"
		(row["bar"] as ProgressBar).visible = false
		(row["progress"] as Label).visible = false


## Pausa la descarga en curso (lo descargado queda guardado).
func pause() -> void:
	if not _busy.is_empty():
		_presenter.pause()


func close() -> void:
	pause()
	closed.emit()
	queue_free()


func _make_row(card: CatalogItemViewModel) -> PanelContainer:
	var panel := PanelContainer.new()
	panel.theme_type_variation = &"RowPanel"
	var icon := PanelContainer.new()
	var disc := StyleBoxFlat.new()
	disc.bg_color = card.color
	disc.set_corner_radius_all(18)
	disc.set_content_margin_all(10)
	icon.add_theme_stylebox_override("panel", disc)
	icon.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	var glyph := TextureRect.new()
	glyph.texture = Ui.icon(card.icon)
	glyph.custom_minimum_size = Vector2(42, 42)
	glyph.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	glyph.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.add_child(glyph)
	var name_label := Ui.label(card.title, &"HeadingLabel")
	name_label.add_theme_font_size_override("font_size", 22)
	name_label.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	var detail := Ui.label(card.detail, &"HintLabel")
	detail.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	var badge := PanelContainer.new()
	badge.theme_type_variation = BADGES.get(card.badge_kind, &"Badge")
	badge.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	var badge_label := Ui.label(card.badge, &"BadgeLabel")
	badge.add_child(badge_label)
	var texts := Ui.vbox(4, [name_label, detail, badge])
	texts.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var button := Ui.compact(Ui.button(card.action_label, "next" if card.action_enabled else "check"), 22)
	button.custom_minimum_size.x = 230
	button.disabled = not card.action_enabled
	button.pressed.connect(_on_action.bind(card.id))
	var bar := _progress_bar(card.color)
	bar.value = card.progress * 100.0
	bar.visible = card.progress > 0.0
	var progress := Ui.label("%d %% guardado" % int(card.progress * 100.0), &"HintLabel", HORIZONTAL_ALIGNMENT_CENTER)
	progress.visible = card.progress > 0.0
	var side := Ui.vbox(6, [button, bar, progress])
	side.custom_minimum_size.x = 230
	side.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var message := Ui.label("", &"HintLabel", HORIZONTAL_ALIGNMENT_LEFT, true, 800)
	message.add_theme_font_size_override("font_size", 19)
	message.visible = false
	panel.add_child(Ui.vbox(6, [Ui.hbox(16, [icon, texts, side]), message]))
	_rows[card.id] = {"button": button, "bar": bar, "progress": progress, "message": message, "badge": badge,
		"badge_label": badge_label, "enabled": card.action_enabled}
	return panel


func _progress_bar(fill_color: Color) -> ProgressBar:
	var bar := ProgressBar.new()
	bar.show_percentage = false
	bar.step = 0.01
	bar.custom_minimum_size = Vector2(230, 16)
	var back := StyleBoxFlat.new()
	back.bg_color = Color("#EFE6D6")
	back.set_corner_radius_all(8)
	var fill := StyleBoxFlat.new()
	fill.bg_color = fill_color
	fill.set_corner_radius_all(8)
	bar.add_theme_stylebox_override("background", back)
	bar.add_theme_stylebox_override("fill", fill)
	return bar


func _mark_installed(row: Dictionary) -> void:
	var button: Button = row["button"]
	button.text = "Instalado"
	button.icon = Ui.icon("check")
	button.disabled = true
	row["enabled"] = false
	(row["badge"] as PanelContainer).theme_type_variation = &"BadgeMuted"
	(row["badge_label"] as Label).text = "Instalado"
	(row["bar"] as ProgressBar).value = 100.0
	(row["progress"] as Label).text = "Listo"


func _on_action(item_id: String) -> void:
	if _busy == item_id:
		pause()
	else:
		download(item_id)


## Mientras se descarga un paquete, los demás esperan.
func _lock(locked: bool) -> void:
	for item_id: String in _rows:
		if item_id != _busy:
			(_rows[item_id]["button"] as Button).disabled = locked or not _rows[item_id]["enabled"]


func _show_state(text: String, loading: bool, retry: bool) -> void:
	_scroll.visible = false
	_state.visible = true
	_state_label.text = text
	_retry.visible = retry
	_spinner.visible = loading
	if loading:
		_stop_spinner()
		_spin = create_tween().set_loops()
		_spin.tween_property(_spinner, "rotation", TAU, 1.2).from(0.0)
	else:
		_stop_spinner()


func _stop_spinner() -> void:
	if _spin:
		_spin.kill()
		_spin = null
	_spinner.rotation = 0.0
