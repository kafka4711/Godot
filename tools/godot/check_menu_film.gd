extends SceneTree
## Prüft die Filmkamera und den Wechsel zwischen Menü, Fahrzeugwahl und Rennen.
var failed = false

func _initialize():
	call_deferred("run")

func check(ok, description):
	print(("OK  " if ok else "FEHLER  ")+description)
	if not ok: failed = true

func run():
	var game = load("res://main.tscn").instantiate()
	var path = OS.get_temp_dir().path_join("rallye-menue-%d.cfg" % OS.get_process_id())
	var save = ConfigFile.new()
	save.set_value("garage","car","compact")
	save.save(path)
	game.save_path = path
	root.add_child(game)
	var film = game.menu_film
	check(root.get_camera_3d() == film.lens and film.hero.scene_file_path == "res://assets/groupB.scn"
		and game.car.spec.id == "compact","Filmkamera zeigt Gruppe B bei gewähltem Kompaktwagen")
	var initial_clock = film.clock
	var initial_position = film.hero.position
	var initial_world_time = Engine.time_scale
	film.advance(1.0)
	check(is_equal_approx(film.clock-initial_clock,film.SLOW_MOTION) and initial_world_time == Engine.time_scale
		and initial_position.distance_to(film.hero.position) > 20,"Zeitlupe bewegt nur den Menüwagen")
	check(absf(film.slip_at(film.clock*film.SPEED)) > deg_to_rad(15) and film.clouds.instance_count > 60,
		"Driftwinkel und Staubfahne an der ersten Kehre")
	var pose = film.hero.transform
	film.advance(film.road.length/(film.SPEED*film.SLOW_MOTION))
	check(film.hero.position.distance_to(pose.origin) < 0.02 and film.hero.basis.x.dot(pose.basis.x) > 0.999,
		"Geschlossene Fahrspur ohne Positions- oder Winkelsprung")
	for action in ["settings","garage","tracks"]:
		game.menu_action(action)
		check(not film.visible and root.get_camera_3d() == game.camera,"Spielkamera aktiv · "+action)
		game.menu_action("main")
		check(film.visible and root.get_camera_3d() == film.lens,"Zurück zur Filmkamera · "+action)
	var stopped = film.clock
	game.menu_action("drive")
	game.get_node("Sound").muted = true
	game._process(0.016)
	check(not film.visible and stopped == film.clock and game.state == "countdown"
		and game.elapsed == 0 and game.car.spec.id == "compact","Rennstart mit gewähltem Fahrzeug und angehaltenem Film")
	game.queue_free()
	await process_frame
	await process_frame
	DirAccess.remove_absolute(path)
	quit(1 if failed else 0)
