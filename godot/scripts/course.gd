extends RefCounted

const DATA = preload("res://assets/course.json")
var data: Dictionary = DATA.data
var id = "circuit"
var open_stage = false
var points = PackedVector2Array()
var heights: PackedFloat32Array
var obstacles = {}
const BUCKET = 128.0

func _init(load_circuit = true):
	if not load_circuit: return
	for p in data.points: points.append(Vector2(p[0], p[1]))
	heights = Marshalls.base64_to_raw(data.heights).to_float32_array()
	# Nur Hindernisse aus den benachbarten Rasterzellen auf Kollision prüfen.
	for i in data.colliders.size():
		var c = data.colliders[i]
		var height = c[2]/0.019 if i < data.treeCount else maxf(8,c[2]*2)
		add_obstacle(Vector3(c[0],c[1],c[2]),height)

func add_obstacle(c,height = INF):
	var cell = Vector2i(floori(c.x/BUCKET), floori(c.y/BUCKET))
	if not obstacles.has(cell): obstacles[cell] = []
	obstacles[cell].append(Vector4(c.x,c.y,c.z,height))

func height_at(x, y):
	var g = data.grid
	var fx = clampf((x-g[0])/g[4], 0, g[2]-0.000001)
	var fy = clampf((y-g[1])/g[4], 0, g[3]-0.000001)
	var row = int(g[2]) + 1
	var i = floori(fy)*row + floori(fx)
	var tx = fx - floor(fx)
	return lerpf(lerpf(heights[i], heights[i+1], tx), lerpf(heights[i+row], heights[i+row+1], tx), fy-floor(fy))

func gradient(x, y):
	var e = data.grid[4] * 0.5
	return Vector2(height_at(x+e,y)-height_at(x-e,y), height_at(x,y+e)-height_at(x,y-e)) / (2*e)

func nearest(x, y):
	var pos = Vector2(x, y)
	var best = INF
	var index = 0
	for i in points.size():
		var d = pos.distance_squared_to(points[i])
		if d < best:
			index = i
			best = d
	return Vector2(index, sqrt(best))

func direction(index):
	return (points[(index+1) % points.size()] - points[index]).angle()

func surface(near):
	var half = data.roadWidth / 2
	if near.y < half: return data.surfaces.asphalt if data.asphalt[int(near.x)] else data.surfaces.road
	return data.surfaces.verge if near.y < half + data.vergeWidth else data.surfaces.grass

func collide(car):
	var center = Vector2i(floori(car.x/BUCKET), floori(car.y/BUCKET))
	for dx in range(-1, 2):
		for dy in range(-1, 2):
			var key = center + Vector2i(dx, dy)
			if not obstacles.has(key): continue
			for c in obstacles[key]:
				circle_contact(car,c)
	# Auch an der Kartengrenze nur den schließenden Kontaktimpuls anwenden.
	var reach = car.spec.length*0.65+20
	if car.x < reach: edge_contact(car,Vector2.RIGHT,car.x-20)
	if car.x > data.width-reach: edge_contact(car,Vector2.LEFT,data.width-20-car.x)
	if car.y < reach: edge_contact(car,Vector2.DOWN,car.y-20)
	if car.y > data.height-reach: edge_contact(car,Vector2.UP,data.height-20-car.y)

func edge_contact(car, normal, clearance):
	var half = Vector2(car.spec.length,car.spec.width)*0.5/car.SCALE
	var local = normal.rotated(-car.heading)
	var point = -half*Vector2(signf(local.x) if absf(local.x)>0.001 else 0,signf(local.y) if absf(local.y)>0.001 else 0)
	var overlap = -point.dot(local)*car.SCALE-clearance
	if overlap <= 0: return
	car.x += normal.x*overlap
	car.y += normal.y*overlap
	car.damage.contact(car,point,local)

func circle_contact(car, obstacle):
	var delta = Vector2(obstacle.x-car.x,obstacle.y-car.y)
	var half = Vector2(car.spec.length,car.spec.width)*0.5/car.SCALE
	var radius = obstacle.z/car.SCALE
	if delta.length_squared() > pow((half.length()+radius)*car.SCALE,2): return
	if car.airborne and car.z > height_at(obstacle.x,obstacle.y)+obstacle.w: return
	var local = delta.rotated(-car.heading)/car.SCALE
	var lo = -half
	var hi = half
	if car.damage.worst > 0:
		if local.x >= 0: hi.x -= car.damage.inset(Vector2(half.x,clampf(local.y,lo.y,hi.y)),true)
		else: lo.x += car.damage.inset(Vector2(-half.x,clampf(local.y,lo.y,hi.y)),true)
		if local.y >= 0: hi.y -= car.damage.inset(Vector2(clampf(local.x,lo.x,hi.x),half.y),false)
		else: lo.y += car.damage.inset(Vector2(clampf(local.x,lo.x,hi.x),-half.y),false)
	var point = local.clamp(lo,hi)
	var offset = point-local
	var distance = offset.length()
	if distance >= radius: return
	var normal
	if distance > 0.00001:
		normal = offset/distance
	else:
		# Bei Überdeckung entlang der nächsten freien Seite trennen.
		var gap = Vector2(minf(local.x-lo.x,hi.x-local.x),minf(local.y-lo.y,hi.y-local.y))
		if gap.x <= gap.y:
			normal = Vector2.LEFT if local.x-lo.x > hi.x-local.x else Vector2.RIGHT
			distance = -gap.x
		else:
			normal = Vector2.DOWN if local.y-lo.y <= hi.y-local.y else Vector2.UP
			distance = -gap.y
		point = local+normal*distance
	var correction = normal.rotated(car.heading)*(radius-distance)*car.SCALE
	car.x += correction.x
	car.y += correction.y
	car.damage.contact(car,point,normal)

func align_car(car):
	var slope = gradient(car.x, car.y)
	var front = Vector2.from_angle(car.heading)
	car.ground_pitch = atan(slope.dot(front))
	car.ground_roll = -atan(slope.dot(front.orthogonal()))

func vertical(car, dt):
	var ground = height_at(car.x, car.y)
	var gravity = car.G * car.SCALE
	var impact = 0.0
	if car.airborne:
		car.vz -= gravity*dt
		car.z += car.vz*dt
		if car.z <= ground:
			var slope = gradient(car.x,car.y)
			impact = maxf(0,(Vector2(car.vx,car.vy).dot(slope)-car.vz)/sqrt(1+slope.length_squared()))
			car.damage.land(car,impact/car.SCALE)
			car.z = ground
			car.vz = 0
			car.airborne = false
			var loss = clampf(impact/2000, 0, 0.15)
			car.vx *= 1-loss
			car.vy *= 1-loss
	else:
		var span = data.grid[4] * 2
		if car.speed > 1:
			var offset = Vector2(car.vx, car.vy) * (span/car.speed)
			var ahead = height_at(car.x+offset.x, car.y+offset.y)
			var behind = height_at(car.x-offset.x, car.y-offset.y)
			var curvature = (ahead - 2*ground + behind)/(span*span)
			if -curvature*car.speed*car.speed > gravity:
				car.airborne = true
				car.vz = (ahead-behind)*car.speed/(2*span)
		if not car.airborne: car.vz = (ground-car.z)/dt
		car.z = ground
	if not car.airborne: align_car(car)
	return impact
