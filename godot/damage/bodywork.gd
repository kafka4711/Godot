extends RefCounted
## Nur die Instanz des Spielerwagens erhält verformbare Materialien.
const SHELL = preload("res://damage/shell.gdshader")
const GLASS = preload("res://damage/glass.gdshader")
var materials = []
var overrides = []
var revision = -1
var source

func update(body, damage, scale):
	if source == damage and revision == damage.revision: return
	source = damage
	revision = damage.revision
	if damage.worst == 0:
		for entry in overrides: entry[0].set_surface_override_material(entry[1],entry[2])
		materials.clear()
		overrides.clear()
		return
	if materials.is_empty():
		for node in body.find_children("*","MeshInstance3D",true,false):
			var to_body = Transform3D.IDENTITY.scaled(Vector3.ONE/scale)*body.global_transform.affine_inverse()*node.global_transform
			for i in node.mesh.get_surface_count():
				var original = node.get_active_material(i) as StandardMaterial3D
				if not original: continue
				var m = ShaderMaterial.new()
				m.shader = GLASS if original.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA else SHELL
				m.set_shader_parameter("mesh_to_body",to_body)
				m.set_shader_parameter("body_to_mesh",to_body.affine_inverse())
				m.set_shader_parameter("paint",original.albedo_color)
				m.set_shader_parameter("roughness",original.roughness)
				m.set_shader_parameter("specular",original.metallic_specular)
				if original.albedo_texture: m.set_shader_parameter("livery",original.albedo_texture)
				if original.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR:
					m.set_shader_parameter("cutout",original.alpha_scissor_threshold)
				overrides.append([node,i,node.get_surface_override_material(i)])
				node.set_surface_override_material(i,m)
				materials.append(m)
	for m in materials:
		m.set_shader_parameter("anchors",damage.centers)
		m.set_shader_parameter("dents",damage.dents)
