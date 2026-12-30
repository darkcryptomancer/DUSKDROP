class_name ViewmodelExtras
extends RefCounted
## Compléments du viewmodel — portage de WeaponModels.js (_buildGunArms,
## makeFlashTexture) et combat.js (_spawnShellCasing) : bras et mains simulés
## en primitives, éclair de bouche additif étoilé et douille en laiton.


# ===========================================================================
# Bras et mains simulés (_buildGunArms)
# ===========================================================================
static func _material(hex: String, roughness: float, metallic: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(hex)
	m.roughness = roughness
	m.metallic = metallic
	return m


static func _no_shadow(mi: MeshInstance3D) -> MeshInstance3D:
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


static func _add_limb(parent: Node3D, from: Vector3, to: Vector3, r0: float, r1: float,
		material: Material) -> MeshInstance3D:
	var dir := to - from
	var length := dir.length()
	if length < 0.0001:
		return null
	var mesh := CylinderMesh.new()
	mesh.top_radius = r1
	mesh.bottom_radius = r0
	mesh.height = length
	mesh.radial_segments = 10
	mesh.rings = 1
	var mi := _no_shadow(MeshInstance3D.new())
	mi.mesh = mesh
	mi.material_override = material
	var q := Quaternion(Vector3.UP, dir.normalized())
	mi.transform = Transform3D(Basis(q), from + dir * 0.5)
	parent.add_child(mi)
	return mi


static func _add_sphere(parent: Node3D, radius: float, material: Material) -> MeshInstance3D:
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = 12
	mesh.rings = 8
	var mi := _no_shadow(MeshInstance3D.new())
	mi.mesh = mesh
	mi.material_override = material
	parent.add_child(mi)
	return mi


static func _add_box(parent: Node3D, size: Vector3, material: Material) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var mi := _no_shadow(MeshInstance3D.new())
	mi.mesh = mesh
	mi.material_override = material
	parent.add_child(mi)
	return mi


static func _add_capsule(parent: Node3D, radius: float, length: float, material: Material) -> MeshInstance3D:
	var mesh := CapsuleMesh.new()
	mesh.radius = radius
	mesh.height = length + radius * 2.0
	mesh.radial_segments = 8
	mesh.rings = 4
	var mi := _no_shadow(MeshInstance3D.new())
	mi.mesh = mesh
	mi.material_override = material
	parent.add_child(mi)
	return mi


static func _add_cylinder(parent: Node3D, r_top: float, r_bottom: float, height: float,
		material: Material) -> MeshInstance3D:
	var mesh := CylinderMesh.new()
	mesh.top_radius = r_top
	mesh.bottom_radius = r_bottom
	mesh.height = height
	mesh.radial_segments = 10
	mesh.rings = 1
	var mi := _no_shadow(MeshInstance3D.new())
	mi.mesh = mesh
	mi.material_override = material
	parent.add_child(mi)
	return mi


static func _make_materials() -> Dictionary:
	return {
		"glove": _material("#24282d", 0.78, 0.06),
		"pad": _material("#15181b", 0.85, 0.08),
		"skin": _material("#d2a885", 0.72, 0.02),
		"sleeve": _material("#2f4354", 0.86, 0.04),
		"sleeve_dark": _material("#263746", 0.88, 0.04),
		"cuff": _material("#1b222a", 0.9, 0.03),
		"strap": _material("#3b4a5a", 0.8, 0.1),
	}


static func _make_hand(mats: Dictionary, side: float) -> Node3D:
	var hand := Node3D.new()
	hand.rotation_order = EULER_ORDER_XYZ
	hand.rotation = Vector3(-0.12, side * 0.2, side * -0.12)
	hand.scale = Vector3.ONE * 1.04

	# Paume arrondie (gant) + dos de main renforcé
	var palm := _add_sphere(hand, 0.042, mats["glove"])
	palm.scale = Vector3(0.95, 1.0, 1.12)
	var back := _add_box(hand, Vector3(0.018, 0.062, 0.072), mats["pad"])
	back.position = Vector3(side * 0.032, 0.004, 0.0)
	var knuckle := _add_box(hand, Vector3(0.014, 0.052, 0.022), mats["pad"])
	knuckle.position = Vector3(side * 0.038, 0.008, -0.024)

	# Quatre doigts serrés, enroulés autour de l'avant de la poignée
	for i in range(4):
		var y := -0.026 + float(i) * 0.0175
		var finger := _add_capsule(hand, 0.0088, 0.026, mats["glove"])
		finger.rotation_order = EULER_ORDER_XYZ
		finger.rotation = Vector3(0.0, side * 0.35, PI * 0.5)
		finger.position = Vector3(side * -0.018, y, -0.036)

	# Pouce replié sur le côté de la poignée
	var thumb := _add_capsule(hand, 0.0105, 0.03, mats["glove"])
	thumb.rotation_order = EULER_ORDER_XYZ
	thumb.rotation = Vector3(0.0, side * 0.45, side * 0.55)
	thumb.position = Vector3(side * -0.03, 0.022, -0.008)

	# Poignet (peau) + manchette de gant
	var wrist := _add_cylinder(hand, 0.031, 0.036, 0.065, mats["skin"])
	wrist.rotation = Vector3(PI * 0.5, 0.0, 0.0)
	wrist.position = Vector3(side * 0.012, -0.016, 0.055)
	var cuff := _add_cylinder(hand, 0.038, 0.043, 0.045, mats["cuff"])
	cuff.rotation = Vector3(PI * 0.5, 0.0, 0.0)
	cuff.position = Vector3(side * 0.014, -0.02, 0.092)
	return hand


static func _make_arm(mats: Dictionary, hand_pos: Vector3, side: float, long: bool) -> Node3D:
	var arm := Node3D.new()
	arm.position = hand_pos
	arm.add_child(_make_hand(mats, side))

	var wrist_pos := Vector3(side * 0.014, -0.024, 0.10)
	var elbow_pos := Vector3(
		side * (0.18 if long else 0.14),
		-0.28 if long else -0.22,
		0.42 if long else 0.32
	)
	var sleeve_mat: Material = mats["sleeve"] if side > 0.0 else mats["sleeve_dark"]
	_add_limb(arm, wrist_pos, elbow_pos, 0.042, 0.056, sleeve_mat)

	# Bande de manche
	var strap_pos := wrist_pos.lerp(elbow_pos, 0.22)
	var strap := _add_cylinder(arm, 0.047, 0.049, 0.028, mats["strap"])
	var strap_dir := (elbow_pos - wrist_pos).normalized()
	strap.transform = Transform3D(Basis(Quaternion(Vector3.UP, strap_dir)), strap_pos)

	# Haut du bras (court, sort de l'écran)
	var upper_end := elbow_pos + Vector3(side * 0.07, -0.14, 0.18)
	_add_limb(arm, elbow_pos, upper_end, 0.056, 0.062, sleeve_mat)
	return arm


const HAND_LAYOUT := {
	"melee": {"right": Vector3(0.0, -0.04, 0.07), "left": Vector3(-0.025, -0.055, 0.01), "long": false},
	"pistol": {"right": Vector3(0.0, -0.045, 0.06), "left": Vector3(-0.035, -0.055, 0.02), "long": false},
	"smg": {"right": Vector3(0.0, -0.04, 0.08), "left": Vector3(-0.01, -0.035, -0.14), "long": true},
	"rifle": {"right": Vector3(0.0, -0.04, 0.10), "left": Vector3(-0.01, -0.035, -0.18), "long": true},
	"shotgun": {"right": Vector3(0.0, -0.04, 0.10), "left": Vector3(-0.01, -0.035, -0.18), "long": true},
	"sniper": {"right": Vector3(0.0, -0.04, 0.12), "left": Vector3(-0.01, -0.035, -0.22), "long": true},
}


static func build_arms(parent: Node3D, preset_pos: Vector3, category: String = "rifle") -> Node3D:
	var mats := _make_materials()
	var layout: Dictionary = HAND_LAYOUT.get(category, HAND_LAYOUT["rifle"])
	var arms := Node3D.new()
	arms.name = "GunArms"
	arms.add_child(_make_arm(mats, preset_pos + (layout["right"] as Vector3), 1.0, bool(layout["long"])))
	arms.add_child(_make_arm(mats, preset_pos + (layout["left"] as Vector3), -1.0, bool(layout["long"])))
	parent.add_child(arms)
	return arms


# ===========================================================================
# Éclair de bouche (makeFlashTexture de WeaponViewModel.js)
# ===========================================================================
static func make_flash_texture(with_spikes: bool) -> ImageTexture:
	const S := 128
	var img := Image.create(S, S, false, Image.FORMAT_RGBA8)
	var spikes: Array = []
	if with_spikes:
		for i in range(7):
			var a := (float(i) / 7.0) * TAU + 0.35
			spikes.append({
				"c": cos(a),
				"s": sin(a),
				"len": 62.0 if i % 2 == 0 else 34.0,
			})
	for y in range(S):
		var dy := float(y) + 0.5 - 64.0
		for x in range(S):
			var dx := float(x) + 0.5 - 64.0
			var r := sqrt(dx * dx + dy * dy) / 62.0
			var br := 0.0
			var bg := 0.0
			var bb := 0.0
			var ba := 0.0
			if r <= 0.22:
				var t := clampf(r / 0.22, 0.0, 1.0)
				br = 255.0
				bg = lerpf(255.0, 232.0, t)
				bb = lerpf(240.0, 160.0, t)
				ba = lerpf(1.0, 0.95, t)
			elif r <= 0.5:
				var t := (r - 0.22) / 0.28
				br = 255.0
				bg = lerpf(232.0, 176.0, t)
				bb = lerpf(160.0, 64.0, t)
				ba = lerpf(0.95, 0.42, t)
			elif r <= 1.0:
				var t := (r - 0.5) / 0.5
				br = 255.0
				bg = lerpf(176.0, 120.0, t)
				bb = lerpf(64.0, 20.0, t)
				ba = lerpf(0.42, 0.0, t)
			# Émission additive : E = couleur * alpha
			var er := br * ba
			var eg := bg * ba
			var eb := bb * ba
			var total_a := ba
			for sp in spikes:
				var proj := dx * float(sp["c"]) + dy * float(sp["s"])
				var slen: float = float(sp["len"])
				if proj < 0.0 or proj > slen:
					continue
				var perp := absf(-dx * float(sp["s"]) + dy * float(sp["c"]))
				var halfw := 4.5 * (1.0 - proj / slen)
				if perp > halfw:
					continue
				var st := clampf(proj / slen, 0.0, 1.0)
				var sa := 0.95 * (1.0 - st)
				er += 255.0 * sa
				eg += lerpf(246.0, 150.0, st) * sa
				eb += lerpf(214.0, 32.0, st) * sa
				total_a = minf(1.0, total_a + sa)
			if total_a > 0.001:
				img.set_pixel(x, y, Color(
					clampf(er / total_a / 255.0, 0.0, 1.0),
					clampf(eg / total_a / 255.0, 0.0, 1.0),
					clampf(eb / total_a / 255.0, 0.0, 1.0),
					total_a
				))
	return ImageTexture.create_from_image(img)


static func make_flash_material(tex: Texture2D) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_texture = tex
	m.albedo_color = Color(1.0, 1.0, 1.0, 1.0)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.disable_receive_shadows = true
	return m


# ===========================================================================
# Impacts de balle : impact réaliste (trou irrégulier + éclat clair + fissures)
# ===========================================================================
static func make_impact_texture() -> ImageTexture:
	const S := 96
	var img := Image.create(S, S, false, Image.FORMAT_RGBA8)
	var col_hole := Color(0.065, 0.058, 0.050, 0.97)
	var col_rim := Color(0.80, 0.74, 0.64, 0.55)
	var col_crack := Color(0.11, 0.095, 0.08, 0.62)
	for y in range(S):
		var dy := (float(y) + 0.5 - 48.0) / 48.0
		for x in range(S):
			var dx := (float(x) + 0.5 - 48.0) / 48.0
			var r := sqrt(dx * dx + dy * dy)
			if r > 1.0:
				continue
			var ang := atan2(dy, dx)
			# Contour irrégulier du trou (bruit angulaire déterministe)
			var edge := 0.23 + 0.035 * sin(ang * 5.0 + 0.8) + 0.022 * sin(ang * 9.0 + 2.1) \
				+ 0.016 * sin(ang * 13.0 + 0.3)
			var in_hole := 1.0 - smoothstep(edge - 0.035, edge + 0.015, r)
			# Éclat clair (poussière de mur / peinture) juste autour du trou
			var rim := (1.0 - smoothstep(edge + 0.08, edge + 0.34, r)) * (1.0 - in_hole)
			rim *= 0.65 + 0.35 * sin(ang * 7.0 + 1.1)
			# Fissures radiales
			var crack := 0.0
			for k in range(5):
				var ca := float(k) * 1.2566 + 0.4
				var da := absf(wrapf(ang - ca, -PI, PI))
				if da < 0.085:
					var reach := 0.58 + 0.12 * sin(ang * 17.0 + float(k) * 2.3)
					if r < reach:
						crack = maxf(crack, (1.0 - r / reach) * 0.6 * (1.0 - da / 0.085))
			crack *= (1.0 - in_hole)
			# Halo de frottement sombre très diffus
			var halo := (1.0 - smoothstep(edge * 0.5, 0.95, r)) * 0.16 * (1.0 - in_hole)
			var col := Color(0, 0, 0, 0)
			var a := 0.0
			if halo > 0.001:
				col = Color(0.16, 0.14, 0.12)
				a = halo
			if rim > 0.001:
				col = col_rim
				a = maxf(a, rim * 0.55)
			if crack > 0.001:
				col = col.lerp(col_crack, clampf(crack * 2.2, 0.0, 1.0))
				a = maxf(a, crack)
			if in_hole > 0.001:
				col = col.lerp(col_hole, in_hole)
				a = maxf(a, in_hole * 0.97)
			if a > 0.001:
				img.set_pixel(x, y, Color(col.r, col.g, col.b, clampf(a, 0.0, 1.0)))
	return ImageTexture.create_from_image(img)


static var _impact_tex_shared: ImageTexture
static var _impact_mat_shared: StandardMaterial3D


## Matériau d'impact partagé (joueur + cibles) : créé une seule fois et
## précompilé au chargement pour éviter tout freeze au premier tir.
static func shared_impact_material() -> StandardMaterial3D:
	if _impact_mat_shared == null:
		_impact_tex_shared = make_impact_texture()
		_impact_mat_shared = make_impact_material(_impact_tex_shared)
	return _impact_mat_shared


static func make_impact_material(tex: Texture2D) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_texture = tex
	m.albedo_color = Color(1.0, 1.0, 1.0, 1.0)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.disable_receive_shadows = true
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	return m


# ===========================================================================
# Douille en laiton (_spawnShellCasing de combat.js)
# ===========================================================================
static func make_shell_mesh() -> CylinderMesh:
	var mesh := CylinderMesh.new()
	mesh.top_radius = 0.011
	mesh.bottom_radius = 0.013
	mesh.height = 0.034
	mesh.radial_segments = 6
	mesh.rings = 1
	return mesh


static func make_shell_material() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color("#c9a227")
	m.roughness = 0.35
	m.metallic = 0.85
	return m
