extends RefCounted

static func create(stage = null):
	var mat = ShaderMaterial.new()
	mat.shader = preload("res://landscape/countryside.gdshader")
	mat.set_shader_parameter("stone_tile",preload("res://landscape/granit.jpg"))
	mat.set_shader_parameter("meadow_tile",preload("res://landscape/trockenrasen.jpg"))
	mat.set_shader_parameter("soil_tile",preload("res://landscape/waldboden.jpg"))
	mat.set_shader_parameter("relief_tile",preload("res://landscape/bodenrelief.png"))
	mat.set_shader_parameter("woodland",stage == null)
	if stage:
		mat.set_shader_parameter("alpine",stage.meta.biome == "alpine")
		mat.set_shader_parameter("extent",Vector2(stage.meta.extent[0],stage.meta.extent[1]))
		var path = "res://stages/%s_land.jpg" % stage.id
		if ResourceLoader.exists(path):
			mat.set_shader_parameter("regional_color",load(path))
			mat.set_shader_parameter("with_map",true)
	return mat
