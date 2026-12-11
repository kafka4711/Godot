extends SceneTree
## Integrationstest mit Tastatureingaben und einem eigenen temporären Spielstand.

var game
var failed = false
var keys = {}
const DT = 1.0/60
var save_file = OS.get_temp_dir().path_join("rallye-test-%d.cfg" % OS.get_process_id())


func _initialize():
	call_deferred("run")

func check(condition, title):
	print(("OK  " if condition else "FEHLER  ")+title)
	if not condition: failed = true

func press(key, enabled):
	if keys.get(key,false) == enabled: return
	keys[key] = enabled
	var event = InputEventKey.new()
	event.keycode = key
	event.physical_keycode = key
	event.pressed = enabled
	Input.parse_input_event(event)
	Input.flush_buffered_events()

func tap(key):
	press(key,true)
	press(key,false)

func pad(button, pressed = true):
	var event = InputEventJoypadButton.new()
	event.button_index = button
	event.pressed = pressed
	Input.parse_input_event(event)
	Input.flush_buffered_events()

func pad_tap(button):
	pad(button,true)
	pad(button,false)

func axis(which, value):
	var event = InputEventJoypadMotion.new()
	event.axis = which
	event.axis_value = value
	Input.parse_input_event(event)
	Input.flush_buffered_events()

## Gamepad: Pedale, Stick, Handbremse, Schalten, Kamera, Menüs (im laufenden Rennen aufrufen).
func check_gamepad():
	var g = game
	axis(JOY_AXIS_TRIGGER_RIGHT,0.5)
	axis(JOY_AXIS_LEFT_X,-1.0)
	pad(JOY_BUTTON_A)
	g._physics_process(DT)
	check(absf(g.inputs.gas-0.45/0.95) < 0.001 and g.inputs.steer == -1 and g.inputs.handbrake,"Gamepad: Gaspedal stufenlos, Stick lenkt, ✕ Handbremse")
	axis(JOY_AXIS_TRIGGER_RIGHT,0.0)
	axis(JOY_AXIS_TRIGGER_LEFT,1.0)
	axis(JOY_AXIS_LEFT_X,0.1)
	pad(JOY_BUTTON_A,false)
	g._physics_process(DT)
	check(g.inputs.brake == 1 and g.inputs.gas == 0 and g.inputs.steer == 0 and not g.inputs.handbrake,"Gamepad: Bremspedal, Totzone am Stick")
	axis(JOY_AXIS_TRIGGER_LEFT,0.0)
	axis(JOY_AXIS_LEFT_X,0.0)
	var mode = g.camera_mode
	pad_tap(JOY_BUTTON_DPAD_RIGHT)
	var next_mode = g.camera_mode
	pad_tap(JOY_BUTTON_DPAD_LEFT)
	pad(JOY_BUTTON_DPAD_DOWN)
	var back = g.controls.look_back()
	pad(JOY_BUTTON_DPAD_DOWN,false)
	check(next_mode == (mode+1)%4 and g.camera_mode == mode and back,"Gamepad: Kamera mit dem Kreuz, Rückblick mit ↓")
	# Automatik: Schultertasten schalten nicht
	g.place_car(150)
	pad_tap(JOY_BUTTON_RIGHT_SHOULDER)
	check(g.car.gear == 1 and g.ui.notice.text.begins_with("Schaltung"),"Gamepad: Schalten nur mit Schaltung „Manuell“")
	# Kreuz ↑ öffnet die Einstellungen, dort Schaltung auf Manuell, zurück und weiterfahren
	pad_tap(JOY_BUTTON_DPAD_UP)
	var opened = g.state == "settings" and g.settings_parent == "paused"
	pad_tap(JOY_BUTTON_DPAD_DOWN)
	pad_tap(JOY_BUTTON_DPAD_DOWN)
	pad_tap(JOY_BUTTON_A)
	var manual = g.car.manual and g.save_data.get_value("settings","manual",false)
	pad_tap(JOY_BUTTON_B)
	var paused = g.state == "paused"
	pad_tap(JOY_BUTTON_START)
	check(opened and manual and paused and g.state == "racing","Gamepad: Einstellungen über ↑, Schaltung umgestellt, Start fährt weiter")
	pad_tap(JOY_BUTTON_RIGHT_SHOULDER)
	var up = g.car.gear
	g.car.shift_timer = 0
	pad_tap(JOY_BUTTON_LEFT_SHOULDER)
	var down = g.car.gear
	g.car.shift_timer = 0
	pad_tap(JOY_BUTTON_LEFT_SHOULDER)
	var reverse = g.car.gear
	g.car.shift_timer = 0
	pad_tap(JOY_BUTTON_RIGHT_SHOULDER)
	check(up == 2 and down == 1 and reverse == -1 and g.car.gear == 1,"Gamepad: R1 / L1 schalten, im Stand bis in den Rückwärtsgang")
	# Mit manueller Schaltung bleibt der Gang drin, der Motor läuft in den Begrenzer
	g.place_car(150)
	axis(JOY_AXIS_TRIGGER_RIGHT,1.0)
	var top_rpm = 0.0
	for i in 300:
		g._physics_process(DT)
		top_rpm = maxf(top_rpm,g.car.rpm)
	axis(JOY_AXIS_TRIGGER_RIGHT,0.0)
	check(g.car.gear == 1 and top_rpm >= g.car.spec.maxRpm-1,"Manuell: kein automatisches Hochschalten, Drehzahlbegrenzer")
	for i in 4:
		g.car.shift_timer = 0
		g.car.shift(1)
	g.car.shift_timer = 0
	var refused = not g.car.shift(-1) or g.car.gear >= 4
	var forward = Vector2.from_angle(g.car.heading)
	g.car.vx = forward.x*150/3.6*g.car.SCALE
	g.car.vy = forward.y*150/3.6*g.car.SCALE
	g.car.gear = 2
	g.car.shift_timer = 0
	check(refused and not g.car.shift(-1) and g.car.gear == 2,"Manuell: kein Herunterschalten, das den Motor überdreht")
	# Zurück auf Automatik für das restliche Rennen (über die Tastatur)
	g.car.manual = false
	g.save_data.set_value("settings","manual",false)
	g.place_car(150)
	pad_tap(JOY_BUTTON_Y)
	check(g.last_checkpoint == 150 and g.course.nearest(g.car.x,g.car.y).x == 152,"Gamepad: △ setzt auf den Checkpoint zurück")

