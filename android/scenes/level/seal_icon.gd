class_name SealIcon
extends Control
## Sello de un reto del sorteo (banco de retos): un símbolo andino dentro de un círculo, para que
## cada estudiante sepa qué variante le tocó y la compare con su compañero («¡a mí me tocó Killa!»).
## Se dibuja con formas vectoriales, sin imágenes: Inti (sol), Killa (luna), Chakana (cruz andina),
## Tika (flor), Chaska (estrella) y Sara (maíz).

const COLORS := {
	&"inti": [Color("#F2B632"), Color("#B8741A")],
	&"killa": [Color("#B9B2EE"), Color("#5D4FA8")],
	&"chakana": [Color("#22AEB2"), Color("#126E72")],
	&"tika": [Color("#E25A9B"), Color("#9C1F5C")],
	&"chaska": [Color("#F28C28"), Color("#A9520F")],
	&"sara": [Color("#F5CF3B"), Color("#9C7A0E")],
}
const OUTLINE := Color("#3A2418")
const PAPER := Color("#FFF8EC")

@export var seal: StringName = &"inti":
	set(value):
		seal = value
		queue_redraw()
## Fondo de papel con el borde del color del sello; sin él, solo el símbolo.
@export var badge := true
## Brillo del sello al revelarse (0 a 1).
var glow := 0.0:
	set(value):
		glow = value
		queue_redraw()


func _init(seal_id: StringName = &"inti", diameter: float = 64.0, with_badge: bool = true) -> void:
	seal = seal_id
	badge = with_badge
	custom_minimum_size = Vector2(diameter, diameter)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


static func colors_of(seal_id: StringName) -> Array:
	return COLORS.get(seal_id, COLORS[&"inti"])


func _draw() -> void:
	var center := size * 0.5
	var radius := minf(size.x, size.y) * 0.5
	var tones: Array = colors_of(seal)
	if glow > 0.0:
		draw_circle(center, radius * (1.0 + 0.25 * glow), Color(1.0, 0.95, 0.7, 0.35 * glow))
	if badge:
		draw_circle(center + Vector2(0, radius * 0.06), radius, Color(0.16, 0.1, 0.06, 0.22))
		draw_circle(center, radius, tones[1])
		draw_circle(center, radius * 0.86, PAPER)
		draw_arc(center, radius * 0.74, PI * 1.1, PI * 1.6, 12, Color(1, 1, 1, 0.9), radius * 0.06, true)
	var r := radius * (0.62 if badge else 0.95)
	match seal:
		&"killa":
			_moon(center, r, tones)
		&"chakana":
			_chakana(center, r, tones)
		&"tika":
			_flower(center, r, tones)
		&"chaska":
			_star(center, r, tones)
		&"sara":
			_corn(center, r, tones)
		_:
			_sun(center, r, tones)


func _sun(c: Vector2, r: float, tones: Array) -> void:
	for i in 12:
		var angle := TAU * i / 12.0 - PI * 0.5
		var length := r * (1.0 if i % 2 == 0 else 0.8)
		var tip := c + Vector2.from_angle(angle) * length
		var left := c + Vector2.from_angle(angle - 0.2) * r * 0.55
		var right := c + Vector2.from_angle(angle + 0.2) * r * 0.55
		_shape(PackedVector2Array([left, tip, right]), tones[0], r * 0.07)
	draw_circle(c, r * 0.6, OUTLINE)
	draw_circle(c, r * 0.54, tones[0])
	draw_circle(c, r * 0.36, tones[0].lightened(0.25))
	draw_circle(c + Vector2(-r * 0.18, -r * 0.18), r * 0.1, Color(1, 1, 1, 0.75))


func _moon(c: Vector2, r: float, tones: Array) -> void:
	var outer := _circle(c, r, 32)
	var bite := _circle(c + Vector2(r * 0.55, -r * 0.2), r * 0.84, 32)
	# El círculo mordido se sale del contorno: el resultado es una sola media luna, sin huecos.
	for crescent in Geometry2D.clip_polygons(outer, bite):
		_shape(crescent, tones[0], r * 0.08)
	draw_circle(c + Vector2(-r * 0.55, -r * 0.05), r * 0.09, Color(1, 1, 1, 0.8))
	draw_circle(c + Vector2(-r * 0.35, r * 0.45), r * 0.06, Color(1, 1, 1, 0.55))


