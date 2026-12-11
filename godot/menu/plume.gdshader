shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform sampler2D turbulence : repeat_enable, filter_linear_mipmap;
varying flat vec3 variation;

void vertex() {
	float size = length(MODEL_MATRIX[0].xyz);
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
	VERTEX *= size;
	variation = INSTANCE_CUSTOM.rgb;
}

void fragment() {
	vec2 p = UV - 0.5;
	float a = variation.x * 6.283;
	vec2 q = mat2(vec2(cos(a),sin(a)),vec2(-sin(a),cos(a))) * p;
	vec2 seed = variation.xy * 5.0;
	float swirl = texture(turbulence, q*0.90+seed).r;
	float grain = texture(turbulence, q*2.35+seed+swirl*0.17).r;
	float rim = length(p) + 0.37*(swirl-0.5) + 0.085*(grain-0.5);
	float body = 1.0-smoothstep(0.13,0.49,rim);
	vec3 clay = mix(vec3(0.40,0.32,0.25),vec3(0.92,0.84,0.70),
		clamp(0.06+0.48*(1.0-UV.y)+0.68*swirl+0.14*variation.z,0.0,1.0));
	ALBEDO = OUTPUT_IS_SRGB ? clay : pow(clay,vec3(2.2));
	ALPHA = COLOR.a * body * smoothstep(0.17,0.76,0.64*swirl+0.36*grain);
}
