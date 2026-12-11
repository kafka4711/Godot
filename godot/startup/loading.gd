extends CanvasLayer

const GAME_PATH = "res://main.tscn"
const START_PACKS = [
	["res://assets/track.scn", "Streckenmodell laden …"],
	["res://assets/groupB.scn", "Gruppe B laden …"],
	["res://assets/compact.scn", "Kompaktwagen laden …"],
]

@onready var status: Label = $Background/Feedback/Status
@onready var progress: ProgressBar = $Background/Feedback/Progress
@onready var retry: Button = $Background/Feedback/Retry

func _ready():
	retry.pressed.connect(get_tree().reload_current_scene)
	await show_step("Spieldaten laden …",0)
	var packed: PackedScene = await load_game()
	if not packed:
		show_error()
		return

	await show_step("Spielwelt öffnen …",1)
	var game = packed.instantiate()
	if not game or not game.has_method("prepare_menu"):
		if game: game.free()
		show_error()
		return
	game.staged_start = true
	game.process_mode = Node.PROCESS_MODE_DISABLED
	get_tree().root.add_child(game)
	await show_step("Landschaft aufbauen …",2)
	await game.prepare_landscape(show_build_progress)
	await show_step("Fahrzeug vorbereiten …",3)
	game.prepare_vehicle()
	await show_step("Strecke aus dem Spielstand vorbereiten …",4)
	await game.prepare_menu(show_build_progress)
	await show_step("Hauptmenü bereit",5)
	game.process_mode = Node.PROCESS_MODE_INHERIT
	get_tree().current_scene = game
	queue_free()

func show_error():
	status.text = "Die Spieldaten konnten nicht geladen werden."
	progress.hide()
	retry.show()
	retry.grab_focus()

func load_game() -> PackedScene:
	# Die Binärmodelle bleiben für die Spielszene im Ressourcencache.
	# Skripte und ihre statischen Initialisierer werden auf dem Hauptthread geladen.
	var models: Array[PackedScene] = []
	for i in START_PACKS.size():
		status.text = START_PACKS[i][1]
		progress.value = float(i) / START_PACKS.size()
		await get_tree().process_frame
		var model = await load_model(START_PACKS[i][0],i)
		if not model: return null
		models.append(model)
	return ResourceLoader.load(GAME_PATH,"PackedScene") as PackedScene

func load_model(path: String, index: int) -> PackedScene:
	# Im Einzelthread-Webexport werden die Modelle über mehrere Bilder verteilt.
	if OS.has_feature("web") and not OS.has_feature("threads"):
		return ResourceLoader.load(path,"PackedScene") as PackedScene
	if ResourceLoader.load_threaded_request(path,"PackedScene") != OK:
		return null
	var measured = []
	while true:
		match ResourceLoader.load_threaded_get_status(path,measured):
			ResourceLoader.THREAD_LOAD_IN_PROGRESS:
				if not measured.is_empty():
					progress.value = maxf(progress.value,(index + float(measured[0])) / START_PACKS.size())
				await get_tree().process_frame
			ResourceLoader.THREAD_LOAD_LOADED:
				return ResourceLoader.load_threaded_get(path) as PackedScene
			ResourceLoader.THREAD_LOAD_FAILED:
				ResourceLoader.load_threaded_get(path)
				return null
			_:
				return null
	return null

func show_step(caption: String, completed: int):
	status.text = caption
	progress.value = completed
	# Zwischen den Signalen kann der neue Status auch im Einzelthread-Export gezeichnet werden.
	await get_tree().process_frame
	await get_tree().process_frame

func show_build_progress(caption: String, point: int, total: int):
	status.text = "%s aufbauen … %d %%" % [caption, 100 * point / total]
	await get_tree().process_frame
