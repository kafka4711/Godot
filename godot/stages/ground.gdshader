shader_type spatial;
uniform int band = 0;
uniform bool alpine = false;
uniform bool asphalt = false;
varying vec3 p;
varying float slope;
float hash(vec2 xy) {
	vec3 v = fract(vec3(xy.xyx)*0.1031);
	v += dot(v,v.yzx+33.33);
	return fract((v.x+v.y)*v.z);
}
float noise2(vec2 xy) {
	vec2 i=floor(xy), f=fract(xy);
	f=f*f*(3.0-2.0*f);
	return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void vertex() {
	p=VERTEX/10.5;
	slope=1.0-NORMAL.y;
}
void fragment() {
	vec2 uv=p.xz;
	float broad=noise2(uv*0.015), mid=noise2(uv*0.27);
	float grit=noise2(uv*17.0);
	float detail=grit*(1.0-smoothstep(0.055,0.28,length(fwidth(uv))));
	vec3 col;
	if (band==2) {
		col=asphalt ? vec3(0.19,0.20,0.20) : vec3(0.56,0.44,0.34);
		float lateral=abs(UV.x-0.18*sin(UV.y*0.042));
		float tracks=1.0-smoothstep(0.13,0.51,abs(lateral-0.82));
		col=mix(col,col*(asphalt ? 0.89 : 0.78),tracks*(0.6+0.4*mid));
		col*=0.80+0.12*broad+0.12*mid+0.16*detail;
	} else if (band==1) {
		col=vec3(0.52,0.44,0.33)*(0.80+0.18*mid+0.15*detail);
	} else {
		vec3 low=alpine ? vec3(0.23,0.34,0.22) : vec3(0.55,0.49,0.28);
		vec3 high=alpine ? vec3(0.52,0.47,0.43) : vec3(0.69,0.58,0.36);
		float rock=alpine ? smoothstep(3350.,3680.,p.y+130.*broad) : broad;
		col=mix(low,high,clamp(rock+slope*1.1,0.,1.))*(0.66+0.32*broad+0.21*mid+0.12*detail);
	}
	ALBEDO=OUTPUT_IS_SRGB ? col : pow(col,vec3(2.2));
	ROUGHNESS=clamp(0.76+0.14*mid+0.08*grit,0.,1.);
	NORMAL=normalize(NORMAL+vec3(dFdx(detail),dFdy(detail),0.)*0.14);
}