static func _circle(c: Vector2, r: float, steps: int) -> PackedVector2Array:
	var points := PackedVector2Array()
	for i in steps:
		points.append(c + Vector2.from_angle(TAU * i / steps) * r)
	return points


func _chakana(c: Vector2, r: float, tones: Array) -> void:
	var u := r / 3.0
	var grid := [Vector2(-1, -3), Vector2(1, -3), Vector2(1, -2), Vector2(2, -2), Vector2(2, -1), Vector2(3, -1),
		Vector2(3, 1), Vector2(2, 1), Vector2(2, 2), Vector2(1, 2), Vector2(1, 3), Vector2(-1, 3), Vector2(-1, 2),
		Vector2(-2, 2), Vector2(-2, 1), Vector2(-3, 1), Vector2(-3, -1), Vector2(-2, -1), Vector2(-2, -2), Vector2(-1, -2)]
	var points := PackedVector2Array()
	for p: Vector2 in grid:
		points.append(c + p * u)
	_shape(points, tones[0], r * 0.08)
	draw_circle(c, u * 0.95, OUTLINE)
	draw_circle(c, u * 0.8, PAPER)
	draw_line(c + Vector2(-1.6, -2.4) * u, c + Vector2(-0.4, -2.4) * u, Color(1, 1, 1, 0.7), u * 0.3, true)


func _flower(c: Vector2, r: float, tones: Array) -> void:
	for i in 6:
		var angle := TAU * i / 6.0 - PI * 0.5
		var petal := PackedVector2Array()
		var tip := c + Vector2.from_angle(angle) * r
		for j in 13:
			var t := float(j) / 12.0 * TAU
			var local := Vector2(cos(t) * r * 0.5, sin(t) * r * 0.27)
			petal.append(c + Vector2.from_angle(angle) * r * 0.5 + local.rotated(angle))
		_shape(petal, tones[0] if i % 2 == 0 else tones[0].lightened(0.15), r * 0.07)
		draw_circle(tip.lerp(c, 0.35), r * 0.06, Color(1, 1, 1, 0.45))
	draw_circle(c, r * 0.3, OUTLINE)
	draw_circle(c, r * 0.24, Color("#F7C948"))
	draw_circle(c + Vector2(-r * 0.07, -r * 0.07), r * 0.07, Color(1, 1, 1, 0.8))


func _star(c: Vector2, r: float, tones: Array) -> void:
	var points := PackedVector2Array()
	for i in 16:
		var angle := TAU * i / 16.0 - PI * 0.5
		points.append(c + Vector2.from_angle(angle) * (r if i % 2 == 0 else r * 0.5))
	_shape(points, tones[0], r * 0.08)
	draw_circle(c, r * 0.22, tones[0].lightened(0.35))
	draw_circle(c + Vector2(-r * 0.06, -r * 0.08), r * 0.08, Color(1, 1, 1, 0.85))


func _corn(c: Vector2, r: float, tones: Array) -> void:
	var husk := Color("#5FAF4B")
	for side in [-1.0, 1.0]:
		var leaf := PackedVector2Array([c + Vector2(0, r * 0.95), c + Vector2(side * r * 0.75, r * 0.2),
			c + Vector2(side * r * 0.55, -r * 0.35), c + Vector2(side * r * 0.15, r * 0.25)])
		_shape(leaf, husk, r * 0.07)
	var cob := PackedVector2Array()
	for i in 25:
		var t := float(i) / 24.0 * TAU
		cob.append(c + Vector2(cos(t) * r * 0.36, sin(t) * r * 0.85 - r * 0.12))
	_shape(cob, tones[0], r * 0.08)
	for row in 5:
		for col in 3:
			var p := c + Vector2((col - 1) * r * 0.2, (row - 2.4) * r * 0.27)
			if (p - c - Vector2(0, -r * 0.12)).length() < r * 0.7:
				draw_circle(p, r * 0.07, tones[0].darkened(0.12))
	draw_line(c + Vector2(-r * 0.16, -r * 0.7), c + Vector2(-r * 0.2, -r * 0.1), Color(1, 1, 1, 0.7), r * 0.08, true)


## Forma rellena con contorno de caricatura.
func _shape(points: PackedVector2Array, fill: Color, line: float) -> void:
	if points.size() < 3:
		return
	draw_colored_polygon(points, fill)
	var loop := points.duplicate()
	loop.append(points[0])
	draw_polyline(loop, OUTLINE, maxf(1.5, line), true)
