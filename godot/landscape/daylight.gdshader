shader_type sky;

float hash(vec2 p) {
	vec3 v = fract(vec3(p.xyx)*0.1031);
	v += dot(v,v.yzx+33.33);
	return fract((v.x+v.y)*v.z);
}
float noise2(vec2 xy) {
	vec2 i=floor(xy),f=fract(xy);
	f=f*f*(3.0-2.0*f);
	return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float clouds(vec2 p) {
	mat2 turn=mat2(vec2(1.62,1.18),vec2(-1.18,1.62));
	float sum=0.0,w=0.52;
	for(int i=0;i<5;i++){
		sum+=w*noise2(p); p=turn*p+vec2(11.9,5.2); w*=0.5;
	}
	return sum;
}
void sky() {
	vec3 ray=EYEDIR;
	float up=max(ray.y,0.0);
	vec3 blue=mix(vec3(0.81,0.86,0.89),vec3(0.19,0.43,0.69),pow(up,0.48));
	vec2 p=ray.xz/(up+0.095)*1.48;
	float mass=clouds(p);
	float layer=smoothstep(0.445,0.635,mass)*smoothstep(0.0,0.09,up);
	float lit=clamp(0.59+3.1*(mass-clouds(p+vec2(-0.15,0.10))),0.0,1.0);
	vec3 cloud=mix(vec3(0.61,0.67,0.74),vec3(1.0,0.975,0.91),lit);
	vec3 color=mix(blue,cloud,layer);
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	COLOR=color;
#else
	COLOR=pow(color,vec3(2.2));
#endif
}
