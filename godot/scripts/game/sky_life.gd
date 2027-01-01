class_name SkyLife
extends Node3D
## Vie du ciel : nuages volumineux (billboards texturés procéduraux qui dérivent
## lentement) et volées d'oiseaux au loin (silhouettes en V qui battent des ailes
## et tournent autour de l'arène). Purement décoratif.

const CLOUD_COUNT := 18
const CLOUD_RANGE := 270.0
const FLOCK_COUNT := 0
const BIRDS_PER_FLOCK := 4


class BirdFlap:
	pass


var _cloud_mats: Array[StandardMaterial3D] = []
var _clouds: Array[Dictionary] = []
var _flocks: Array[Dictionary] = []
var _time := 0.0
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	_rng.seed = 20261230
	_build_clouds()
	_build_birds()


# ===========================================================================
# Nuages procéduraux
# ===========================================================================
func _make_cloud_texture(seed_v: int, w: int = 256, h: int = 128) -> ImageTexture:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v
	# Grappe de bourrelets (cumulus) : centre, rayon x/y, poids
	var puffs: Array = []
	var puff_count := 9
	for i in range(puff_count):
		var t := float(i) / float(maxi(1, puff_count - 1))
		var px := lerpf(0.18, 0.82, t) + rng.randf_range(-0.05, 0.05)
		var py := 0.56 + sin(t * PI) * 0.16 + rng.randf_range(-0.06, 0.06)
		var rx := rng.randf_range(0.11, 0.20) * (0.7 + 0.5 * sin(t * PI))
		var ry := rng.randf_range(0.13, 0.24) * (0.65 + 0.5 * sin(t * PI))
		puffs.append([px, py, rx, ry, rng.randf_range(0.7, 1.0)])
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	img.fill(Color(1.0, 1.0, 1.0, 0.0))
	for y in range(h):
		var v := (float(y) + 0.5) / float(h)
		for x in range(w):
			var u := (float(x) + 0.5) / float(w)
			var dens := 0.0
			for pf in puffs:
				var dx := (u - float(pf[0])) / float(pf[2])
				var dy := (v - float(pf[1])) / float(pf[3])
				var d2 := dx * dx + dy * dy
				if d2 < 1.0:
					dens += (1.0 - d2) * (1.0 - d2) * float(pf[4])
			# Bruit doux pour casser les bords
			var n := sin(u * 37.0 + seed_v) * 0.5 + sin(v * 29.0 + u * 17.0 + seed_v * 0.3) * 0.5
			dens += n * 0.06
			# Seuil : bord duveteux
			var alpha := smoothstep(0.18, 0.62, dens)
			alpha = clampf(alpha * 0.88, 0.0, 0.92)
			if alpha <= 0.002:
				continue
			# Éclairage simple : dessus blanc chaud, dessous gris-bleu doux
			var shade := clampf((v - 0.25) / 0.55, 0.0, 1.0)
			var top_c := Color(1.0, 0.985, 0.955)
			var bot_c := Color(0.74, 0.78, 0.84)
			var col := bot_c.lerp(top_c, smoothstep(0.15, 0.72, shade * 0.75 + dens * 0.35))
			img.set_pixel(x, y, Color(col.r, col.g, col.b, alpha))
	return ImageTexture.create_from_image(img)


func _build_clouds() -> void:
	for v in range(3):
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_texture = _make_cloud_texture(100 + v * 37)
		m.albedo_color = Color(1.0, 1.0, 1.0, 0.94)
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		m.billboard_keep_scale = true
		m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		m.disable_receive_shadows = true
		m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR
		_cloud_mats.append(m)
	var quad := QuadMesh.new()
	quad.size = Vector2(1.0, 0.5)
	for i in range(CLOUD_COUNT):
		var mi := MeshInstance3D.new()
		mi.name = "Cloud%d" % i
		mi.mesh = quad
		mi.material_override = _cloud_mats[i % _cloud_mats.size()]
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		# Répartition annulaire + quelques nuages au-dessus de l'arène
		var ang := (float(i) / float(CLOUD_COUNT)) * TAU + _rng.randf_range(-0.22, 0.22)
		var dist := _rng.randf_range(95.0, 250.0) if i >= 3 else _rng.randf_range(35.0, 85.0)
		var y := _rng.randf_range(46.0, 96.0) if i >= 3 else _rng.randf_range(70.0, 110.0)
		var w := _rng.randf_range(46.0, 105.0)
		mi.position = Vector3(cos(ang) * dist, y, sin(ang) * dist)
		mi.scale = Vector3(w, w * 0.5, w)
		add_child(mi)
		_clouds.append({
			"mesh": mi, "y": y, "base_z": sin(ang) * dist,
			"speed": _rng.randf_range(0.55, 1.6), "bob": _rng.randf_range(0.0, TAU),
		})


