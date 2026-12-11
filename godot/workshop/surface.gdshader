shader_type spatial;

// Koordinaten in Werkstattmetern halten die Körnung über alle Bauteile gleich groß.
uniform vec4 pigment : source_color;
uniform float metal = 0.0;
uniform float rough = 0.7;
uniform int finish = 0;
varying vec3 p;
varying vec3 n;

float hash(vec3 v) {
	v = fract(v * 0.31831 + vec3(0.13, 0.41, 0.79));
	v *= 19.0;
	return fract((v.x + v.y) * v.z * (v.x + v.z));
}

float noise3(vec3 v) {
	vec3 i = floor(v), f = fract(v);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
		mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
		mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
		mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);
}

void vertex() {
	p = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz / 10.5;
	n = normalize(MODEL_NORMAL_MATRIX * NORMAL);
}

void fragment() {
	float grain = noise3(p * 57.0);
	float stain = noise3(p * 0.75) + 0.4 * noise3(p * 6.0);
	float pattern = 0.0;
	if (finish == 1) {
		// Gesägte Betonfugen.
		vec2 seam = abs(fract(p.xz / 2.5 + 0.5) - 0.5);
		pattern = 1.0 - smoothstep(0.001, max(fwidth(p.x),fwidth(p.z))/2.5+0.003,min(seam.x,seam.y));
	} else if (finish == 2) {
		// Versetzter Verband der gestrichenen Betonsteine.
		float x = abs(n.x) > abs(n.z) ? p.z : p.x;
		vec2 joint = abs(fract(vec2(x/0.55 + floor(p.y/0.24)*0.5,p.y/0.24)+0.5)-0.5);
		pattern = 1.0-smoothstep(0.004,0.038,min(joint.x,joint.y));
	} else if (finish == 3) {
		grain = noise3(p * vec3(1.7,18.0,87.0));
	}
	float relief = grain * 0.13 - pattern * 0.45;
	ALBEDO = pigment.rgb * (0.78 + 0.24*stain + 0.15*grain - 0.35*pattern);
	ROUGHNESS = clamp(rough + 0.12*(grain-0.5) + 0.09*pattern,0.08,1.0);
	METALLIC = metal;
	vec3 dx = dFdx(VERTEX), dy = dFdy(VERTEX);
	vec3 a = cross(dy,NORMAL), b = cross(NORMAL,dx);
	float det = dot(dx,a);
	NORMAL = normalize(abs(det)*NORMAL-sign(det)*0.018*(dFdx(relief)*a+dFdy(relief)*b));
}
