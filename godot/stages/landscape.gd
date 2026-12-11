extends Node3D
const Ground = preload("res://stages/ground.gdshader")
const S = 10.5
var course
var meshes = {}
var batches = {}
var rng = RandomNumberGenerator.new()

func setup(stage, original):
	course = stage
	rng.seed = int(stage.meta.seed)
	ground()
	# Je ein Stamm-/Kronenpaar aus den prozeduralen Fichten und Birken des Rundkurses.
	for pair in [["pine","Teil30","Teil31"],["birch","Teil32","Teil33"]]:
		meshes[pair[0]+"_wood"] = original.get_node(pair[1]).multimesh.mesh
		meshes[pair[0]+"_crown"] = original.get_node(pair[2]).multimesh.mesh
	meshes.rock = SphereMesh.new()
	meshes.rock.radial_segments = 7
	meshes.rock.rings = 2
	meshes.rock.material = material("716c60")
	meshes.shrub = SphereMesh.new()
	meshes.shrub.radial_segments = 6
	meshes.shrub.rings = 2
	meshes.shrub.material = material("757347")
	for style in [["post","e9e3cb"],["red","b44f38"],["dark","263634"],["steel","dadbce"]]:
		meshes[style[0]] = BoxMesh.new()
		meshes[style[0]].material = material(style[1])
	populate()
	roadside_cover()
	gate(0,"START")
	gate(course.points.size()-1,"ZIEL")
	for landmark in stage.meta.landmarks:
		if landmark[0] == "wind": turbine(Vector2(landmark[1],landmark[2])*S)
	flush()

func material(color):
	var m = StandardMaterial3D.new()
	m.albedo_color = Color(color)
	m.roughness = 0.87
	return m

func ground():
	var normals = PackedVector3Array()
	normals.resize(course.vertices.size())
	for i in range(0,course.faces.size(),3):
		var a = course.faces[i]
		var b = course.faces[i+1]
		var c = course.faces[i+2]
		var n = (course.vertices[c]-course.vertices[a]).cross(course.vertices[b]-course.vertices[a]).normalized()
		for j in [a,b,c]: normals[j] += n
	for i in normals.size(): normals[i] = normals[i].normalized()
	var mesh = ArrayMesh.new()
	for i in course.surfaces.size():
		var arrays = []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = course.vertices
		arrays[Mesh.ARRAY_NORMAL] = normals
		arrays[Mesh.ARRAY_TEX_UV] = course.road_uv
		arrays[Mesh.ARRAY_INDEX] = course.surfaces[i]
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		var m = ShaderMaterial.new()
		m.shader = Ground
		m.set_shader_parameter("band",i)
		m.set_shader_parameter("asphalt",course.meta.surface == "asphalt")
		m.set_shader_parameter("alpine",course.meta.biome == "alpine")
		mesh.surface_set_material(i,m)
	var node = MeshInstance3D.new()
	node.mesh = mesh
	add_child(node)

func part(key, pos, dimensions, rot = Basis.IDENTITY):
	# Räumlich gebündelt, damit entfernte Baumgruppen ausgeblendet werden können.
	var cell = Vector2i(floori(pos.x/(160*S)),floori(pos.z/(160*S)))
	if not batches.has(cell): batches[cell] = {}
	if not batches[cell].has(key): batches[cell][key] = []
	batches[cell][key].append(Transform3D(rot.scaled_local(dimensions*S),pos))

func flush():
	for cell in batches:
		for key in batches[cell]:
			var pieces = batches[cell][key]
			var mm = MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = meshes[key]
			mm.instance_count = pieces.size()
			for i in pieces.size(): mm.set_instance_transform(i,pieces[i])
			var node = MultiMeshInstance3D.new()
			node.multimesh = mm
			if key == "grass": node.visibility_range_end = 100*S
			elif key not in ["steel","dark"]: node.visibility_range_end = 720*S
			add_child(node)
	batches.clear()

func ground_pos(p):
	return Vector3(p.x,course.height_at(p.x,p.y),p.y)