# ===========================================================================
# Oiseaux au loin (volées en V, silhouette battante)
# ===========================================================================
func _make_wing_mesh() -> ArrayMesh:
	# Aile triangulaire fine dans le plan XZ, pointe vers +X, avant vers -Z
	var verts := PackedVector3Array([
		Vector3(0.0, 0.0, 0.13), Vector3(0.0, 0.0, -0.15), Vector3(0.95, 0.02, -0.03),
	])
	var normals := PackedVector3Array([
		Vector3.UP, Vector3.UP, Vector3.UP,
	])
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh


func _build_birds() -> void:
	var wing_mesh := _make_wing_mesh()
	var bird_mat := StandardMaterial3D.new()
	bird_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	bird_mat.albedo_color = Color("#39424d")
	bird_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var body_mesh := BoxMesh.new()
	body_mesh.size = Vector3(0.12, 0.10, 0.42)
	for f in range(FLOCK_COUNT):
		var flock := Node3D.new()
		flock.name = "BirdFlock%d" % f
		add_child(flock)
		var birds: Array = []
		for b in range(BIRDS_PER_FLOCK):
			var bird := Node3D.new()
			bird.name = "Bird%d" % b
			# Formation en V : décalage latéral et arrière
			var rank := int(ceil(float(b) / 2.0))
			var side := 1.0 if b % 2 == 1 else -1.0
			if b == 0:
				side = 0.0
				rank = 0
			var off := Vector3(side * (1.1 + rank * 1.35), _rng.randf_range(-0.4, 0.4), rank * 1.7 + _rng.randf_range(-0.2, 0.2))
			bird.position = off
			var body := MeshInstance3D.new()
			body.mesh = body_mesh
			body.material_override = bird_mat
			body.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			bird.add_child(body)
			var wr_node := Node3D.new()
			var wr := MeshInstance3D.new()
			wr.mesh = wing_mesh
			wr.material_override = bird_mat
			wr.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			wr_node.add_child(wr)
			bird.add_child(wr_node)
			var wl_node := Node3D.new()
			var wl := MeshInstance3D.new()
			wl.mesh = wing_mesh
			wl.material_override = bird_mat
			wl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			wl.scale = Vector3(-1.0, 1.0, 1.0)
			wl_node.add_child(wl)
			bird.add_child(wl_node)
			var sc := _rng.randf_range(0.55, 0.85)
			bird.scale = Vector3(sc, sc, sc)
			flock.add_child(bird)
			birds.append({
				"node": bird, "wing_r": wr_node, "wing_l": wl_node,
				"phase": _rng.randf_range(0.0, TAU), "flap_speed": _rng.randf_range(5.2, 7.0),
			})
		_flocks.append({
			"node": flock, "birds": birds,
			"radius": _rng.randf_range(85.0, 150.0),
			"alt": _rng.randf_range(52.0, 82.0),
			"angle": _rng.randf_range(0.0, TAU),
			"speed": _rng.randf_range(0.055, 0.10) * (1.0 if f % 2 == 0 else -1.0),
			"bob": _rng.randf_range(0.0, TAU),
		})


func _process(dt: float) -> void:
	if get_tree().paused:
		return
	_time += dt
	# Dérive lente des nuages le long de X (avec léger flottement vertical)
	for c in _clouds:
		var mi: MeshInstance3D = c["mesh"]
		var p := mi.position
		p.x += float(c["speed"]) * dt
		if p.x > CLOUD_RANGE:
			p.x = -CLOUD_RANGE
			p.z = float(c["base_z"])
		p.y = float(c["y"]) + sin(_time * 0.12 + float(c["bob"])) * 1.4
		mi.position = p
	# Volées d'oiseaux : cercle lent autour de l'arène, cap sur la tangente
	for fl in _flocks:
		var ang := float(fl["angle"]) + float(fl["speed"]) * dt
		fl["angle"] = ang
		var r := float(fl["radius"])
		var y := float(fl["alt"]) + sin(_time * 0.21 + float(fl["bob"])) * 3.2
		var fnode: Node3D = fl["node"]
		fnode.position = Vector3(cos(ang) * r, y, sin(ang) * r)
		var speed_sign := signf(float(fl["speed"]))
		var tx := -sin(ang) * speed_sign
		var tz := cos(ang) * speed_sign
		fnode.rotation.y = atan2(-tx, -tz)
		fnode.rotation.z = 0.10 * speed_sign
		for bd in fl["birds"]:
			var ph := float(bd["phase"])
			var flap := sin(_time * float(bd["flap_speed"]) + ph)
			var wr: Node3D = bd["wing_r"]
			var wl: Node3D = bd["wing_l"]
			wr.rotation.z = flap * 0.62
			wl.rotation.z = -flap * 0.62
			var bn: Node3D = bd["node"]
			bn.position.y = bn.position.y + sin(_time * 0.8 + ph) * 0.0008
