shader_type spatial;
render_mode cull_disabled;
varying vec3 blade_normal;
void vertex() {
	vec3 base = MODEL_MATRIX[3].xyz / 10.5;
	float gust = sin(dot(base.xz, vec2(0.18, 0.13)) + TIME * 1.4);
	VERTEX.x += max(VERTEX.y, 0.0) * max(VERTEX.y, 0.0) * gust * 0.16;
	blade_normal = normalize(MODELVIEW_NORMAL_MATRIX * NORMAL);
}
void fragment() {
	ALBEDO = COLOR.rgb;
	NORMAL = normalize(blade_normal);
	ROUGHNESS = 1.0;
	SPECULAR = 0.05;
}
