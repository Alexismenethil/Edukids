class_name ChapterMapViewModel
extends RefCounted
## Mapa del capítulo: saludo, estrellas reunidas y paradas en el orden del camino.

var chapter_name := ""
var chapter_title := ""
var greeting := ""
var stars_label := ""
var guide_line := ""
var look: AvatarLookViewModel
var edit_label := ""
var story_label := ""
var exit_label := ""
var stops: Array[StopPinViewModel] = []
## La pizarra «Retos de tu profe»: null si el docente no habilitó retos para la sección (RN-15).
var challenges: StopPinViewModel
var challenge_count := 0
var challenge_label := ""
## Parada donde está el avatar.
var current := 0
