extends SceneTree
## Bedient die vier Reiter und prüft ihre Wirkung an Kamera, Mixer und Fahreingabe.
var game
var failed = false
var path = OS.get_temp_dir().path_join("rallye-einstellungen-%d.cfg" % OS.get_process_id())

func _initialize():
	call_deferred("run")

func check(condition, title):
	print(("OK  " if condition else "FEHLER  ")+title)
	failed = failed or not condition

func load_game():
	game = load("res://main.tscn").instantiate()
	game.save_path = path
	root.add_child(game)

func press(code, down):
	var ev = InputEventKey.new()
	ev.keycode = code
	ev.pressed = down
	Input.parse_input_event(ev)
	Input.flush_buffered_events()

func tap(code):
	press(code,true)
	press(code,false)

func run():
	load_game()
	await game.menu_action("settings")
	var screen = game.settings_screen
	check(screen.visible and root.disable_3d and screen.tabs.size() == 4,"Motorraum und vier Reiter aus dem Hauptmenü")
	tap(KEY_E)
	screen.rows[1].arrows[0].pressed.emit()
	check(is_equal_approx(root.scaling_3d_scale,0.9),"Interne 3D-Auflösung sofort geändert")
	var modes = game.options.choices("antialiasing")
	for i in modes.find("MSAA 2×"): screen.activate(2)
	check(root.msaa_3d == Viewport.MSAA_2X and not root.use_taa,"MSAA statt zeitlicher Kantenglättung")
	screen.activate(3)
	check(Engine.max_fps == 30,"Bildratenlimit aktiv")
	screen.tabs[2].pressed.emit()
	screen.rows[1].slider.value = 6
	screen.rows[2].slider.value = 7
	screen.rows[3].slider.value = 3
	var sound = game.get_node("Sound")
	check(is_equal_approx(AudioServer.get_bus_volume_linear(0),0.6) and is_equal_approx(sound.motor_level,0.7)
		and is_equal_approx(sound.turbo_level,0.3),"Drei unabhängige Pegel am Audiomixer")
	screen.activate(4)
	game._process(0.1)
	check(sound.sample_time > 0 and sound.gain > 0 and sound.turbo_gain > 0,"Klangprobe für Motor und Turbo")
	tap(KEY_M)
	check(sound.muted and game.options.value("muted"),"Stummschaltung und Kurztaste synchron")
	tap(KEY_TAB)
	check(sound.sample_time == 0,"Klangprobe endet beim Reiterwechsel")
	screen.rows[0].slider.value = 5
	screen.rows[1].slider.value = 3
	game.controls.stick_x = 0.19
	game.controls.gas_pedal = 0.11
	game.controls.read(game.inputs,true)
	check(game.inputs.steer == 0 and game.inputs.gas == 0,"Beide Gamepad-Totzonen wirken auf die Fahreingabe")
	screen.activate(2)
	tap(KEY_S)
	tap(KEY_M)
	check(screen.binding == "key_gas" and sound.muted,"Doppelte und reservierte Taste bleiben gesperrt")
	tap(KEY_ESCAPE)
	check(screen.binding.is_empty() and screen.tab == 3 and game.state == "settings","Esc bricht nur die laufende Tastenbelegung ab")
	screen.activate(2)
	tap(KEY_F)
	press(KEY_F,true)
	game.controls.read(game.inputs,true)
	check(game.inputs.gas == 1 and game.controls.keys.key_gas == KEY_F,"Neue Gastaste wirkt auf das Fahrzeug")
	press(KEY_F,false)
	press(KEY_W,true)
	game.controls.read(game.inputs,true)
	check(game.inputs.gas == 0,"Ersetzte Gastaste ist frei")
	press(KEY_W,false)
	tap(KEY_ESCAPE)
	if game.iris.busy: await game.iris.finished
	check(game.state == "menu" and not root.disable_3d and not screen.visible,"Zurück zum Hauptmenü mit laufender 3D-Szene")
	game.queue_free()
	await process_frame
	await process_frame
	load_game()
	check(game.controls.keys.key_gas == KEY_F and is_equal_approx(game.controls.stick_zone,0.25)
		and game.get_node("Sound").muted and root.msaa_3d == Viewport.MSAA_2X and Engine.max_fps == 30,"Gespeicherte Eingabe-, Grafik- und Soundwerte beim Neustart")
	game.start_race()
	game.paused_from = "countdown"
	game.pause_menu()
	await game.menu_action("settings")
	var remaining = game.countdown
	for i in 12: game._physics_process(1.0/60)
	game.settings_screen.open_tab(3)
	game.settings_screen.activate(7)
	game.settings_screen.back.emit()
	game.menu_action("resume")
	check(game.countdown == remaining and game.state == "countdown" and not root.disable_3d,"Rückkehr zur Rennpause ohne verlorene Countdownzeit")
	check(game.controls.keys.key_gas == KEY_W,"Standardbelegung wiederhergestellt")
	game.free()
	DirAccess.remove_absolute(path)
	quit(1 if failed else 0)
