shader_type spatial;
render_mode cull_disabled;
uniform sampler2D diffuse_map : source_color, hint_default_white, filter_linear_mipmap_anisotropic;
uniform vec4 tint : source_color = vec4(1.0);
uniform bool vertex_tint = false;
uniform bool billboard = false;
uniform float cutout = 0.0;
uniform float roughness = 1.0;
uniform float specular = 0.5;
uniform vec2 transition;
varying flat float far_weight;

void vertex() {
	// Für beide Silhouetten und den Schattenpass zählt der Abstand zum selben Stamm.
	vec3 stem = MODEL_MATRIX[3].xyz;
	far_weight = smoothstep(transition.x, transition.y, distance(MAIN_CAM_INV_VIEW_MATRIX[3].xyz, stem));
	if ((billboard && far_weight <= 0.0) || (!billboard && far_weight >= 1.0)) {
		VERTEX = vec3(0.0);
	} else if (billboard) {
		vec3 right = normalize(vec3(MAIN_CAM_INV_VIEW_MATRIX[0].x, 0.0, MAIN_CAM_INV_VIEW_MATRIX[0].z));
		vec3 up = vec3(0.0, 1.0, 0.0);
		mat3 axes = mat3(right, up, cross(right, up));
		MODELVIEW_MATRIX = VIEW_MATRIX * mat4(vec4(right * length(MODEL_MATRIX[0].xyz), 0.0),
			vec4(up * length(MODEL_MATRIX[1].xyz), 0.0),
			vec4(axes[2] * length(MODEL_MATRIX[2].xyz), 0.0), vec4(stem, 1.0));
		MODELVIEW_NORMAL_MATRIX = mat3(VIEW_MATRIX) * axes;
	}
}

void fragment() {
	// Komplementäre Pixelmasken halten den Tiefenpuffer auch im Webrenderer nutzbar.
	vec4 bark_or_leaf = texture(diffuse_map, UV) * tint;
	float sample_value = fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(0.06711056, 0.00583715))));
	if (vertex_tint) { bark_or_leaf *= COLOR; }
	if (bark_or_leaf.a < cutout || (billboard ? sample_value >= far_weight : sample_value < far_weight)) { discard; }
	ALBEDO = bark_or_leaf.rgb;
	ROUGHNESS = roughness;
	SPECULAR = specular;
}
