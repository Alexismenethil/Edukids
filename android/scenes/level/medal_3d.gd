class_name Medal3D
extends SubViewportContainer
## Medalla en 3D de los resultados: una chakana de metal con una gema turquesa al centro, que entra
## girando y luego se mece mostrando sus caras y sus cantos con la luz. Es de oro con tres
## estrellas, de plata con dos y de bronce con una. La malla se arma con código (la cruz andina
## extruida), sin modelos externos, y se dibuja en su propio SubViewport con fondo transparente.

const METALS := {
	3: [Color("#F2C14E"), Color("#FFE9A8")],
	2: [Color("#C9D2DC"), Color("#FFFFFF")],
	1: [Color("#CD8A4E"), Color("#F6C79A")],
}
## Contorno de la chakana en una grilla de 6 × 6 (escalones de una unidad).
const OUTLINE := [Vector2(-1, -3), Vector2(1, -3), Vector2(1, -2), Vector2(2, -2), Vector2(2, -1), Vector2(3, -1),
	Vector2(3, 1), Vector2(2, 1), Vector2(2, 2), Vector2(1, 2), Vector2(1, 3), Vector2(-1, 3), Vector2(-1, 2),
	Vector2(-2, 2), Vector2(-2, 1), Vector2(-3, 1), Vector2(-3, -1), Vector2(-2, -1), Vector2(-2, -2), Vector2(-1, -2)]
const UNIT := 0.3
const THICKNESS := 0.2

var tier := 3
var _pivot: Node3D
var _time := 0.0
var _spin := 14.0


func _init(stars: int = 3, side: float = 170.0) -> void:
	tier = clampi(stars, 1, 3)
	custom_minimum_size = Vector2(side, side)
	stretch = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _ready() -> void:
	var viewport := SubViewport.new()
	viewport.transparent_bg = true
	viewport.own_world_3d = true
	viewport.msaa_3d = Viewport.MSAA_4X
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(viewport)
	var environment := Environment.new()
	environment.background_mode = Environment.BG_CLEAR_COLOR
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color("#FFF1DA")
	environment.ambient_light_energy = 0.55
	var world := WorldEnvironment.new()
	world.environment = environment
	viewport.add_child(world)
	var camera := Camera3D.new()
	camera.position = Vector3(0, 0, 4.2)
	camera.fov = 32.0
	viewport.add_child(camera)
	var key := DirectionalLight3D.new()
	key.rotation_degrees = Vector3(-35, 28, 0)
	key.light_energy = 1.25
	key.light_color = Color("#FFF6E8")
	viewport.add_child(key)
	var rim := OmniLight3D.new()
	rim.position = Vector3(-1.6, 1.4, 1.6)
	rim.omni_range = 6.0
	rim.light_energy = 1.6
	rim.light_color = Color("#FFE2B0")
	viewport.add_child(rim)
	_pivot = Node3D.new()
	viewport.add_child(_pivot)
	var metal: Array = METALS[tier]
	var body := MeshInstance3D.new()
	body.mesh = _chakana_mesh()
	body.material_override = _metal(metal[0], 0.55, 0.3)
	_pivot.add_child(body)
	# Gema turquesa al centro, por las dos caras.
	var gem := MeshInstance3D.new()
	var cylinder := CylinderMesh.new()
	cylinder.top_radius = UNIT * 0.95
	cylinder.bottom_radius = UNIT * 0.95
	cylinder.height = THICKNESS * 2.0 + 0.08
	cylinder.radial_segments = 32
	gem.mesh = cylinder
	gem.rotation_degrees = Vector3(90, 0, 0)
	var stone := _metal(Color("#22AEB2"), 0.1, 0.15)
	stone.emission_enabled = true
	stone.emission = Color("#0E6F72")
	stone.emission_energy_multiplier = 0.35
	gem.material_override = stone
	_pivot.add_child(gem)
	# Un aro fino alrededor de la gema, del metal más claro.
	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = UNIT * 0.95
	torus.outer_radius = UNIT * 1.2
	torus.rings = 32
	ring.mesh = torus
	ring.rotation_degrees = Vector3(90, 0, 0)
	ring.material_override = _metal(metal[1], 0.5, 0.25)
	_pivot.add_child(ring)
	_pivot.scale = Vector3.ONE * 0.01


func _metal(color: Color, metallic: float, roughness: float) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.metallic = metallic
	material.roughness = roughness
	material.metallic_specular = 0.8
	# Las normales van explícitas; sin descarte de caras, la malla se ve igual desde cualquier lado.
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	return material


func _process(delta: float) -> void:
	if _pivot == null:
		return
	_time += delta
	# Entra girando rápido y frena hasta mecerse suave.
	_spin = lerpf(_spin, 0.0, minf(1.0, delta * 1.6))
	var settle := minf(1.0, _time / 0.7)
	var grow := 1.0 + (1.70158 + 1.0) * pow(settle - 1.0, 3.0) + 1.70158 * pow(settle - 1.0, 2.0)
	_pivot.scale = Vector3.ONE * maxf(0.01, grow)
	_pivot.rotation.y = fmod(_pivot.rotation.y + _spin * delta, TAU) if _spin > 0.4 \
		else lerp_angle(_pivot.rotation.y, sin(_time * 1.3) * 0.55, minf(1.0, delta * 3.0))
	_pivot.rotation.x = sin(_time * 0.9) * 0.12


## La cruz andina extruida: cara de adelante, cara de atrás y los cantos de cada escalón.
func _chakana_mesh() -> ArrayMesh:
	var outline := PackedVector2Array()
	for point: Vector2 in OUTLINE:
		outline.append(point * UNIT)
	var triangles := Geometry2D.triangulate_polygon(outline)
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	for side in [1.0, -1.0]:
		var normal := Vector3(0, 0, side)
		for index in range(0, triangles.size(), 3):
			var corners := [triangles[index], triangles[index + 1], triangles[index + 2]]
			if side < 0.0:
				corners.reverse()
			for corner: int in corners:
				tool.set_normal(normal)
				var p := outline[corner]
				tool.add_vertex(Vector3(p.x, -p.y, THICKNESS * side))
	# El contorno va en sentido horario en la pantalla: (y, −x) del borde apunta hacia afuera.
	for index in outline.size():
		var a := outline[index]
		var b := outline[(index + 1) % outline.size()]
		var edge := b - a
		var out := Vector2(edge.y, -edge.x).normalized()
		var normal := Vector3(out.x, -out.y, 0)
		var quad := [Vector3(a.x, -a.y, THICKNESS), Vector3(b.x, -b.y, THICKNESS), Vector3(b.x, -b.y, -THICKNESS),
			Vector3(a.x, -a.y, -THICKNESS)]
		for corner: int in [0, 1, 2, 0, 2, 3]:
			tool.set_normal(normal)
			tool.add_vertex(quad[corner])
	return tool.commit()
