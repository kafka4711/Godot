extends Node3D
## Lokale Filmzeit. Die Fahrspur schließt sich am Ende ohne Kameraschnitt.
const Car = preload("res://scripts/car.gd")
const S = Car.SCALE
@export var dust_material: ShaderMaterial
const SPEED = 16.5
const SLOW_MOTION = 0.29
const PAIRS = 54
const LIFE = 2.8
const STEP = LIFE / PAIRS
@onready var road = $Schieferkehre
@onready var hero = $GruppeB
@onready var lens = $Filmkamera
var wheels = []
var pivots = []
var clouds = MultiMesh.new()
var stones = MultiMesh.new()
var births = PackedInt32Array()
var sources = PackedVector3Array()
var velocities = PackedVector3Array()
var variation = PackedColorArray()
var clock = 0.0
var spec: Dictionary

func build(original, car_spec, daylight):
	lens.environment = daylight.duplicate()
	lens.environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	lens.environment.tonemap_white = 4.5
	lens.environment.fog_light_color = Color("#d8c8ae")
	lens.environment.ambient_light_color = Color("#dce4ef")
	spec = car_spec
	road.build(original)
	for i in 4:
		wheels.append(hero.find_child("Wheel%d" % i))
		pivots.append(hero.find_child("Pivot%d" % i))
	clock = road.route.get_closest_offset(Vector3(29,0,-12))/SPEED
	var quad = QuadMesh.new()
	quad.size = Vector2.ONE
	quad.material = dust_material
	clouds.transform_format = MultiMesh.TRANSFORM_3D
	clouds.use_colors = true
	clouds.use_custom_data = true
	clouds.mesh = quad
	clouds.instance_count = 2*PAIRS
	$Staub.multimesh = clouds
	births.resize(PAIRS)
	births.fill(-2147483648)
	sources.resize(2*PAIRS)
	velocities.resize(2*PAIRS)
	var rng = RandomNumberGenerator.new()
	rng.seed = 1907
	for i in 2*PAIRS:
		var noise = Color(rng.randf(),rng.randf(),rng.randf())
		variation.append(noise)
		clouds.set_instance_custom_data(i,noise)
	var pebble = SphereMesh.new()
	pebble.radial_segments = 5
	pebble.rings = 2
	var shale = StandardMaterial3D.new()
	shale.albedo_color = Color("#594835")
	shale.roughness = 1.0
	pebble.material = shale
	stones.transform_format = MultiMesh.TRANSFORM_3D
	stones.mesh = pebble
	stones.instance_count = 32
	$Splitt.multimesh = stones
	advance(0.0)

func slip_at(s):
	var before = road.direction(s-3.0)
	var after = road.direction(s+3.0)
	var bend = wrapf(atan2(after.z,after.x)-atan2(before.z,before.x),-PI,PI)
	return clampf(bend*1.65,-0.63,0.63)

func car_pose(s,slip):
	var path = road.direction(s)
	var c = road.center(s)+path.cross(Vector3.UP)*slip*1.3
	var heading = atan2(path.z,path.x)+slip
	var forward = Vector3(cos(heading),0,sin(heading))
	var side = forward.cross(Vector3.UP)
	forward.y = (road.elevation(c.x+forward.x,c.z+forward.z)-road.elevation(c.x-forward.x,c.z-forward.z))*0.5
	side.y = (road.elevation(c.x+side.x,c.z+side.z)-road.elevation(c.x-side.x,c.z-side.z))*0.5
	var basis = Basis(forward.normalized(),side.cross(forward).normalized(),side.normalized()).orthonormalized()
	return Transform3D(basis,road.vertex_at(c.x,c.z,0.14))

func advance(dt):
	clock += dt*SLOW_MOTION
	var s = clock*SPEED
	var slip = slip_at(s)
	hero.transform = car_pose(s,slip)
	$GruppeB/Body.rotation.x = slip*0.055
	for i in 4:
		wheels[i].rotation.z = -fmod(s/spec.tireRadius,TAU)
		if i < 2: pivots[i].rotation.y = slip*0.78
	update_dust()
	# Dreiviertelansicht von außen. Links vom Wagen bleibt Platz für die Menükarte.
	var ahead = road.direction(s-1.6)
	var side = ahead.cross(Vector3.UP)
	var sweep = cos(TAU*s/road.length)
	var reveal = pow(0.5+0.5*cos(TAU*(s/road.length-0.65)),3.0)
	var eye = hero.position+(ahead*(8.4-2.0*sweep+4.0*reveal)-side*(7.2+1.4*sweep+2.6*reveal))*S
	eye.y = maxf(hero.position.y+(2.2+1.05*sweep+6.6*reveal)*S,road.elevation(eye.x/S,eye.z/S)*S+1.4*S)
	var target = hero.position+Vector3.UP*(0.78*S)
	var right = (target-eye).cross(Vector3.UP).normalized()
	var aspect = get_viewport().get_visible_rect().size.aspect()
	target -= right*eye.distance_to(target)*tan(deg_to_rad(lens.fov)*0.5)*aspect*0.34
	lens.position = eye
	lens.basis = Basis.looking_at(target-eye)

func update_dust():
	# Feste Emissionsabstände liefern auch beim ersten Menübild eine gefüllte Fahne.
	var latest = floori(clock/STEP)
	for slot in PAIRS:
		var tick = latest-posmod(latest-slot,PAIRS)
		var age = clock-tick*STEP
		if births[slot] != tick:
			births[slot] = tick
			var distance = tick*STEP*SPEED
			var slip = slip_at(distance)
			var pose = car_pose(distance,slip)
			for tire in 2:
				var i = slot*2+tire
				var side = -1.0 if tire == 0 else 1.0
				var noise = variation[i]
				sources[i] = pose * Vector3(-spec.cgToRear*S,0.28*S,side*0.5*spec.visualTrack)
				velocities[i] = (pose.basis.z*(side*(0.85+noise.r)-slip*5.0)
					-pose.basis.x*(1.9+noise.g)+Vector3.UP*(0.78+noise.b*1.75))*S
		for tire in 2:
			var i = slot*2+tire
			var t = age/LIFE
			var noise = variation[i]
			var p = sources[i]+velocities[i]*(1.0-exp(-age))*1.3+Vector3(0.85,0.53,0.24)*S*age
			var size = (0.68+sqrt(age)*(1.55+noise.r)+age*1.7)*S
			clouds.set_instance_transform(i,Transform3D(Basis.from_scale(Vector3.ONE*size),p))
			clouds.set_instance_color(i,Color(1,1,1,0.80*(1.0-t*t)*smoothstep(0.0,0.045,age)))
			var order = latest-tick
			if order*2+tire < stones.instance_count:
				var launch = velocities[i]*1.7 + Vector3.UP*(1.5+noise.g)*S
				var chip = sources[i]+launch*age-Vector3.UP*4.905*S*age*age
				var radius = (0.035+0.045*noise.b)*S
				var spin = Basis(Vector3(0.6,0.8,0),age*(8.0+noise.r*6.0))
				stones.set_instance_transform(order*2+tire,Transform3D(spin.scaled_local(Vector3(1.0,0.6,0.8)*radius),chip))
