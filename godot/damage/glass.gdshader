shader_type spatial;
render_mode cull_disabled;
#include "res://damage/crumple.gdshaderinc"
void fragment() {
	vec4 base = texture(livery, UV) * paint;
	ALBEDO = base.rgb;
	ALPHA = base.a;
	ROUGHNESS = roughness;
	SPECULAR = specular;
}