func populate():
	var alpine = course.meta.biome == "alpine"
	for i in range(0,course.points.size()-1,2):
		var center = course.points[i]
		var side = Vector2.from_angle(course.direction(i)).orthogonal()
		for j in (5 if alpine else 2):
			var sign_side = -1 if rng.randf()<0.5 else 1
			var p = center+side*sign_side*rng.randf_range(8,150 if alpine else 52)*S
			if course.nearest(p.x,p.y).y < course.data.roadWidth/2+3*S: continue
			var pos = ground_pos(p)
			var rot = Basis(Vector3.UP,rng.randf()*TAU)
			if (alpine and pos.y/S < 3500+rng.randf_range(-80,100)) or (not alpine and rng.randf()<0.035):
				var key = "pine" if alpine else "birch"
				var h = rng.randf_range(6,16) if alpine else rng.randf_range(3,7)
				part(key+"_wood",pos,Vector3.ONE*h,rot)
				part(key+"_crown",pos,Vector3.ONE*h,rot)
				course.add_obstacle(Vector3(p.x,p.y,h*0.04*S))
			else:
				var rock = alpine or rng.randf()<0.12
				var w = rng.randf_range(0.7,3.8) if rock else rng.randf_range(0.6,1.9)
				part("rock" if rock else "shrub",pos,Vector3(w,w*0.77,w*1.35),rot)
				if rock: course.add_obstacle(Vector3(p.x,p.y,w*0.45*S))
		if i%10 == 0:
			for direction in [-1,1]:
				var pos = ground_pos(center+side*direction*(course.data.roadWidth/2+1.6*S))
				part("post",pos+Vector3.UP*0.49*S,Vector3(0.12,0.98,0.12))
				part("red",pos+Vector3.UP*0.83*S,Vector3(0.127,0.16,0.127))

## Trockene Grasbüschel und Schuttfelder stehen in Gruppen entlang der Böschung.
func roadside_cover():
	var alpine = course.meta.biome == "alpine"
	var blades = SurfaceTool.new()
	blades.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 16:
		var root = Vector3(rng.randf_range(-0.45,0.45),0,rng.randf_range(-0.45,0.45))
		var direction = Vector3(cos(i*2.4),0,sin(i*2.4))
		var width = direction.cross(Vector3.UP)*rng.randf_range(0.018,0.04)
		var tip = root+direction*rng.randf_range(0.06,0.32)+Vector3.UP*rng.randf_range(0.22,0.55)
		blades.set_color(Color("716341"))
		blades.add_vertex(root-width)
		blades.add_vertex(root+width)
		blades.set_color(Color("c5b173"))
		blades.add_vertex(tip)
	blades.generate_normals()
	meshes.grass = blades.commit()
	var mat = material("ffffff")
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.vertex_color_use_as_albedo = true
	meshes.grass.surface_set_material(0,mat)
	for i in range(0,course.points.size()-1,3):
		var side = Vector2.from_angle(course.direction(i)).orthogonal()
		var p = course.points[i]+side*rng.randf_range(course.meta.road_width/2+4,30)*S*(-1 if rng.randf()<0.5 else 1)
		var stone = alpine and course.height_at(p.x,p.y)/S > 3430
		for j in 9:
			var offset = Vector2(rng.randf_range(-3,3),rng.randf_range(-3,3))*S
			var foot = p+offset
			if course.nearest(foot.x,foot.y).y < course.data.roadWidth/2+1.5*S: continue
			var scale_m = rng.randf_range(0.15,0.95) if stone else rng.randf_range(0.75,1.8)
			var dimensions = Vector3(1.4,0.74,0.9) if stone else Vector3.ONE
			part("rock" if stone else "grass",ground_pos(foot),dimensions*scale_m,Basis(Vector3.UP,rng.randf()*TAU))

func gate(i, caption):
	var h = course.direction(i)
	var side = Vector2.from_angle(h).orthogonal()
	var width = course.meta.road_width+2.6
	var pos = ground_pos(course.points[i])
	var basis = Basis(Vector3.UP,-h)
	for sign_side in [-1,1]:
		var foot = ground_pos(course.points[i]+side*sign_side*width*0.5*S)
		part("red",foot+Vector3.UP*2.35*S,Vector3(0.21,4.7,0.21))
		course.add_obstacle(Vector3(foot.x,foot.z,0.12*S))
	part("dark",pos+Vector3.UP*4.5*S,Vector3(0.24,0.80,width+0.3),basis)
	var label = Label3D.new()
	label.text = caption
	label.outline_size = 0
	label.font_size = 72
	label.pixel_size = 0.008*S
	label.position = pos+Vector3.UP*4.5*S-basis.x*0.14*S
	label.rotation.y = -h-PI/2
	add_child(label)

func turbine(p):
	var origin = ground_pos(p)
	var rotor = origin+Vector3(0,57*S,1.5*S)
	part("steel",origin+Vector3.UP*28.5*S,Vector3(2.2,57,2.2))
	part("steel",rotor,Vector3(2.4,2.5,4))
	for j in 3:
		var rot = Basis(Vector3.BACK,TAU*j/3+0.17)
		part("steel",rotor+rot.y*12*S,Vector3(1.05,24,0.38),rot)
