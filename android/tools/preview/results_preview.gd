extends Control
## Vista previa de los resultados de un nivel con su medalla en 3D, para revisar el arte sin jugar.
## godot --path android res://tools/preview/results_preview.tscn -- --stars=3


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var backdrop := SierraBackdrop.new()
	add_child(backdrop)
	var stars := 3
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--stars="):
			stars = int(arg.get_slice("=", 1))
	var result := LevelResultViewModel.new()
	result.area = AreaViewModel.of(&"math")
	result.heading = "¡Nivel completado!"
	result.title = "Carrera de cálculo en el Qhapaq Ñan"
	result.stars = stars
	result.medal = stars
	result.medal_label = {3: "¡Chakana de oro!", 2: "¡Chakana de plata!", 1: "¡Chakana de bronce!"}[clampi(stars, 1, 3)]
	result.progress = [&"right", &"right", &"fixed", &"right", &"right"]
	result.lines = ["Acertaste 4 de 5 al primer intento.", "Corregiste 1 en el repaso.", "Tiempo: 2 min 40 s.",
		"Terminaste con 3 de 3 vidas.", "¡Terminaste sin perder ningún nudo!", "En la lluvia atrapaste 14 nudos."]
	result.guide_line = "¡Tres estrellas! Respondiste como una persona sabia de los Andes."
	result.replay_label = "Otra vez"
	result.continue_label = "Seguir"
	add_child(LevelResults.new(result))
