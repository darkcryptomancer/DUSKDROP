class_name MapMaterials
extends RefCounted
## Matériaux du monde — portage de js/world/map/materials.js.
## Textures réelles : res://assets/textures/*.jpg (copiées du jeu web).

const TEX_DIR := "res://assets/textures/"

static var _cache: Dictionary = {}
static var _tex_cache: Dictionary = {}


static func clear_cache() -> void:
	_cache.clear()
	_tex_cache.clear()


static func _texture(key: String) -> Texture2D:
	if _tex_cache.has(key):
		return _tex_cache[key]
	var path := TEX_DIR + key + ".jpg"
	var tex: Texture2D = null
	if ResourceLoader.exists(path):
		tex = load(path) as Texture2D
	_tex_cache[key] = tex
	return tex


static func _flat(color: Color, roughness: float = 0.92, metallic: float = 0.03) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = roughness
	m.metallic = metallic
	return m


static func get_tex_mat(tex_key: String, rx: int, ry: int, opts: Dictionary = {}) -> StandardMaterial3D:
	var ck := "tex|%s|%d|%d|%s" % [tex_key, rx, ry, str(opts)]
	if _cache.has(ck):
		return _cache[ck]
	var m := StandardMaterial3D.new()
	var tex := _texture(tex_key)
	if tex != null:
		m.albedo_texture = tex
		m.albedo_color = opts.get("tint", Color.WHITE)
	else:
		m.albedo_color = opts.get("fallback", Color("#c4aa82"))
	var nor := _texture(tex_key + "_normal")
	if nor != null:
		m.normal_enabled = true
		m.normal_texture = nor
		m.normal_scale = float(opts.get("normal_scale", 0.75))
	m.roughness = float(opts.get("roughness", 0.88))
	m.metallic = float(opts.get("metalness", 0.05))
	m.uv1_scale = Vector3(float(rx), float(ry), 1.0)
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_cache[ck] = m
	return m


static func wall_material(mat_key: String, rx: int, ry: int) -> StandardMaterial3D:
	var tex_key := "wall_sandstone"
	if mat_key == "wallPlaster":
		tex_key = "wall_plaster"
	elif mat_key == "wallAccent":
		tex_key = "wall_accent"
	return get_tex_mat(tex_key, rx, ry, {"roughness": 0.9, "normal_scale": 0.65})


