class_name StepViewModel
extends RefCounted
## Una pregunta lista para la vista. `type` dice qué actividad mostrar y `data` trae lo que
## esa actividad necesita (opciones, afirmaciones, elementos, columnas, texto con espacios o teclado).

var question_id := ""
var type := ""
var prompt := ""
var image := ""
var counter := ""
var retry := false
var retry_label := ""
var tip := ""
var hint_available := false
var hint_label := ""
var check_label := ""
## Lo que dice el guía al ofrecer una pista (RF-26); vacío si no la ofrece.
var offer_text := ""
var progress: Array[StringName] = []
var index := 0
## Estímulo de la unidad de lectura (título, párrafos o tabla); vacío si no hay.
var unit := {}
var data := {}
var area: AreaViewModel
## Textos de las actividades: «Verdadero», «Falso», «Palabras», etc.
var labels := {}
## Desafío final: sin pista y con «Guardar respuesta».
var final := false
## La vista la marca cuando la tarjeta es más baja (hay escena de mecánica arriba).
var short := false
## Banco de retos (RN-20): sello de la variante que tocó («inti», «killa»…), su nombre y la
## etiqueta «Reto 2 · Killa». Vacíos si el nivel no tiene sorteo.
var seal: StringName = &""
var seal_name := ""
var round_label := ""
var round_number := 1
## Repaso con el reto gemelo y su cinta («¡Reto gemelo!»).
var twin := false
var twin_label := ""
## Las opciones caben en objetos del mundo (piedras, frutas, tablas): selección única, de 2 a 4
## opciones cortas y sin imágenes. La escena de la mecánica puede mostrarlas ahí.
var world_choice := false
## Qué tocar en el mundo: «Toca el nudo con la respuesta correcta», según la mecánica.
var world_tip := ""
