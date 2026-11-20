class_name SeededRandom
extends RefCounted
## Azar reproducible a partir de un texto, por ejemplo el id de un intento: la misma semilla da
## siempre la misma secuencia, en cualquier tablet y en cualquier versión del motor. Así un intento
## se rehace al continuar (RF-14) con el mismo sorteo de retos.
##
## La semilla se resume con FNV-1a de 32 bits y la secuencia sale de xorshift32: solo sumas,
## multiplicaciones pequeñas, desplazamientos y xor de enteros, sin el azar del motor.

const _MASK := 0xFFFFFFFF
const _FNV_OFFSET := 2166136261
const _FNV_PRIME := 16777619
## Estado de reserva si el resumen diera 0 (xorshift no sale nunca de 0).
const _FALLBACK := 0x9E3779B9

var _state := _FALLBACK


static func from_text(text: String) -> SeededRandom:
	var random := SeededRandom.new()
	var digest := _FNV_OFFSET
	for byte in text.to_utf8_buffer():
		digest = ((digest ^ byte) * _FNV_PRIME) & _MASK
	random._state = digest if digest != 0 else _FALLBACK
	# Unas vueltas en vacío: semillas casi iguales («intento-1», «intento-2») no empiezan parecido.
	for i in 6:
		random.next_raw()
	return random


## Siguiente número de 32 bits, sin signo.
func next_raw() -> int:
	var x := _state
	x ^= (x << 13) & _MASK
	x ^= x >> 17
	x ^= (x << 5) & _MASK
	_state = x & _MASK
	return _state


## Entero entre from_inclusive y to_inclusive.
func next_int(from_inclusive: int, to_inclusive: int) -> int:
	if to_inclusive <= from_inclusive:
		return from_inclusive
	return from_inclusive + next_raw() % (to_inclusive - from_inclusive + 1)


## Copia desordenada de la lista (Fisher-Yates).
func shuffled(list: Array) -> Array:
	var copy := list.duplicate()
	for index in range(copy.size() - 1, 0, -1):
		var other := next_int(0, index)
		var held: Variant = copy[index]
		copy[index] = copy[other]
		copy[other] = held
	return copy
