class_name StepResponse
extends RefCounted
## Una pregunta lista para mostrarse. No incluye las respuestas correctas.
## `data` depende del tipo (ver StepBuilder); `unit` trae el estímulo de la unidad de lectura.

var attempt_id := ""
var question_id := ""
var type: StringName = &""
var prompt := ""
## Ruta de la imagen del enunciado, ya resuelta, o "".
var image := ""
var number := 0
var total := 0
var retry := false
var hint_available := false
var hint_offered := false
var progress: Array[StringName] = []
var unit := {}
var data := {}
## Banco de retos (RN-20): ronda del intento (desde 1), variante que tocó y cuántas tiene la ronda.
var round := 1
var variant := 0
var variants := 1
## Repaso con el reto gemelo (otra variante de la ronda fallada).
var twin := false
