extends RefCounted
const Canopy = preload("res://landscape/canopy.gd")
const S = 10.5
const CELL = 36.0
const DETAIL_END = 72.0
const FAR_END = 850.0
const CARDS = [preload("res://landscape/fichte_fern.png"),preload("res://landscape/kiefer_fern.png"),preload("res://landscape/birke_fern.png")]
static var library = {}

static func shapes(original):
	if not library.is_empty(): return library
	for i in Canopy.FORMS.size():
		var kind = Canopy.FORMS[i]
		library[kind] = Canopy.tree(kind,original)
		var quad = QuadMesh.new()
		quad.size = Vector2(1.24*416.0/512,1.24)
		quad.center_offset = Vector3.UP*0.47
		var m = StandardMaterial3D.new()
		m.albedo_texture = CARDS[i]
		m.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
		m.billboard_keep_scale = true
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
		m.alpha_scissor_threshold = 0.26
		m.roughness = 1.0
		quad.material = m
		library[kind+"_fern"] = quad
	library.blades = Canopy.blades()
	return library

static func plant(habitat, kind, pos, dimensions, yaw, solid = true):
	habitat.part(kind,pos,dimensions,Basis(Vector3.UP,yaw))
	if solid: habitat.course.add_obstacle(Vector3(pos.x,pos.z,dimensions.x*0.019*S),dimensions.y*S)

static func stands(habitat):
	var course = habitat.course
	var rng = habitat.rng
	var cells = {}
	var alpine = course.open_stage
	var density = FastNoiseLite.new()
	density.seed = rng.randi()
	density.frequency = 0.019
	for i in range(0,course.points.size(),3):
		var p = course.points[i]
		if alpine and course.height_at(p.x,p.y)/S > 3610: continue
		var cell = Vector2i((p/(CELL*S)).floor())
		for x in range(-3,4):
			for y in range(-3,4): cells[cell+Vector2i(x,y)] = true
	var completed = 0
	for cell in cells:
		completed += 1
		if habitat.loading_feedback.is_valid():
			await habitat.report_build("Bergwald" if alpine else "Mischwald",roundi(course.points.size()*float(completed)/cells.size()))
		var base = Vector2(cell)*CELL
		var stand = density.get_noise_2d(base.x,base.y)
		for tree in (17 if alpine else 27):
			var p = base+Vector2(rng.randf(),rng.randf())*CELL
			if alpine and (p.x < 0 or p.y < 0 or p.x*S >= course.data.width or p.y*S >= course.data.height): continue
			var cover = density.get_noise_2d(p.x,p.y)
			if rng.randf() > smoothstep(-0.43,0.18,cover): continue
			var foot = p*S
			var near_road = not alpine or course.road_cells.has(Vector2i((foot/course.CELL).floor()))
			if near_road and course.nearest(foot.x,foot.y).y < course.data.roadWidth/2+(4.5+3*(1-cover))*S: continue
			var pos = habitat.ground_pos(foot)
			var tree_line = clampf((3530-pos.y/S)/170,0,1) if alpine else 1.0
			if tree_line < 0.12 or rng.randf() > tree_line: continue
			var h = rng.randf_range(9,20)*(0.78+0.28*cover)*tree_line
			if rng.randf()<0.20: h *= 0.46
			var kind = "fichte" if stand > -0.02 else "kiefer"
			if not alpine and rng.randf() < (0.33 if stand < 0.16 else 0.08): kind = "birke"
			var width = h*rng.randf_range(0.75,1.15)
			plant(habitat,kind,pos,Vector3(width,h,width),rng.randf()*TAU)

static func meadow(habitat):
	var course = habitat.course
	var rng = habitat.rng
	var distance = 0.0
	for i in range(1,course.points.size()):
		var span = course.points[i]-course.points[i-1]
		var length = span.length()/S
		if length < 0.001: continue
		if habitat.loading_feedback.is_valid(): await habitat.report_build("Wiesenhalme",i)
		var side = span.normalized().orthogonal()
		while distance < length:
			var center = course.points[i-1]+span*(distance/length)
			distance += 2.4
			if course.open_stage and course.meta.biome=="alpine" and course.height_at(center.x,center.y)/S>3470: continue
			for sign_side in [-1,1]:
				for band in 4:
					var d = course.data.roadWidth/(2*S)+2.4+band*2.7+rng.randf_range(0,2.4)
					var pos = center+side*sign_side*d*S
					if course.nearest(pos.x,pos.y).y/S < course.data.roadWidth/(2*S)+1.4: continue
					habitat.part("blades",habitat.ground_pos(pos),Vector3(rng.randf_range(1,1.7),rng.randf_range(0.72,1.2),1.2),Basis(Vector3.UP,rng.randf()*TAU))
		distance -= length
