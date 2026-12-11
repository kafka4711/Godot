extends RefCounted
## Lokale Maße der vier animierten Teile entsprechen den Drehpunkten im Streckenexport.

static func section(s,offset,profile):
	var segments = 10
	for row in range(profile.size()-1):
		for j in segments:
			var a = TAU*j/segments
			var b = TAU*(j+1)/segments
			for corner in [[row,a],[row,b],[row+1,a],[row,b],[row+1,b],[row+1,a]]:
				var ring = profile[corner[0]]
				var az = corner[1]
				var pos = Vector3(ring[3]+ring[1]*cos(az),ring[0],ring[2]*sin(az))
				s.set_normal(Vector3(cos(az),0.17,sin(az)).normalized())
				s.set_color(Color(ring[4]))
				s.add_vertex(offset+pos)

static func mesh_for(part):
	var s = SurfaceTool.new()
	s.begin(Mesh.PRIMITIVE_TRIANGLES)
	match part:
		"legsMesh":
			for side in [-1,1]:
				section(s,Vector3(0,0,side*1.10),[
					[0.0,1.52,0.82,0.36,"505455"],[0.75,1.44,0.80,0.3,"535759"],
					[1.1,0.79,0.78,-0.1,"90969a"],[4.4,0.85,0.82,0.18,"a2a5a4"],
					[7.7,1.11,0.98,-0.02,"babbb6"],[9.2,1.15,0.99,-0.09,"a2a2a0"]])
		"torsoMesh":
			section(s,Vector3.ZERO,[[8.4,1.35,1.95,0,"747676"],[8.9,1.56,2.13,0,"909598"],
				[10.4,1.47,2.18,-0.12,"b7bcbb"],[13.7,1.66,2.45,0.07,"c9ccca"],
				[15.0,1.37,2.53,0,"b9bdbe"],[15.7,0.95,1.18,0,"939a9c"],[16.0,0.77,0.87,0,"797f80"]])
		"headMesh":
			section(s,Vector3.ZERO,[[15.6,0.67,0.66,-0.06,"b7ac9f"],[16.4,0.94,1.02,0.18,"dfcac0"],
				[17.1,1.24,1.21,0.10,"f2dfcf"],[17.7,1.30,1.24,0.04,"f0deca"],
				[17.85,1.47,1.34,0.13,"5e6263"],[18.4,1.20,1.24,-0.03,"626665"],[18.72,0.05,0.05,-0.03,"555955"]])
		"armMesh":
			section(s,Vector3.ZERO,[[-6.65,0.42,0.48,0.54,"b6a48b"],[-5.65,0.57,0.55,0.50,"b9ae9e"],
				[-5.35,0.58,0.60,0.42,"858988"],[-3.4,0.72,0.68,0.15,"acb2ae"],
				[-2.8,0.78,0.76,0,"a2a6a4"],[-0.6,0.86,0.90,0,"c4c6c3"],[0.45,0.49,0.55,0,"aeb3ae"]])
	return preload("res://landscape/flora.gd").finish(s)

static func dress(original):
	for key in ["legsMesh","torsoMesh","headMesh","armMesh"]:
		var node = original.find_child(key)
		var mm = node.multimesh.duplicate()
		node.multimesh = mm
		mm.mesh = mesh_for(key)
		for i in mm.instance_count:
			var color = mm.get_instance_color(i)
			var gray = Color(color.v,color.v,color.v)
			mm.set_instance_color(i,color.lerp(gray,0.26).darkened(0.13))
