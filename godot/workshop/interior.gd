extends Node3D
## Maße in Metern. Gleichartige Teile werden zusammen gezeichnet.
const Surface = preload("res://workshop/surface.gdshader")
const SCALE = 10.5
const DECK = 0.52
@export var environment: Environment
var materials = {}
var batches = {}
var shapes = {}
var rollers = []
var axle_nodes = []

func material(id, color, roughness, metallic = 0.0, finish = 0):
	var m = ShaderMaterial.new()
	m.shader = Surface
	m.set_shader_parameter("pigment", Color(color))
	m.set_shader_parameter("rough", roughness)
	m.set_shader_parameter("metal", metallic)
	m.set_shader_parameter("finish", finish)
	materials[id] = m

func part(shape, mat, pos, size, angles = Vector3.ZERO):
	var key = shape + ":" + mat
	if not batches.has(key): batches[key] = []
	batches[key].append(Transform3D(Basis.from_euler(angles).scaled_local(size),pos))

func box(mat, x,y,z, w,h,d):
	part("box", mat, Vector3(x,y,z), Vector3(w,h,d))

func beam(mat, a, b, width, depth):
	var delta = b-a
	var side = Vector3.BACK if absf(delta.normalized().z) < 0.9 else Vector3.RIGHT
	var basis = Basis.looking_at(delta,side)
	part("box", mat, (a+b)/2, Vector3(width,depth,delta.length()),basis.get_euler())

func cylinder(mat, pos, radius, length, angles = Vector3.ZERO):
	part("round",mat,pos,Vector3(radius,length,radius),angles)

func glow(id, color, energy):
	var m = StandardMaterial3D.new()
	m.albedo_color = Color(color)
	m.emission_enabled = true
	m.emission = m.albedo_color
	m.emission_energy_multiplier = energy
	materials[id] = m

func _ready():
	shapes.box = BoxMesh.new()
	shapes.round = CylinderMesh.new()
	shapes.round.top_radius = 1
	shapes.round.bottom_radius = 1
	shapes.round.height = 1
	shapes.round.radial_segments = 24
	material("beton","#aaa69a",0.86,0,1)
	material("kalk","#c7c7b9",0.94,0,2)
	material("sockel","#366360",0.61,0,2)
	material("stahl","#35454a",0.43,0.45)
	material("zink","#a8b1ad",0.33,0.64)
	material("lack","#a03e2e",0.39,0.28)
	material("blau","#31647b",0.43,0.32)
	material("signal","#deac4b",0.53,0.13)
	material("gummi","#242726",0.92)
	material("holz","#b78e63",0.68,0,3)
	glow("glas","#b9dbe3",0.55)
	glow("lampe","#fff2d6",1.45)
	shell()
	lift()
	trolley(Vector3(2.85,0,-1.7))
	bench()
	for x in [-5.0,0.0,5.0]:
		for z in [-3.6,3.6]:
			box("stahl",x,4.87,z,2.4,0.08,0.25)
			box("lampe",x,4.81,z,2.25,0.045,0.19)
	for key in batches:
		var pieces = key.split(":")
		var mm = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = shapes[pieces[0]]
		mm.instance_count = batches[key].size()
		for i in mm.instance_count: mm.set_instance_transform(i,batches[key][i])
		var node = MultiMeshInstance3D.new()
		node.multimesh = mm
		node.material_override = materials[pieces[1]]
		add_child(node)
	batches.clear()
	for pos in [Vector3(2.7,4.4,2.4), Vector3(-3.2,3.7,-2.8), Vector3(3.5,4,-4.8)]:
		var lamp = OmniLight3D.new()
		lamp.position = pos
		lamp.omni_range = 9*SCALE
		lamp.omni_attenuation = 0.85
		lamp.light_color = Color("#fff1da") if pos.z > 0 else Color("#d0e7f2")
		lamp.light_energy = 1.25
		lamp.shadow_enabled = pos.z > 0
		add_child(lamp)

func shell():
	box("beton",0,-0.12,0,18,0.24,15)
	box("stahl",0,5.65,0,18,0.16,15)
	for side in [-1,1]:
		box("kalk",side*9,2.8,0,0.2,5.6,15)
		box("sockel",side*8.88,0.69,0,0.05,1.38,15)
		box("kalk",0,2.8,side*7.5,18,5.6,0.2)
		box("sockel",0,0.69,side*7.38,18,1.38,0.05)
		for x in [-6,-2,2,6]:
			box("stahl",x,3.55,side*7.33,3.4,1.36,0.09)
			for j in 4:
				box("glas",x-1.23+j*0.82,3.55,side*7.25,0.77,1.2,0.055)
	for x in [-8,-4,0,4,8]:
		box("stahl",x,5.05,0,0.15,0.15,14.9)
		for z in range(-7,7,2):
			beam("zink",Vector3(x,5.1,z),Vector3(x,5.54,z+1),0.065,0.065)
			beam("zink",Vector3(x,5.54,z+1),Vector3(x,5.1,z+2),0.065,0.065)
	# Rolltor mit Führungsschienen und Lamellen.
	box("stahl",-8.84,2,0,0.15,4,4.9)
	for i in 19: box("zink",-8.72,0.13+i*0.2,0,0.07,0.184,4.55)
	for z in [-1.52,1.52]: box("signal",0,0.006,z,5.8,0.012,0.06)