func load_game():
	game = load("res://main.tscn").instantiate()
	game.save_path = save_file
	root.add_child(game)
	game.set_process(false)
	game.set_physics_process(false)

func check_track_features():
	var course = game.course
	var car = game.car
	var surface = course.surface(Vector2(0,200))
	check(surface.name == "Wiese" and surface.roll > course.data.surfaces.road.roll,"Rollwiderstand abseits der Piste")
	var tree = course.data.colliders[0]
	car.damage.repair()
	car.reset(Vector2(tree[0]+tree[2]+car.spec.length/2-1,tree[1]),PI)
	car.vx = -50
	course.collide(car)
	check(car.vx > 0,"Baumkontakt lenkt das Auto ab")
	var base = game.scenery.bases[0].origin
	car.x = base.x
	car.y = base.z
	car.vx = 100
	car.vy = 0
	for i in 360: game.scenery.update_posts(DT,car)
	check(game.scenery.fallen.has(0) and game.scenery.fallen[0].down,"Leitpfosten fällt und bleibt liegen")
	game.scenery.reset()
	check(game.scenery.fallen.is_empty(),"Leitpfosten steht nach Neustart")
	for person in game.scenery.people:
		if not person.has("road"): continue
		car.x = person.road.x
		car.y = person.road.y
		for i in 120: game.scenery.update_people(DT,car)
		check(person.state == "crowd","Zuschauer springt hinter das Band")
		break
	game.place_car(80)
	var forward = Vector2.from_angle(car.heading)
	car.vx = -forward.x*140
	car.vy = -forward.y*140
	car.wheel_omega.fill(-140/car.SCALE/car.spec.tireRadius)
	game.message("",0)
	for i in 70: game._physics_process(DT)
	check(game.wrong_way > 1 and game.ui.notice.text == "Falsche Richtung!","Falschfahrwarnung")
	# Das Auto mit definierter Vertikalgeschwindigkeit freigeben, dann über den
	# regulären Rennschritt Flug, Wiederkontakt und Ausschwingen beobachten.
	game.place_car(3)
	car.vz = 4*car.SCALE
	var jumped = false
	var landed = false
	for i in 150:
		game._physics_process(DT)
		jumped = jumped or car.airborne
		landed = landed or car.landing_speed > 1
	check(jumped,"Ausfedern bis zum Kontaktverlust")
	var ground_speed = Vector2(car.vx,car.vy).dot(course.gradient(car.x,car.y))
	check(landed and not car.airborne and absf(car.vz-ground_speed) < car.SCALE*0.15,"Landung und Ausschwingen auf dem Gelände")
	for i in 4:
		game.camera_mode = i
		game._process(DT)
		press(KEY_V,true)
		game._process(DT)
		check(game.looking_back and game.camera.transform.is_finite(),"Rückblick · "+game.CAMERAS[i])
		press(KEY_V,false)
		game._process(DT)

