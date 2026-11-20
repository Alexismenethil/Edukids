class_name MusicDirector
extends Node
## Música de fondo: un tema por momento del juego, con fundidos suaves al cambiar de pantalla. Todas
## las pistas son de Firage (CC BY 4.0, ver assets/audio/music/CREDITOS.md) y suenan sin modificar;
## cada una tiene su ganancia para que todas se oigan al mismo volumen (unos −16 LUFS).
##
##   title   portada, perfiles y personaje      «Dawn of a Brave New World»
##   map     mapa del capítulo                  «Wanderer»
##   stop    una parada y sus senderos          «Village of the Fox Mother»
##   chase   persecución de Atoq                «Expedition»
##   bridge  el puente del cañón                «Be Strong, Be Brave»
##   caiman  la laguna de Coco                  «By the Riverside»
##   final   desafío final (para concentrarse)  «The Friendly Kamu Tribe»
##   story   cortos de la historia              «Through the Llama Passage»

const FOLDER := "res://assets/audio/music/"
const TRACKS := {
	&"title": ["dawn_of_a_brave_new_world.mp3", -3.0],
	&"map": ["wanderer.mp3", -0.2],
	&"stop": ["village_of_the_fox_mother.mp3", -1.9],
	&"chase": ["expedition.mp3", -4.1],
	&"bridge": ["be_strong_be_brave.mp3", -4.6],
	&"caiman": ["by_the_riverside.mp3", -1.5],
	&"final": ["the_friendly_kamu_tribe.mp3", 1.9],
	&"story": ["through_the_llama_passage.ogg", 2.8],
}
const SILENT := -60.0

## Volumen general (dB): la mezcla del navegador lo baja mientras se piensa y lo sube en los menús.
var volume_db := 0.0:
	set(value):
		volume_db = value
		_apply()
var bus: StringName = &"Music"
var current: StringName = &""

var _players: Array[AudioStreamPlayer] = []
var _active: AudioStreamPlayer
var _previous: AudioStreamPlayer
var _gain := 0.0
var _previous_gain := 0.0
## Avance del fundido cruzado (0: suena el anterior; 1: solo el nuevo) y del agachado.
var _fade := 1.0
var _duck := 0.0
var _tween: Tween
var _duck_tween: Tween


func _ready() -> void:
	for i in 2:
		var player := AudioStreamPlayer.new()
		player.bus = bus
		player.volume_db = SILENT
		add_child(player)
		_players.append(player)


static func has_track(track: StringName) -> bool:
	return TRACKS.has(track) and ResourceLoader.exists(FOLDER + TRACKS[track][0])


## Cambia al tema `track` con un fundido cruzado. Si ya suena, sigue sin cortarse.
func play(track: StringName, seconds: float = 1.8) -> void:
	if track == current or not has_track(track):
		return
	current = track
	var stream: AudioStream = load(FOLDER + TRACKS[track][0])
	if stream is AudioStreamMP3:
		(stream as AudioStreamMP3).loop = true
	elif stream is AudioStreamOggVorbis:
		(stream as AudioStreamOggVorbis).loop = true
	if _previous and _previous != _active:
		_previous.stop()
	_previous = _active
	_previous_gain = _gain
	_active = _players[1] if _active == _players[0] else _players[0]
	_gain = float(TRACKS[track][1])
	_active.stream = stream
	_active.play()
	if _tween:
		_tween.kill()
	_fade = 0.0
	_apply()
	_tween = create_tween()
	_tween.tween_method(func(value: float) -> void:
		_fade = value
		_apply(), 0.0, 1.0, seconds).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_tween.tween_callback(func() -> void:
		if _previous and _previous != _active:
			_previous.stop()
		_previous = null)


## Baja la música un momento (por ejemplo, mientras suena el festejo) y la vuelve a subir.
func duck(amount_db: float = -10.0, hold: float = 2.0) -> void:
	if _duck_tween:
		_duck_tween.kill()
	_duck_tween = create_tween()
	_duck_tween.tween_method(_set_duck, _duck, amount_db, 0.25)
	_duck_tween.tween_interval(hold)
	_duck_tween.tween_method(_set_duck, amount_db, 0.0, 1.2).set_trans(Tween.TRANS_SINE)


func _set_duck(value: float) -> void:
	_duck = value
	_apply()


## Aplica el volumen general, la ganancia de cada pista y el fundido (en potencia, para que el cruce
## no tenga un hueco en el medio).
func _apply() -> void:
	if _active:
		_active.volume_db = _blend(volume_db + _gain + _duck, sin(_fade * PI * 0.5))
	if _previous and _previous != _active:
		_previous.volume_db = _blend(volume_db + _previous_gain + _duck, cos(_fade * PI * 0.5))


static func _blend(level_db: float, weight: float) -> float:
	return SILENT if weight <= 0.001 else maxf(SILENT, level_db + linear_to_db(weight))