func lift():
	for side in [-1,1]:
		var z = 0.79*side
		box("stahl",0,0.06,z,4.55,0.12,0.45)
		beam("blau",Vector3(-1.75,0.11,z),Vector3(1.75,0.4,z),0.14,0.12)
		beam("blau",Vector3(-1.75,0.4,z+0.12),Vector3(1.75,0.11,z+0.12),0.14,0.12)
		cylinder("zink",Vector3(0,0.26,z+0.11),0.1,0.31,Vector3(PI/2,0,0))
		box("blau",0,DECK-0.085,z,4.8,0.17,0.66)
		for end in [-1,1]:
			part("box","zink",Vector3(end*2.83,0.26,z),Vector3(1.0,0.085,0.65),Vector3(0,0,-end*0.48))
	for i in 4:
		var axle = Node3D.new()
		add_child(axle)
		axle_nodes.append(axle)
		for side in [-1,1]:
			var drum = MeshInstance3D.new()
			drum.mesh = shapes.round
			drum.material_override = materials.zink
			drum.rotation.x = PI/2
			drum.scale = Vector3(0.15,0.48,0.15)
			drum.position = Vector3(side*0.13,0,0)
			axle.add_child(drum)
			var stripe = MeshInstance3D.new()
			stripe.mesh = shapes.box
			stripe.material_override = materials.stahl
			stripe.scale = Vector3(0.09,0.99,0.025)
			stripe.position.z = 0.996
			drum.add_child(stripe)
			rollers.append(drum)

func fit_car(spec):
	for i in 4:
		var x = spec.cgToFront if i < 2 else -spec.cgToRear
		var z = (spec.trackFront if i < 2 else spec.trackRear)*(-0.5 if i%2 == 0 else 0.5)
		axle_nodes[i].position = Vector3(x,DECK-0.045,z)
	var contact = sqrt(pow(spec.tireRadius+0.15,2)-0.13*0.13)
	return to_global(Vector3(0,DECK-0.045+contact-spec.tireRadius,0))

func spin(angle):
	for drum in rollers: drum.rotate_object_local(Vector3.UP,angle)

func trolley(p):
	var x = p.x
	var z = p.z
	for dx in [-0.38,0.38]:
		for dz in [-0.19,0.19]:
			cylinder("gummi",p+Vector3(dx,0.10,dz),0.09,0.075,Vector3(PI/2,0,0))
	box("lack",x,0.59,z,0.94,0.82,0.56)
	box("gummi",x,1.025,z,1.01,0.06,0.60)
	for i in 5:
		box("lack",x,0.315+i*0.14,z+0.292,0.86,0.12,0.031)
		box("zink",x,0.35+i*0.14,z+0.32,0.67,0.022,0.05)
	box("zink",x+0.54,0.94,z,0.06,0.04,0.49)
	for i in 4: cylinder("zink",p+Vector3(-0.29+i*0.095,1.08,-0.15),0.027+i*0.005,0.075)
	box("signal",x+0.19,1.07,z+0.09,0.23,0.044,0.065)

func bench():
	for x in [-3.0,0.0,3.0]:
		box("holz",x,1.02,-6.61,2.94,0.13,0.88)
		for dx in [-1.3,1.3]:
			for dz in [-0.32,0.32]: box("stahl",x+dx,0.48,-6.61+dz,0.07,0.97,0.07)
		box("stahl",x,0.27,-6.61,2.8,0.07,0.77)
		box("blau",x,1.94,-7.29,2.72,1.18,0.08)
		for j in 8:
			var tx = x-1.04+j*0.28
			var h = 0.18+0.025*j
			box("zink",tx,2.1-h/2,-7.21,0.032,h,0.036)
			for side in [-1,1]:
				part("box","zink",Vector3(tx+side*0.024,2.12,-7.21),Vector3(0.025,0.075,0.033),Vector3(0,0,-side*0.38))
	# Reserveräder im seitlichen Stahlregal.
	for x in [5.4,7.7]:
		for z in [-6.4,-5.45]: box("stahl",x,0.87,z,0.06,1.74,0.06)
	for y in [0.24,1.04]:
		for z in [-6.25,-5.6]: box("signal",6.55,y,z,2.4,0.08,0.06)
		for i in 6:
			var pos = Vector3(5.62+i*0.36,y+0.29,-5.93)
			cylinder("gummi",pos,0.36,0.26,Vector3(0,0,PI/2))
			cylinder("stahl",pos,0.19,0.268,Vector3(0,0,PI/2))
