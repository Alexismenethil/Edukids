shader_type canvas_item;
// Agua en estilo limpio, con profundidad: degradado del borde a lo hondo, líneas de corriente que
// se juntan hacia el horizonte (perspectiva), el reflejo del paisaje que tiembla con las olas,
// destellos del sol y ondas que se abren donde algo cae al agua.
// `flow` > 0 hace correr las líneas (río); cerca de 0 las deja casi quietas (laguna).

uniform vec4 rect = vec4(0.0, 0.0, 1280.0, 200.0);
uniform vec4 shallow : source_color = vec4(0.42, 0.80, 0.90, 1.0);
uniform vec4 deep : source_color = vec4(0.16, 0.52, 0.72, 1.0);
uniform vec4 foam : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform float flow = 60.0;
uniform float rows = 0.11;
uniform float depth_span = 160.0;
uniform float scroll = 0.0;
uniform float opacity = 1.0;
// Reflejo del paisaje de arriba (0: nada; 1: espejo). Un río agitado refleja menos.
uniform float reflection = 0.42;
// Destellos del sol sobre el agua.
uniform float glints = 1.0;
// Reloj del mundo y ondas: x, y (en el mundo), inicio y fuerza. Las de fuerza 0 no se ven.
uniform float now = 0.0;
uniform vec4 ripples[8];
uniform sampler2D screen_texture : hint_screen_texture, filter_linear_mipmap;

float hash(float n) {
	return fract(sin(n * 12.9898) * 43758.5453);
}

float hash2(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void fragment() {
	vec2 v = rect.xy + UV * rect.zw;
	float below = v.y - rect.y;
	float depth = clamp(below / depth_span, 0.0, 1.0);
	// Cerca del horizonte (arriba de la banda) todo se ve más chico: las filas se juntan.
	float near = clamp(below / max(1.0, rect.w), 0.0, 1.0);
	float squeeze = mix(2.4, 0.9, sqrt(near));
	vec3 color = mix(shallow.rgb, deep.rgb, depth);

	// Ondas que se abren desde donde algo cayó al agua (se ven más anchas que altas: perspectiva).
	float ring_light = 0.0;
	vec2 wobble = vec2(0.0);
	for (int i = 0; i < 8; i++) {
		vec4 r = ripples[i];
		if (r.w <= 0.0) {
			continue;
		}
		float age = now - r.z;
		if (age < 0.0 || age > 2.6) {
			continue;
		}
		vec2 d = (v - r.xy) * vec2(1.0, 2.6);
		float dist = length(d);
		float radius = age * 150.0;
		float fade = r.w * exp(-age * 1.6) * smoothstep(0.0, 0.15, age);
		float wave = sin((dist - radius) * 0.14) * exp(-abs(dist - radius) / 26.0);
		ring_light += max(0.0, wave) * fade;
		wobble += normalize(d + vec2(0.001)) * wave * fade * 0.004;
	}

	// Líneas de corriente.
	float row_scale = rows * squeeze;
	float row = floor(v.y * row_scale);
	float seed = hash(row);
	float within = fract(v.y * row_scale);
	float x = v.x + scroll + now * flow * (0.6 + seed * 0.8);
	float streak = sin(x * (0.012 + seed * 0.02) * squeeze + seed * 37.0 + sin(now * 0.7 + seed * 6.0) * 1.5);
	float band = smoothstep(0.40, 0.47, within) * smoothstep(0.62, 0.55, within);
	float lines = band * smoothstep(0.55, 0.72, streak);

	// Reflejo: lo que está sobre la orilla, dado vuelta y temblando con las olas.
	if (reflection > 0.0) {
		float per_unit = dFdy(SCREEN_UV.y) / max(0.00001, dFdy(UV.y));
		float line_y = SCREEN_UV.y - UV.y * per_unit;
		float mirrored = line_y - (SCREEN_UV.y - line_y) * 0.9;
		float ripple_x = sin(v.y * 0.09 * squeeze + now * 2.1) * 0.0035 + sin(v.y * 0.031 - now * 1.3) * 0.002;
		vec2 at = vec2(SCREEN_UV.x + ripple_x + wobble.x, mirrored + wobble.y);
		float inside = step(0.0, at.y) * step(at.x, 1.0) * step(0.0, at.x);
		vec3 mirror = textureLod(screen_texture, clamp(at, vec2(0.001), vec2(0.999)), 0.0).rgb;
		// Más reflejo lejos (cerca del horizonte), menos cerca de la cámara; teñido del agua.
		float amount = reflection * mix(0.95, 0.25, depth) * inside;
		color = mix(color, mix(mirror, color, 0.35), amount);
	}

	color = mix(color, foam.rgb, lines * 0.55 * (1.0 - depth * 0.6));
	color += foam.rgb * ring_light * 0.55;

	// Destellos del sol: puntitos que titilan, más cerca del horizonte.
	if (glints > 0.0) {
		vec2 cell = floor(vec2((v.x + scroll * 0.5) * 0.045 * squeeze, v.y * 0.16 * squeeze));
		float twinkle = hash2(cell + floor(now * 1.7 + hash2(cell) * 4.0));
		vec2 local = fract(vec2((v.x + scroll * 0.5) * 0.045 * squeeze, v.y * 0.16 * squeeze)) - 0.5;
		float spot = smoothstep(0.22, 0.0, length(local * vec2(1.0, 2.2)));
		color += vec3(1.0, 0.98, 0.9) * step(0.965, twinkle) * spot * glints * (1.0 - depth * 0.7) * 0.85;
	}

	float edge = smoothstep(7.0, 1.0, below);
	color = mix(color, foam.rgb, edge * 0.55);
	COLOR = vec4(color, opacity);
}
