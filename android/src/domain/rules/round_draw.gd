class_name RoundDraw
extends RefCounted
## Sorteo del banco de retos de un nivel (RN-20). Un nivel es una fila de rondas; cada ronda
## tiene una o más variantes del mismo reto (ítems con el mismo `round`). En cada intento:
##
## - Si el nivel pide menos rondas que las que tiene (`draw`), se sortean cuáles se juegan y se
##   respeta el orden del archivo, que va de lo más fácil a lo más difícil.
## - En cada ronda se sortea una variante. Si el estudiante ya jugó una en su intento anterior, se
##   prefieren las otras: la revancha trae retos nuevos.
## - Si falla una pregunta, en el repaso le toca su reto gemelo: otra variante de la misma ronda.
##
## Todo sale de la semilla (el id del intento), así el mismo intento se rehace igual al continuar.

## Ronda que se juega en un intento: su posición en el nivel y la variante que tocó.
const ROUND := "round"
const VARIANT := "variant"


## Rondas y variantes de un intento, en el orden en que se juegan. `played_before` tiene los ids
## de los ítems que el estudiante respondió en su intento anterior de este nivel.
static func plan(rounds: Array, draw_count: int, seed_text: String,
		played_before: Dictionary = {}) -> Array[Dictionary]:
	var random := SeededRandom.from_text(seed_text)
	var chosen: Array = range(rounds.size())
	if draw_count > 0 and draw_count < rounds.size():
		chosen = random.shuffled(chosen).slice(0, draw_count)
		chosen.sort()
	var result: Array[Dictionary] = []
	for index: int in chosen:
		var variants: Array = rounds[index]
		var fresh: Array[int] = []
		for variant in variants.size():
			if not played_before.has((variants[variant] as Item).id):
				fresh.append(variant)
		if fresh.is_empty():
			fresh.assign(range(variants.size()))
		result.append({ROUND: index, VARIANT: fresh[random.next_int(0, fresh.size() - 1)]})
	return result


## Variante gemela para el repaso de una ronda fallada: otra distinta de la que se jugó, si la
## ronda tiene más de una; si no, la misma.
static func twin(variant_count: int, played: int, seed_text: String, round_index: int) -> int:
	if variant_count <= 1:
		return played
	var random := SeededRandom.from_text("%s#gemelo#%d" % [seed_text, round_index])
	var other := random.next_int(0, variant_count - 2)
	return other + 1 if other >= played else other
