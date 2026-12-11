shader_type spatial;
render_mode cull_disabled;
uniform sampler2D sprays : source_color, repeat_disable, filter_linear_mipmap_anisotropic;
varying float reach;
varying float shade;
varying vec3 shading_normal;
void vertex() {
	vec3 base = MODEL_MATRIX[3].xyz/10.5;
	reach = 1.0-UV.y;
	shade=0.76+0.13*sin(base.x*1.18+base.z*0.41);
	float gust = sin(dot(base.xz,vec2(0.17,0.23))+TIME*0.9);
	VERTEX.x += 0.024*gust*reach*reach;
	shading_normal = normalize((VIEW_MATRIX*vec4(normalize(vec3(0.0,1.0,0.22)),0)).xyz);
}
void fragment() {
	vec4 leaf=texture(sprays,UV);
	ALBEDO=leaf.rgb*shade*mix(0.56,0.96,smoothstep(0.02,0.74,reach));
	ALPHA=leaf.a;
	ALPHA_SCISSOR_THRESHOLD=0.36;
	NORMAL=shading_normal;
	ROUGHNESS=0.97;
	SPECULAR=0.07;
}