## Matériaux nommés du jeu web (matCache.*), à l'exception des murs texturés
## (traités par wall_material avec un tuilage par boîte).
static func flat(key: String) -> StandardMaterial3D:
	var ck := "flat|" + key
	if _cache.has(ck):
		return _cache[ck]
	var m: StandardMaterial3D
	match key:
		"crate":
			m = get_tex_mat("crate_wood", 1, 1, {"roughness": 0.84, "fallback": Color("#9c7244")})
		"crateDark":
			m = get_tex_mat("crate_wood", 1, 1, {"roughness": 0.88, "tint": Color("#bda282"), "fallback": Color("#735232")})
		"metal":
			m = get_tex_mat("metal_plate", 1, 1, {"roughness": 0.55, "metalness": 0.18, "tint": Color("#9aa3ab"), "fallback": Color("#7d868e")})
		"door":
			m = get_tex_mat("door_metal", 1, 1, {"roughness": 0.62, "metalness": 0.45, "normal_scale": 0.85})
		"roof":
			# Texture CC0 Poly Haven « concrete_floor_01 » (toit béton)
			m = get_tex_mat("roof_concrete", 3, 3, {"roughness": 0.95, "normal_scale": 0.8, "tint": Color("#b5a794"), "fallback": Color("#968c80")})
		"metalDark":
			m = _flat(Color("#454b52"), 0.55, 0.35)
		"trim":
			m = _flat(Color("#8f8270"), 0.9, 0.03)
		"woodDark":
			m = _flat(Color("#5a4128"), 0.9, 0.03)
		"floorInterior":
			# Texture CC0 Poly Haven « brown_floor_tiles » (carrelage intérieur)
			m = get_tex_mat("floor_tiles_brown", 4, 4, {"roughness": 0.82, "normal_scale": 0.85, "fallback": Color("#bfb7a7")})
		"sandGround":
			# Texture CC0 Poly Haven « aerial_sand » (sable extérieur)
			m = get_tex_mat("ground_sand_ph", 6, 6, {"roughness": 0.96, "normal_scale": 0.7, "fallback": Color("#d8c39d")})
		"concreteFlat":
			m = _flat(Color("#b0a89a"), 0.93, 0.03)
		"asphalt":
			# Texture CC0 Poly Haven « asphalt_05 » (rues)
			m = get_tex_mat("road_asphalt", 4, 4, {"roughness": 0.9, "normal_scale": 0.9, "fallback": Color("#565a60")})
		"sidewalk":
			# Texture CC0 Poly Haven « concrete_pavers » (trottoirs / dalles)
			m = get_tex_mat("sidewalk_pavers", 3, 3, {"roughness": 0.9, "normal_scale": 0.8, "fallback": Color("#b8b1a2")})
		"barrelRed":
			m = _flat(Color("#9e3226"), 0.52, 0.45)
		"barrelBlue":
			m = _flat(Color("#2f5a78"), 0.55, 0.4)
		"barrelGreen":
			m = _flat(Color("#3b5a33"), 0.6, 0.3)
		"lampGlow":
			m = _flat(Color("#fff0c4"), 1.0, 0.0)
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		"ledGreen":
			m = _flat(Color("#35ff7a"), 1.0, 0.0)
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		"ledRed":
			m = _flat(Color("#ff3b30"), 1.0, 0.0)
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		"awningBlue":
			m = _flat(Color("#355f7a"), 0.85, 0.03)
		"awningRed":
			m = _flat(Color("#a34a3a"), 0.85, 0.03)
		"clothRed":
			m = _flat(Color("#9e3b2e"), 0.92, 0.0)
		"clothOrange":
			m = _flat(Color("#c67a2e"), 0.92, 0.0)
		"clothBlue":
			m = _flat(Color("#2e5b78"), 0.92, 0.0)
		"clothCream":
			m = _flat(Color("#d6c39d"), 0.94, 0.0)
		"clothGreen":
			m = _flat(Color("#3f6b4a"), 0.92, 0.0)
		"woodLight":
			m = _flat(Color("#8a6a45"), 0.9, 0.02)
		"terracotta":
			m = _flat(Color("#b0643c"), 0.86, 0.02)
		"terracottaDark":
			m = _flat(Color("#8a4a2c"), 0.88, 0.02)
		"sack":
			m = _flat(Color("#c2a26a"), 0.96, 0.0)
		"brass":
			m = _flat(Color("#b08d3c"), 0.45, 0.65)
		"lampWarm":
			m = _flat(Color("#ffd9a0"), 1.0, 0.0)
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		"rugRed":
			m = _flat(Color("#8e2f2a"), 0.97, 0.0)
		"rugBlue":
			m = _flat(Color("#284b63"), 0.97, 0.0)
		"rugGold":
			m = _flat(Color("#c9963c"), 0.95, 0.0)
		"shopScreen":
			m = _flat(Color("#7ee787"), 1.0, 0.0)
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		"ceiling":
			m = _flat(Color("#d8d0c0"), 0.95, 0.0)
			m.emission_enabled = true
			m.emission = Color("#3d382f")
			m.emission_energy_multiplier = 1.0
		"windowGlass":
			m = _flat(Color("#aad8e6"), 0.08, 0.2)
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			m.albedo_color = Color(0.667, 0.847, 0.902, 0.28)
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
		_:
			m = _flat(Color("#7d868e"), 0.9, 0.05)
	_cache[ck] = m
	return m