func run():
	load_game()
	await create_timer(0.15).timeout
	tap(KEY_DOWN)
	tap(KEY_ENTER)
	await game.iris.finished
	check(game.state == "garage","Garage über Hauptmenü")
	tap(KEY_RIGHT)
	check(game.car.spec.id == "compact","Fahrzeugwechsel")
	tap(KEY_ESCAPE)
	await game.iris.finished
	pad_tap(JOY_BUTTON_DPAD_UP)
	axis(JOY_AXIS_LEFT_Y,1.0)
	axis(JOY_AXIS_LEFT_Y,0.0)
	var stick_menu = game.ui.selected == 1
	pad_tap(JOY_BUTTON_A)
	await game.iris.finished
	var pad_garage = game.state == "garage"
	pad_tap(JOY_BUTTON_DPAD_RIGHT)
	pad_tap(JOY_BUTTON_DPAD_RIGHT)
	var pad_car = game.car.spec.id == "compact"
	pad_tap(JOY_BUTTON_B)
	await game.iris.finished
	check(stick_menu and pad_garage and pad_car and game.state == "menu","Gamepad im Menü: Kreuz, Stick, ✕ und ○")
	game.start_race()
	tap(KEY_P)
	game._physics_process(DT)
	check(game.state == "paused" and game.countdown == game.COUNTDOWN,"Pause im Countdown")
	tap(KEY_DOWN)
	tap(KEY_DOWN)
	tap(KEY_ENTER)
	tap(KEY_RIGHT)
	tap(KEY_ESCAPE)
	check(game.state == "paused" and not game.car.steer_assist,"Lenkhilfe im Pausemenü")
	tap(KEY_ENTER)   # „Einstellungen“ ist nach der Rückkehr noch markiert
	tap(KEY_DOWN)
	tap(KEY_RIGHT)
	var ghost_off = not game.ghost.enabled and not game.save_data.get_value("settings","ghost",true)
	tap(KEY_ENTER)
	tap(KEY_ESCAPE)
	check(ghost_off and game.ghost.enabled and game.state == "paused","Geisterauto im Pausemenü aus- und eingeschaltet")
	tap(KEY_ENTER)
	tap(KEY_TAB)
	var detail_row = game.options.page(1).find("tree_detail_m")
	for i in detail_row: tap(KEY_DOWN)
	var woods = preload("res://landscape/woodland.gd")
	check(woods.detail_metres == woods.DEFAULT_DETAIL,"Alter Spielstand erhält die Standard-Sichtweite")
	tap(KEY_LEFT)
	game.settings_screen.rows[detail_row].arrows[1].pressed.emit()
	pad_tap(JOY_BUTTON_DPAD_RIGHT)
	var band = woods.fade_range()
	var cells = get_nodes_in_group("tree_lod")
	var covered = not cells.is_empty()
	for habitat in cells:
		for pair in habitat.tree_batches:
			covered = covered and pair[0].custom_aabb == pair[1].custom_aabb and is_equal_approx(pair[0].visibility_range_end,band.y+pair[2]) and pair[1].visibility_range_begin <= band.x-pair[2]+0.01
	for material in woods.lod_materials:
		covered = covered and material.get_shader_parameter("transition") == band
	check(covered and woods.detail_metres == 84,"Tastatur, Maus und Gamepad aktualisieren beide Baumstufen und ihre Zellgrenzen")
	tap(KEY_ESCAPE)
	tap(KEY_ESCAPE)
	for i in 181: game._physics_process(DT)
	check(game.state == "racing","Countdown abgeschlossen")
	game.progress(Vector2(0,0))
	game.progress(Vector2(450,0))
	check(game.laps.is_empty() and game.next_checkpoint == 0,"Abkürzungen zählen nicht")
	game.place_car(150)
	game._physics_process(DT)
	tap(KEY_R)
	check(game.last_checkpoint == 150 and game.course.nearest(game.car.x,game.car.y).x == 152,"Checkpoint-Reset")
	tap(KEY_C)
	tap(KEY_M)
	check(game.camera_mode == 1 and game.get_node("Sound").muted,"Kamera und Ton umgeschaltet")
	check_gamepad()
	check_track_features()
	game.start_race()
	var record_laps = 0
	var prev_gate = 0
	var gates = 0
	var had_asphalt = false
	var lap1 = {}
	var ghost_checks = 0
	var ghost_error = 0.0
	var ghost_after_lap1 = false
	for i in 24000:
		var c = game.car
		var course = game.course
		var nearest = course.nearest(c.x,c.y)
		var idx = int(nearest.x)
		var target = idx
		var distance = 0.0
		while distance < 50.0:
			var following = (target+1)%course.points.size()
			distance += course.points[target].distance_to(course.points[following])
			target = following
		var aim = course.points[target] - Vector2(c.x,c.y)
		var error = angle_difference(c.heading,aim.angle())
		press(KEY_LEFT,error < -0.025)
		press(KEY_RIGHT,error > 0.025)
		press(KEY_UP,c.speed < 95)
		game._physics_process(DT)
		if i % 600 == 0: await process_frame
		if game.state == "finished": break
		if game.next_checkpoint > prev_gate: gates += 1
		prev_gate = game.next_checkpoint
		had_asphalt = had_asphalt or game.surface.name == "Asphalt"
		# Geisterauto: in Runde 1 die eigene Spur merken, in Runde 2 mit dem Geist vergleichen
		var lap_frame = roundi((game.elapsed-game.lap_start)/DT)
		if game.laps.is_empty() and game.state == "racing": lap1[lap_frame] = Vector2(c.x,c.y)
		if game.laps.size() == 1 and i % 20 == 0 and lap1.has(lap_frame):
			game._process(DT)
			if game.ghost.model.visible:
				ghost_checks += 1
				ghost_error = maxf(ghost_error,lap1[lap_frame].distance_to(Vector2(game.ghost.state.x,game.ghost.state.y)))
		if game.laps.size() > record_laps:
			record_laps = game.laps.size()
			if record_laps == 1:
				ghost_after_lap1 = game.ghost.best != null and is_equal_approx(game.ghost.best.time,game.laps[0]) \
					and FileAccess.file_exists(game.ghost.file_path("compact"))
			print("Runde ",record_laps," · ",game.elapsed)

	for key in keys: press(key,false)
	check(game.state == "finished" and gates == 9 and game.laps.size() == 3,"Vollständiges Rennen mit neun Checkpoints")
	check(had_asphalt,"Belagswechsel")
	check(ghost_after_lap1,"Geist nach der ersten Runde gespeichert")
	print("Geist · Vergleiche ",ghost_checks," · größte Abweichung ",ghost_error)
	check(ghost_checks > 50 and ghost_error < 8.0,"Geist fährt die Spur der Bestrunde nach")
	check(is_equal_approx(game.ghost.best.time,game.laps.min()),"Geist ist die schnellste Runde")
	game._process(DT)
	check(not game.ghost.model.visible,"Geist im Ziel ausgeblendet")
	var result = game.elapsed
	game.queue_free()
	await create_timer(0.5).timeout
	load_game()
	await create_timer(0.15).timeout
	check(woods.detail_metres == 84,"Baumdetaildistanz nach Neustart")
	check(game.car.spec.id == "compact" and not game.car.steer_assist,"Fahrzeug und Einstellung nach Neustart")
	check(is_equal_approx(game.record("best_race"),result) and game.record("best_lap") > 0,"Rekorde nach Neustart")
	check(game.ghost.best != null and is_equal_approx(game.ghost.best.time,game.record("best_lap")),"Geist nach Neustart geladen")
	game.start_race()
	for i in 181: game._physics_process(DT)
	game._process(DT)
	var ghost_seen = game.ghost.model.visible
	game.ghost.set_enabled(false)
	game._process(DT)
	check(ghost_seen and not game.ghost.model.visible,"Geist im Rennen sichtbar, abschaltbar")
	game.ghost.set_enabled(true)
	game.select_car("groupB")
	check(game.record("best_race") == 0,"Rekorde je Auto getrennt")
	check(game.ghost.best == null,"Geist je Auto getrennt")
	game.queue_free()
	await create_timer(0.5).timeout
	DirAccess.remove_absolute(save_file)
	for id in ["groupB","compact"]: DirAccess.remove_absolute(save_file.get_basename()+"_ghost_"+id+".dat")
	quit(1 if failed else 0)
