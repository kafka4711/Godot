extends SceneTree
## Frontale Fernansichten aus denselben Bäumen backen, mit transparentem Hintergrund.
const Canopy = preload("res://landscape/canopy.gd")
func _initialize(): call_deferred("bake")

func bake():
	var original = load("res://assets/track.scn").instantiate()
	var view = SubViewport.new()
	view.size = Vector2i(416,512)
	view.transparent_bg = true
	view.own_world_3d = true
	view.msaa_3d = Viewport.MSAA_4X
	root.add_child(view)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	var env = Environment.new()
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color.WHITE
	env.ambient_light_energy = 0.82
	var camera = Camera3D.new()
	camera.environment = env
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 1.24
	camera.position = Vector3(0,0.47,2)
	view.add_child(camera)
	var sun = DirectionalLight3D.new()
	sun.rotation = Vector3(-0.95,-0.5,0)
	sun.light_energy = 0.72
	view.add_child(sun)
	var shape = MeshInstance3D.new()
	view.add_child(shape)
	for kind in Canopy.FORMS:
		shape.mesh = Canopy.tree(kind,original)
		for i in 4: await RenderingServer.frame_post_draw
		var img = view.get_texture().get_image()
		img.fix_alpha_edges()
		if img.save_png("res://landscape/"+kind+"_fern.png") != OK:
			quit(1)
			return
	original.free()
	quit()
