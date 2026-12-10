extends SceneTree
## Referenzwerte aus js/car.js mit denselben Tasteneingaben bei 60 Hz.

const Car = preload("res://scripts/car.gd")
const Course = preload("res://scripts/course.gd")
const DT = 1.0/60
const TARGETS = {
	"groupB":[[4.1833,213.6029],[3.45,214.0093],[7700.0789,-53.5463,-1.237301]],
	"compact":[[11.0667,185.0351],[9.8333,193.7341],[4424.1187,-512.6938,-0.617350]]
}

func _initialize():
	var course = Course.new()
	var valid = true
	for id in TARGETS:
		var s = course.data.cars[id]
		var inputs = {"gas":true,"steer":0,"brake":false,"handbrake":false}
		for j in 2:
			var surface = course.data.surfaces[["road","asphalt"][j]]
			var car = Car.new(s)
			var acceleration = 0.0
			for i in 12000:
				car.update(DT,inputs,surface,Vector2.ZERO)
				if acceleration == 0 and car.speed/Car.SCALE*3.6 >= 100: acceleration = (i+1)*DT
			var speed = car.speed/Car.SCALE*3.6
			print("%s · %s · 0–100 in %.2f s · %.2f km/h" % [s.name,surface.name,acceleration,speed])
			valid = valid and absf(acceleration-TARGETS[id][j][0]) < DT and absf(speed-TARGETS[id][j][1]) < 0.03
		var drift = Car.new(s)
		for i in 1800:
			inputs.steer = int(i >= 350 and i < 400) - int(i >= 750 and i < 810)
			inputs.gas = i < 1200
			inputs.brake = i >= 1400
			inputs.handbrake = i >= 780 and i < 810
			drift.steer_assist = i < 720
			drift.update(DT,inputs,course.data.surfaces.road,Vector2.ZERO)
		var ref = TARGETS[id][2]
		print("Drift, Ausrollen, Rückwärtsfahrt: %.4f, %.4f, %.6f" % [drift.x,drift.y,drift.heading])
		valid = valid and absf(drift.x-ref[0]) < 0.05 and absf(drift.y-ref[1]) < 0.05 and absf(drift.heading-ref[2]) < 0.0001 and drift.gear == -1
	# Gamepad-Pedale (nur Godot): Halbgas beschleunigt langsamer, ein Viertel Bremsdruck verzögert schwächer.
	# Halber Druck blockiert die Räder nicht mehr und bremst deshalb fast so gut wie voll.
	var spec = course.data.cars.groupB
	var road = course.data.surfaces.road
	var results = []
	for amount in [1.0,0.5]:
		var car = Car.new(spec)
		var t = 0.0
		while car.speed/Car.SCALE*3.6 < 100 and t < 60:
			car.update(DT,{"gas":amount,"steer":0,"brake":0.0,"handbrake":false},road,Vector2.ZERO)
			t += DT
		var start = Vector2(car.x,car.y)
		while car.speed > 1:
			car.update(DT,{"gas":0.0,"steer":0,"brake":1.0 if amount == 1.0 else 0.25,"handbrake":false},road,Vector2.ZERO)
		results.append([t,(Vector2(car.x,car.y)-start).length()/Car.SCALE])
	print("Pedale voll: 0–100 in %.2f s, Bremsweg %.1f m · Halbgas %.2f s, Viertelbremse %.1f m" % [results[0][0],results[0][1],results[1][0],results[1][1]])
	valid = valid and results[1][0] > results[0][0]*1.2 and results[1][1] > results[0][1]*1.3
	if not valid: push_error("Abweichung von der Fahrphysik der Browserfassung.")
	quit(0 if valid else 1)
