class_name Player
extends CharacterBody3D
## Contrôleur FPS — portage de js/game/player.js.
## Déplacement (course, sprint, sprint tactique double-Shift, marche tactique,
## accroupi, glissade, saut), vue souris, arme M4A1 hitscan avec recul,
## dispersion, rechargement, viseur (ADS), sons et viewmodel GLB.

signal ammo_changed(mag: int, reserve: int)
signal reload_changed(active: bool)
signal weapon_fired

# Viewmodel — placements exacts du web (WeaponViewModel.js / WeaponModels.js) :
# root animé (hanche → ADS) + maquette M4A1 placée au preset « rifle ».
const GUN_VIEW_LENGTH := 0.86
const GUN_ROOT_HIP := Vector3(0.20, -0.18, -0.40)
const GUN_ROOT_ADS := Vector3(0.02, -0.115, -0.32)
const GUN_PRESET_POS := Vector3(0.14, -0.15, -0.34)
const ADS_SIGHT_Z := -0.30
const MOUSE_SENS_BASE := 0.0021
const MAX_IMPACTS := 64
const WALL_BLOCK_DIST := 1.35
const WALL_BLOCK_MIN := 0.72
const WALL_BLOCK_POS := Vector3(0.15, -0.21, 0.03)
const WALL_BLOCK_PITCH := 1.15
const PUFF_POOL_SIZE := 72

var cfg: Dictionary = {}
var weapon: Dictionary = {}

# --- État joueur -----------------------------------------------------------
var yaw := 0.0
var pitch := 0.0
var recoil_pitch := 0.0
var recoil_yaw := 0.0
var health := GameSettings.PLAYER_MAX_HEALTH
var max_health := GameSettings.PLAYER_MAX_HEALTH
var armor := 0.0
var plates := 0
var money := int(GameSettings.GAME["br_start_money"])
var kills := 0
var deaths := 0
var alive := true
var spawn_point := Vector3.ZERO
var sites: Array = []
var mouse_sensitivity := 1.0

# --- Mouvement -------------------------------------------------------------
var crouching := false
var tactical_walk := false
var sprinting := false
var tactical_sprint := false
var tac_sprint_active := false
var tac_sprint_stamina := 5.0
var tac_sprint_exhausted := false
var _last_sprint_tap_ms := -1e9
var _tac_sprint_source := "key"
var gp_crouch_toggle := false
var pad_move := Vector2.ZERO
var pad_mag := 0.0
var _gp_device := -1
var _gp_look_calibrated := false
var _gp_look_bias := Vector2.ZERO
var _slide_timer := 0.0
var _slide_cooldown := 0.0
var _slide_vx := 0.0
var _slide_vz := 0.0
var _eye_height := 1.65
var _step_dist := 0.0
var _bob_time := 0.0

# --- Arme ------------------------------------------------------------------
var mag := 30
var reserve := 90
var fire_cooldown := 0.0
var reload_timer := 0.0
var ads := false
var _aim_t := 0.0
var _fire_bloom := 0.0
var _sway := Vector2.ZERO
var _vm_recoil_z := 0.0
var _vm_recoil_pitch := 0.0
var _flash_timer := 0.0
var _flash_max := 0.06
var _flash_star_mat: StandardMaterial3D
var _flash_core_mat: StandardMaterial3D
var _eject_local := Vector3.ZERO
var _shells: Array = []
var _shell_mesh: CylinderMesh
var _shell_mat: StandardMaterial3D

# --- Visée (ADS centrée style CoD : œilleton point rouge au centre écran) ---
var _gun_top_y := 0.0245
var _sight_local := Vector3(GUN_PRESET_POS.x, 0.075, GUN_PRESET_POS.z + 0.12)
var _ads_root := GUN_ROOT_ADS
var _optic: Node3D
var _wall_block := 0.0

# --- Échelles / hissage (player.js : climbLadder, mantle) ------------------
var climb_ladder_id := -1
var ladder_cooldown := 0.0
var ladder_climb_dir := 0
var climb_dist := 0.0
var mantle_timer := 0.0
var mantle_duration := 0.32
var mantle_from := Vector3.ZERO
var mantle_to := Vector3.ZERO
var mantle_ladder_id := -1

# --- Nœuds -----------------------------------------------------------------
var head: Node3D
var camera: Camera3D
var gun_root: Node3D
var gun_wrap: Node3D
var gun_arms: Node3D
var muzzle_flash: Node3D
var flash_light: OmniLight3D
var _muzzle_local := Vector3(0.0, 0.0, -0.4)
var shoot_sfx: AudioStreamPlayer
var reload_sfx: AudioStreamPlayer
var step_sfx: AudioStreamPlayer
var jump_sfx: AudioStreamPlayer
var slide_sfx: AudioStreamPlayer
var ladder_sfx: AudioStreamPlayer

var _step_streams_sand: Array[AudioStream] = []
var _step_streams_stone: Array[AudioStream] = []
var _impacts: Array[MeshInstance3D] = []
var _impact_mat: StandardMaterial3D
var _puff_pool: Array = []
var _puff_mats: Array[StandardMaterial3D] = []
var _puff_mesh: BoxMesh
var _puff_cursor := 0


func _ready() -> void:
	cfg = GameSettings.GAME
	weapon = GameSettings.WEAPON_M4A1
	add_to_group("player")
	collision_layer = 1
	collision_mask = 1
	floor_max_angle = deg_to_rad(46.0)
	floor_snap_length = 0.25
	_eye_height = float(cfg["player_eye_height"])
	tac_sprint_stamina = float(cfg["tac_sprint_duration"])
	mag = int(weapon["mag_size"])
	reserve = int(weapon["reserve_ammo"])
	_build_body()
	_build_viewmodel()
	_build_audio()
	_build_impact_assets()
	_apply_look()


func setup_arena(spawn_pos: Vector3, spawn_yaw: float, arena_sites: Array) -> void:
	spawn_point = spawn_pos
	global_position = spawn_pos + Vector3(0.0, 0.05, 0.0)
	yaw = spawn_yaw
	pitch = 0.0
	sites = arena_sites
	rotation.y = yaw
	_apply_look()


# ===========================================================================
# Construction des nœuds
# ===========================================================================
func _build_body() -> void:
	var shape := CapsuleShape3D.new()
	shape.radius = float(cfg["player_radius"])
	shape.height = float(cfg["player_height"])
	var cs := CollisionShape3D.new()
	cs.name = "BodyShape"
	cs.shape = shape
	cs.position = Vector3(0.0, shape.height * 0.5, 0.0)
	add_child(cs)

	head = Node3D.new()
	head.name = "Head"
	head.position = Vector3(0.0, _eye_height, 0.0)
	add_child(head)

	camera = Camera3D.new()
	camera.name = "Camera"
	camera.fov = GameSettings.VIEW_FOV
	camera.near = 0.05
	camera.far = 600.0
	camera.current = true
	head.add_child(camera)


func _build_viewmodel() -> void:
	gun_root = Node3D.new()
	gun_root.name = "GunRoot"
	gun_root.position = GUN_ROOT_HIP
	gun_root.rotation_order = EULER_ORDER_XYZ
	camera.add_child(gun_root)

	gun_wrap = Node3D.new()
	gun_wrap.name = "GunWrap"
	gun_wrap.position = GUN_PRESET_POS
	gun_root.add_child(gun_wrap)

	var model_path: String = str(weapon.get("model", ""))
	if model_path != "" and ResourceLoader.exists(model_path):
		var packed := load(model_path) as PackedScene
		if packed != null:
			var gun := packed.instantiate() as Node3D
			if gun != null:
				var raw := _combined_aabb(gun)
				var max_dim := maxf(raw.size.x, maxf(raw.size.y, raw.size.z))
				if max_dim > 0.0001:
					var s := GUN_VIEW_LENGTH / max_dim
					_gun_top_y = GUN_PRESET_POS.y + raw.size.y * s * 0.5
					var center := raw.get_center()
					var muzzle_raw := _find_muzzle_local(gun, raw)
					var centered := Node3D.new()
					centered.position = -center
					centered.add_child(gun)
					var orient := Node3D.new()
					orient.name = "Orient"
					orient.rotation.y = PI * 0.5
					orient.scale = Vector3(s, s, s)
					orient.add_child(centered)
					gun_wrap.add_child(orient)
					_disable_shadow_cast(gun)
					# Bouche du canon dans le repère de gun_root : rotation Y +90°
					# de (muzzleRaw - centre), mise à l'échelle puis preset « rifle ».
					_muzzle_local = Vector3(
						muzzle_raw.z - center.z,
						muzzle_raw.y - center.y,
						-(muzzle_raw.x - center.x)
					) * s + GUN_PRESET_POS
				else:
					gun.queue_free()

	# Bras et mains simulés (même repère que le root, cf. WeaponModels.js)
	gun_arms = ViewmodelExtras.build_arms(gun_root, GUN_PRESET_POS, str(weapon.get("category", "rifle")))

	# Viseur point rouge sur le rail + pose ADS centrée : l'œilleton se cale
	# exactement sur l'axe de la caméra (comme une visée CoD).
	_sight_local = Vector3(GUN_PRESET_POS.x, _gun_top_y + 0.052, GUN_PRESET_POS.z + 0.12)
	_ads_root = Vector3(-_sight_local.x, -_sight_local.y, ADS_SIGHT_Z - _sight_local.z)
	_build_optic()

	# Éclair de bouche additif (étoile + cœur), à la pointe du canon
	muzzle_flash = Node3D.new()
	muzzle_flash.name = "MuzzleFlash"
	muzzle_flash.position = _muzzle_local
	muzzle_flash.visible = false
	gun_root.add_child(muzzle_flash)

	var star_tex := ViewmodelExtras.make_flash_texture(true)
	var core_tex := ViewmodelExtras.make_flash_texture(false)
	_flash_star_mat = ViewmodelExtras.make_flash_material(star_tex)
	_flash_core_mat = ViewmodelExtras.make_flash_material(core_tex)
	# Opacité nulle au repos (les matériaux sont précompilés au démarrage)
	_flash_star_mat.albedo_color = Color(1.0, 1.0, 1.0, 0.0)
	_flash_core_mat.albedo_color = Color(1.0, 1.0, 1.0, 0.0)
	var star_mesh := QuadMesh.new()
	star_mesh.size = Vector2(0.36, 0.36)
	var star := MeshInstance3D.new()
	star.name = "FlashStar"
	star.mesh = star_mesh
	star.material_override = _flash_star_mat
	star.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	muzzle_flash.add_child(star)
	var core_mesh := QuadMesh.new()
	core_mesh.size = Vector2(0.16, 0.16)
	var core := MeshInstance3D.new()
	core.name = "FlashCore"
	core.mesh = core_mesh
	core.material_override = _flash_core_mat
	core.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	muzzle_flash.add_child(core)

	flash_light = OmniLight3D.new()
	flash_light.name = "MuzzleLight"
	flash_light.position = _muzzle_local + Vector3(0.0, 0.03, -0.10)
	flash_light.light_color = Color("#ffd9a0")
	flash_light.light_energy = 2.4
	flash_light.omni_range = 8.0
	flash_light.shadow_enabled = false
	flash_light.visible = false
	gun_root.add_child(flash_light)

	# Point d'éjection des douilles (décalé à droite de la bouche du canon)
	_eject_local = _muzzle_local + Vector3(0.09, 0.045, 0.02)
	_shell_mesh = ViewmodelExtras.make_shell_mesh()
	_shell_mat = ViewmodelExtras.make_shell_material()


func _build_optic() -> void:
	if gun_root == null:
		return
	if _optic != null and is_instance_valid(_optic):
		_optic.queue_free()
	_optic = Node3D.new()
	_optic.name = "RedDotSight"
	_optic.position = _sight_local
	gun_root.add_child(_optic)

	var body_mat := StandardMaterial3D.new()
	body_mat.albedo_color = Color("#171a1e")
	body_mat.roughness = 0.42
	body_mat.metallic = 0.65

	# Socle sur le rail + collier
	var base_mesh := BoxMesh.new()
	base_mesh.size = Vector3(0.034, 0.028, 0.088)
	var base := MeshInstance3D.new()
	base.name = "SightBase"
	base.mesh = base_mesh
	base.material_override = body_mat
	base.position = Vector3(0.0, -0.047, -0.006)
	base.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_optic.add_child(base)
	var clamp_mesh := BoxMesh.new()
	clamp_mesh.size = Vector3(0.048, 0.014, 0.06)
	var clamp := MeshInstance3D.new()
	clamp.mesh = clamp_mesh
	clamp.material_override = body_mat
	clamp.position = Vector3(0.0, -0.058, -0.006)
	clamp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_optic.add_child(clamp)

	# Lunette (anneau) : double tore pour donner du volume au boîtier
	for ring_data in [[0.040, 0.030, 0.006], [0.042, 0.029, -0.012]]:
		var torus := TorusMesh.new()
		torus.outer_radius = float(ring_data[0])
		torus.inner_radius = float(ring_data[1])
		torus.rings = 32
		torus.ring_segments = 12
		var ring := MeshInstance3D.new()
		ring.mesh = torus
		ring.material_override = body_mat
		ring.rotation.x = PI * 0.5
		ring.position = Vector3(0.0, 0.0, float(ring_data[2]))
		ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_optic.add_child(ring)
	# Joues latérales du boîtier
	for side in [-1.0, 1.0]:
		var cheek_mesh := BoxMesh.new()
		cheek_mesh.size = Vector3(0.012, 0.028, 0.03)
		var cheek := MeshInstance3D.new()
		cheek.mesh = cheek_mesh
		cheek.material_override = body_mat
		cheek.position = Vector3(side * 0.038, -0.018, -0.006)
		cheek.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_optic.add_child(cheek)

	# Lentille teintée (légèrement bleutée, quasi transparente)
	var lens_mesh := CylinderMesh.new()
	lens_mesh.top_radius = 0.0295
	lens_mesh.bottom_radius = 0.0295
	lens_mesh.height = 0.002
	lens_mesh.radial_segments = 24
	lens_mesh.rings = 1
	var lens_mat := StandardMaterial3D.new()
	lens_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	lens_mat.albedo_color = Color(0.55, 0.82, 0.95, 0.06)
	lens_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	lens_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var lens := MeshInstance3D.new()
	lens.name = "SightLens"
	lens.mesh = lens_mesh
	lens.material_override = lens_mat
	lens.rotation.x = PI * 0.5
	lens.position = Vector3(0.0, 0.0, -0.004)
	lens.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_optic.add_child(lens)

	# Point rouge lumineux + halo additif (centré sur l'axe de visée)
	var dot_mat := StandardMaterial3D.new()
	dot_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	dot_mat.albedo_color = Color("#ff2b1e")
	var dot_mesh := SphereMesh.new()
	dot_mesh.radius = 0.0024
	dot_mesh.height = 0.0048
	dot_mesh.radial_segments = 8
	dot_mesh.rings = 4
	var dot := MeshInstance3D.new()
	dot.name = "RedDot"
	dot.mesh = dot_mesh
	dot.material_override = dot_mat
	dot.position = Vector3(0.0, 0.0, 0.002)
	dot.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_optic.add_child(dot)

	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 0.22, 1.0])
	grad.colors = PackedColorArray([
		Color(1.0, 0.28, 0.18, 0.80),
		Color(1.0, 0.18, 0.10, 0.26),
		Color(1.0, 0.15, 0.08, 0.0),
	])
	var glow_tex := GradientTexture2D.new()
	glow_tex.gradient = grad
	glow_tex.width = 64
	glow_tex.height = 64
	glow_tex.fill = GradientTexture2D.FILL_RADIAL
	glow_tex.fill_from = Vector2(0.5, 0.5)
	glow_tex.fill_to = Vector2(1.0, 1.0)
	var glow_mat := StandardMaterial3D.new()
	glow_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	glow_mat.albedo_texture = glow_tex
	glow_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	glow_mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	glow_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	glow_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	var glow_mesh := QuadMesh.new()
	glow_mesh.size = Vector2(0.022, 0.022)
	var glow := MeshInstance3D.new()
	glow.name = "RedDotGlow"
	glow.mesh = glow_mesh
	glow.material_override = glow_mat
	glow.position = Vector3(0.0, 0.0, 0.001)
	glow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_optic.add_child(glow)


func _build_audio() -> void:
	shoot_sfx = AudioStreamPlayer.new()
	shoot_sfx.name = "ShootSfx"
	shoot_sfx.stream = _load_stream(str(weapon.get("shot_sound", "")))
	shoot_sfx.max_polyphony = 4
	shoot_sfx.volume_db = -4.0
	add_child(shoot_sfx)

	reload_sfx = AudioStreamPlayer.new()
	reload_sfx.name = "ReloadSfx"
	reload_sfx.stream = _load_stream(str(weapon.get("reload_sound", "")))
	reload_sfx.volume_db = -4.0
	add_child(reload_sfx)

	step_sfx = AudioStreamPlayer.new()
	step_sfx.name = "StepSfx"
	step_sfx.volume_db = -10.0
	add_child(step_sfx)

	# Saut (player_jump.ogg, volume 0,7) et glissade (Fast_tactical_slide.ogg, 0,82)
	jump_sfx = AudioStreamPlayer.new()
	jump_sfx.name = "JumpSfx"
	jump_sfx.stream = _load_stream("res://assets/sfx/player_jump.ogg")
	jump_sfx.volume_db = -3.0
	add_child(jump_sfx)

	slide_sfx = AudioStreamPlayer.new()
	slide_sfx.name = "SlideSfx"
	slide_sfx.stream = _load_stream("res://assets/sfx/Fast_tactical_slide.ogg")
	slide_sfx.volume_db = -1.7
	add_child(slide_sfx)

	# Échelle métallique (up_to_metal_ladder.ogg, volume 0,82)
	ladder_sfx = AudioStreamPlayer.new()
	ladder_sfx.name = "LadderSfx"
	ladder_sfx.stream = _load_stream("res://assets/sfx/up_to_metal_ladder.ogg")
	ladder_sfx.volume_db = -1.7
	add_child(ladder_sfx)


func _build_impact_assets() -> void:
	_impact_mat = ViewmodelExtras.shared_impact_material()
	# Pool de poussière d'impact : maillages + 2 matériaux partagés créés une
	# fois au démarrage (plus aucune allocation de matériau au moment de tirer).
	_puff_mesh = BoxMesh.new()
	_puff_mesh.size = Vector3(0.03, 0.03, 0.03)
	for col in [Color(0.86, 0.79, 0.64, 0.95), Color(0.56, 0.49, 0.39, 0.95)]:
		var pm := StandardMaterial3D.new()
		pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		pm.albedo_color = col
		pm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_puff_mats.append(pm)
	var fx_parent := get_parent()
	if fx_parent == null:
		fx_parent = self
	for i in range(PUFF_POOL_SIZE):
		var pmi := MeshInstance3D.new()
		pmi.name = "ImpactPuff%d" % i
		pmi.mesh = _puff_mesh
		pmi.material_override = _puff_mats[0]
		pmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		pmi.visible = false
		fx_parent.add_child(pmi)
		_puff_pool.append({
			"mesh": pmi, "active": false, "vel": Vector3.ZERO, "spin": Vector3.ZERO,
			"life": 0.0, "max_life": 1.0, "scale": 1.0,
		})

	for i in range(1, 4):
		var sand := _load_stream("res://assets/sfx/step_sand_%d.ogg" % i)
		if sand != null:
			_step_streams_sand.append(sand)
		var stone := _load_stream("res://assets/sfx/step_stone_%d.ogg" % i)
		if stone != null:
			_step_streams_stone.append(stone)


func _load_stream(path: String) -> AudioStream:
	if path == "" or not ResourceLoader.exists(path):
		return null
	return load(path) as AudioStream


func _combined_aabb(root: Node, parent_xform: Transform3D = Transform3D.IDENTITY) -> AABB:
	var has_value := false
	var result := AABB()
	var stack: Array = [[root, parent_xform]]
	while not stack.is_empty():
		var item: Array = stack.pop_back()
		var n: Node = item[0]
		var px: Transform3D = item[1]
		var local := px
		if n is Node3D:
			local = px * (n as Node3D).transform
		if n is MeshInstance3D and (n as MeshInstance3D).mesh != null:
			var a: AABB = local * (n as MeshInstance3D).mesh.get_aabb()
			if not has_value:
				result = a
				has_value = true
			else:
				result = result.merge(a)
		for child in n.get_children():
			stack.append([child, local])
	return result


func _disable_shadow_cast(node: Node) -> void:
	if node is MeshInstance3D:
		(node as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for child in node.get_children():
		_disable_shadow_cast(child)


func _find_muzzle_local(root: Node3D, raw: AABB) -> Vector3:
	# Équivalent de findMuzzleLocal (WeaponModels.js) : moyenne des sommets
	# situés à l'extrémité avant (+X) du modèle, dans le repère de root.
	var tol: float = maxf(0.01, raw.size.x * 0.01)
	var max_x := raw.position.x + raw.size.x
	var sum := Vector3.ZERO
	var count := 0
	var stack: Array = [[root, Transform3D.IDENTITY]]
	while not stack.is_empty():
		var item: Array = stack.pop_back()
		var n: Node = item[0]
		var px: Transform3D = item[1]
		var local := px
		if n != root and n is Node3D:
			local = px * (n as Node3D).transform
		if n is MeshInstance3D and (n as MeshInstance3D).mesh != null:
			var faces: PackedVector3Array = (n as MeshInstance3D).mesh.get_faces()
			for v in faces:
				var p: Vector3 = local * v
				if p.x >= max_x - tol:
					sum += p
					count += 1
		for child in n.get_children():
			stack.append([child, local])
	if count > 0:
		return sum / float(count)
	return Vector3(max_x, raw.get_center().y, raw.get_center().z)


# ===========================================================================
# Entrées
# ===========================================================================
func _unhandled_input(event: InputEvent) -> void:
	if not alive:
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var m := event as InputEventMouseMotion
		var ads_factor := 1.0
		if ads:
			ads_factor = maxf(0.4, camera.fov / GameSettings.VIEW_FOV)
		var sens := MOUSE_SENS_BASE * mouse_sensitivity * ads_factor
		yaw -= m.relative.x * sens
		pitch -= m.relative.y * sens
		pitch = clampf(pitch, -1.45, 1.45)
		_add_sway(m.relative.x, m.relative.y)
	elif event is InputEventKey and event.pressed and not event.echo:
		var k := event as InputEventKey
		if k.physical_keycode == KEY_SHIFT:
			var now := Time.get_ticks_msec()
			if now - _last_sprint_tap_ms < 340:
				_try_start_tactical_sprint()
			_last_sprint_tap_ms = now


# ===========================================================================
# Boucle physique
# ===========================================================================
func _physics_process(dt: float) -> void:
	if not alive:
		return

	if _slide_cooldown > 0.0:
		_slide_cooldown = maxf(0.0, _slide_cooldown - dt)

	# Manette : sticks analogiques (gauche = déplacement, droit = visée).
	var joy_device := _get_joypad()
	if joy_device != -1:
		pad_move = _radial_deadzone(
			Input.get_joy_axis(joy_device, JOY_AXIS_LEFT_X),
			Input.get_joy_axis(joy_device, JOY_AXIS_LEFT_Y),
			GameSettings.GP_MOVE_DEADZONE,
			GameSettings.GP_MOVE_EXPONENT
		)
		var look := _read_pad_look(joy_device)
		if look.length_squared() > 0.0:
			var scope_mult := 1.0
			if ads:
				scope_mult = maxf(0.5, float(weapon["ads_fov"]) / GameSettings.VIEW_FOV)
			var look_speed: float = GameSettings.GP_LOOK_SENS * scope_mult
			yaw -= look.x * look_speed * dt
			pitch -= look.y * look_speed * 0.78 * dt
			pitch = clampf(pitch, -1.42, 1.42)
			_add_sway(look.x * 16.0, look.y * 16.0)
	else:
		pad_move = Vector2.ZERO
		_gp_look_calibrated = false
	pad_mag = pad_move.length()

	# Entrées clavier/souris + stick gauche (additionnées comme dans player.js)
	var kb_input := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var kb_moving := kb_input.length() > 0.04
	var pad_moving := pad_mag > 0.04
	var pad_silent_walk := pad_moving and not kb_moving and pad_mag < GameSettings.GP_WALK_MAX
	var pad_sprint := pad_moving and not kb_moving and pad_mag >= GameSettings.GP_SPRINT_THRESHOLD

	var fwd := -kb_input.y - pad_move.y
	var strafe := kb_input.x + pad_move.x
	var raw_len := sqrt(fwd * fwd + strafe * strafe)
	var is_moving := raw_len > 0.04
	var forward_input := fwd > 0.15
	var shift_held := Input.is_action_pressed("sprint")
	var alt_held := Input.is_action_pressed("tactical_walk")
	var crouch_key := Input.is_action_pressed("crouch")

	if Input.is_action_just_pressed("tactical_sprint"):
		_try_start_tactical_sprint("pad")

	tactical_walk = alt_held or pad_silent_walk
	ads = Input.is_action_pressed("aim") and reload_timer <= 0.0 and _slide_timer <= 0.0
	if ads:
		tac_sprint_active = false

	# Accroupi manette (B) : bascule, ou glissade si le joueur sprinte
	if not _tacmap_open() and Input.is_action_just_pressed("crouch_pad"):
		var slide_ok := _slide_timer <= 0.0 and _slide_cooldown <= 0.0 and is_on_floor() \
			and forward_input and not tactical_walk and not ads
		if slide_ok and (sprinting or tactical_sprint or tac_sprint_active or pad_sprint or shift_held):
			_start_slide()
			gp_crouch_toggle = false
		else:
			gp_crouch_toggle = not gp_crouch_toggle

	# Déclenchement de la glissade : accroupi pendant un sprint
	if Input.is_action_just_pressed("crouch") and _slide_timer <= 0.0 and _slide_cooldown <= 0.0 \
			and is_on_floor() and forward_input and (sprinting or tactical_sprint or shift_held) \
			and not tactical_walk and not ads:
		_start_slide()

	if _slide_timer > 0.0:
		crouching = true
	else:
		crouching = crouch_key or gp_crouch_toggle

	# Sprint tactique (double Shift clavier / L3 manette) : durée limitée + recharge
	if tac_sprint_active:
		if crouching or tactical_walk or not forward_input or ads:
			tac_sprint_active = false
		elif _tac_sprint_source == "pad":
			if pad_mag < 0.3:
				tac_sprint_active = false
		elif not shift_held:
			tac_sprint_active = false
	if tac_sprint_active:
		tac_sprint_stamina = maxf(0.0, tac_sprint_stamina - dt)
		if tac_sprint_stamina <= 0.0:
			tac_sprint_active = false
			tac_sprint_exhausted = true
	else:
		tac_sprint_stamina = minf(
			float(cfg["tac_sprint_duration"]),
			tac_sprint_stamina + float(cfg["tac_sprint_recharge"]) * dt
		)
		if tac_sprint_exhausted and tac_sprint_stamina >= float(cfg["tac_sprint_player_restart"]):
			tac_sprint_exhausted = false

	tactical_sprint = tac_sprint_active and is_moving and forward_input and not crouching and not tactical_walk and not ads
	sprinting = not tactical_sprint and is_moving and forward_input and not crouching and not tactical_walk and not ads and (shift_held or pad_sprint)

	# Vitesse cible (identique à player.js)
	var speed := float(cfg["run_speed"])
	if crouching:
		speed = float(cfg["crouch_speed"])
	elif tactical_walk:
		speed = float(cfg["tactical_walk_speed"])
	elif tactical_sprint:
		speed = float(cfg["tactical_sprint_speed"])
	elif sprinting:
		speed = float(cfg["sprint_speed"])
	speed *= float(weapon.get("move_speed_mult", 1.0))
	if ads:
		speed *= 0.68

	# Direction de déplacement normalisée (échelles / hissage, comme player.js)
	var move_dir := Vector2.ZERO
	if raw_len > 0.04:
		var nf := fwd / raw_len
		var ns := strafe / raw_len
		var sin_y := sin(yaw)
		var cos_y := cos(yaw)
		move_dir = Vector2(-sin_y * nf + cos_y * ns, -cos_y * nf - sin_y * ns)

	# Échelles & hissage : état 1 = accroché, 2 = hissage en cours (déplacement géré)
	var ladder_state := _update_ladders(dt, move_dir, raw_len)

	var was_sliding := _slide_timer > 0.0
	var slide_plan_speed := 0.0
	if ladder_state == 0:
		if _slide_timer > 0.0:
			_slide_timer = maxf(0.0, _slide_timer - dt)
			var k: float = maxf(0.0, _slide_timer / float(cfg["slide_duration"]))
			var plan := Vector3(_slide_vx, 0.0, _slide_vz) * (0.35 + 0.65 * k)
			velocity.x = plan.x
			velocity.z = plan.z
			slide_plan_speed = plan.length()
			if _slide_timer <= 0.0:
				_end_slide()
		elif raw_len > 0.04:
			var clamped: float = minf(1.0, raw_len)
			var nf2 := fwd / raw_len
			var ns2 := strafe / raw_len
			var sin_y2 := sin(yaw)
			var cos_y2 := cos(yaw)
			velocity.x = (-sin_y2 * nf2 + cos_y2 * ns2) * speed * clamped
			velocity.z = (-cos_y2 * nf2 - sin_y2 * ns2) * speed * clamped
		else:
			velocity.x = move_toward(velocity.x, 0.0, 60.0 * dt)
			velocity.z = move_toward(velocity.z, 0.0, 60.0 * dt)

		# Saut + gravité
		if Input.is_action_just_pressed("jump") and is_on_floor() and not crouching and _slide_timer <= 0.0:
			velocity.y = float(cfg["jump_velocity"])
			if jump_sfx != null and jump_sfx.stream != null:
				jump_sfx.pitch_scale = randf_range(0.96, 1.04)
				jump_sfx.play()
		else:
			if not is_on_floor():
				velocity.y -= float(cfg["gravity"]) * dt
			elif velocity.y < 0.0:
				velocity.y = 0.0

		move_and_slide()
		if alive:
			_check_glass_collision()

	if was_sliding and _slide_timer > 0.0 and ladder_state == 0:
		var actual := Vector2(velocity.x, velocity.z).length()
		if actual < slide_plan_speed * 0.25:
			_end_slide()

	# Hauteur des yeux (accroupi / debout)
	var target_eye: float = float(cfg["player_crouch_eye_height"]) if crouching else float(cfg["player_eye_height"])
	_eye_height = lerpf(_eye_height, target_eye, 1.0 - exp(-14.0 * dt))
	head.position.y = _eye_height

	# Pas (seulement en course / sprint, pas en marche tactique ni accroupi)
	if ladder_state == 0 and is_on_floor() and not tactical_walk and not crouching \
			and _slide_timer <= 0.0 and raw_len > 0.55:
		var moved := Vector2(velocity.x, velocity.z).length() * dt
		_step_dist += moved
		var threshold: float = 2.3
		if tactical_sprint:
			threshold = 2.9
		elif sprinting:
			threshold = 2.6
		if _step_dist > threshold:
			_step_dist = 0.0
			_play_footstep(1.25 if tactical_sprint else (1.1 if sprinting else 1.0))

	# Sécurité : ne jamais tomber hors du monde
	if global_position.y < -20.0:
		global_position = spawn_point + Vector3(0.0, 0.05, 0.0)
		velocity = Vector3.ZERO

	_update_weapon(dt)
	_apply_look()
	_update_wall_block(dt)


# ===========================================================================
# Échelles & hissage (portage de player.js : climbLadder, mantleTimer)
# ===========================================================================
func _ladder_by_id(id: int) -> Dictionary:
	if id < 0:
		return {}
	var builder := get_tree().get_first_node_in_group("arena_builder")
	if builder == null:
		return {}
	var arr: Array = builder.get("ladders")
	if id >= 0 and id < arr.size():
		return arr[id]
	return {}


func _start_mantle(to: Vector3, ladder_id: int = -1) -> void:
	mantle_timer = 0.32
	mantle_duration = 0.32
	mantle_from = global_position
	mantle_to = to
	mantle_ladder_id = ladder_id
	velocity = Vector3.ZERO
	ads = false


func _play_ladder_sound(descending: bool) -> void:
	if ladder_sfx == null or ladder_sfx.stream == null:
		return
	ladder_sfx.pitch_scale = (0.86 if descending else 0.97) + randf() * 0.08
	ladder_sfx.play()


## Retourne 0 = déplacement normal, 1 = accroché à une échelle, 2 = hissage.
func _update_ladders(dt: float, move_dir: Vector2, raw_len: float) -> int:
	if ladder_cooldown > 0.0:
		ladder_cooldown = maxf(0.0, ladder_cooldown - dt)
	var builder := get_tree().get_first_node_in_group("arena_builder")
	if builder == null:
		return 0

	# Saut pour quitter l'échelle (Espace / A) : écart vers l'extérieur + impulsion
	if climb_ladder_id >= 0 and mantle_timer <= 0.0 and Input.is_action_just_pressed("jump"):
		var lj: Dictionary = _ladder_by_id(climb_ladder_id)
		if not lj.is_empty():
			global_position -= Vector3(float(lj["in_x"]), 0.0, float(lj["in_z"])) * 0.42
			velocity = Vector3(0.0, float(cfg["jump_velocity"]) * 0.62, 0.0)
			climb_ladder_id = -1
			ladder_climb_dir = 0
			ladder_cooldown = 0.35
			if jump_sfx != null and jump_sfx.stream != null:
				jump_sfx.pitch_scale = randf_range(0.96, 1.04)
				jump_sfx.play()
			return 0

	# Hissage en cours : trajet interpolé vers le rebord (smoothstep)
	if mantle_timer > 0.0:
		mantle_timer = maxf(0.0, mantle_timer - dt)
		var t := 1.0 - mantle_timer / maxf(0.01, mantle_duration)
		var k := t * t * (3.0 - 2.0 * t)
		var pos := global_position
		pos.x = lerpf(mantle_from.x, mantle_to.x, k)
		pos.z = lerpf(mantle_from.z, mantle_to.z, k)
		pos.y = lerpf(mantle_from.y, mantle_to.y, minf(1.0, k * 1.35))
		global_position = pos
		velocity = Vector3.ZERO
		if mantle_timer <= 0.0:
			global_position = mantle_to
			if mantle_ladder_id >= 0:
				climb_ladder_id = mantle_ladder_id
				mantle_ladder_id = -1
				ladder_cooldown = 0.0
			else:
				mantle_ladder_id = -1
		return 2

	# Détection de l'échelle (zone devant le mur, rattrapage d'approche de biais)
	var ladder: Dictionary = builder.call("get_ladder_at", global_position)
	if ladder.is_empty() and ladder_cooldown <= 0.0 and raw_len > 0.2:
		var near: Dictionary = builder.call("get_ladder_near", global_position, 1.45)
		if not near.is_empty():
			var dot_near: float = move_dir.x * float(near["in_x"]) + move_dir.y * float(near["in_z"])
			if dot_near > 0.35:
				ladder = near

	if not ladder.is_empty() and ladder_cooldown <= 0.0:
		var lid := int(ladder["id"])
		var toward: float = move_dir.x * float(ladder["in_x"]) + move_dir.y * float(ladder["in_z"])
		var exit_y := float(ladder["exit_y"])
		var top_y := float(ladder["top_y"])
		var on_roof_level := absf(global_position.y - exit_y) < 0.55
		if climb_ladder_id != lid:
			if on_roof_level:
				# Depuis le toit : marcher vers la façade → hissage par-dessus l'acrotère
				if is_on_floor() and raw_len > 0.2 and toward < -0.25:
					_start_mantle(Vector3(float(ladder["x"]), top_y - 0.06, float(ladder["z"])), lid)
					return 2
			elif raw_len > 0.2 and toward > 0.25 and global_position.y < top_y - 0.15:
				climb_ladder_id = lid

	# Montée / descente fluide, verrouillé sur l'axe de l'échelle
	if climb_ladder_id >= 0:
		var l: Dictionary = _ladder_by_id(climb_ladder_id)
		if l.is_empty() or ladder.is_empty() or int(ladder["id"]) != climb_ladder_id:
			climb_ladder_id = -1
			ladder_climb_dir = 0
			return 0
		var toward2: float = move_dir.x * float(l["in_x"]) + move_dir.y * float(l["in_z"])
		var exit_y2 := float(l["exit_y"])
		var top_y2 := float(l["top_y"])
		var base_y := float(l["base_y"])
		var pos2 := global_position
		var k2 := minf(1.0, dt * 16.0)
		pos2.x += (float(l["x"]) - pos2.x) * k2
		pos2.z += (float(l["z"]) - pos2.z) * k2
		var climb := 1 if toward2 > 0.2 else (-1 if toward2 < -0.2 else 0)
		if climb != 0:
			var prev_y := pos2.y
			pos2.y = clampf(pos2.y + float(climb) * float(cfg["ladder_speed"]) * dt, base_y, top_y2)
			var moved_y := absf(pos2.y - prev_y)
			climb_dist += moved_y
			if moved_y > 0.0005:
				if climb > 0:
					if ladder_climb_dir != 1:
						ladder_climb_dir = 1
						climb_dist = 0.0
						_play_ladder_sound(false)
					elif climb_dist > 1.7:
						climb_dist = 0.0
						_play_ladder_sound(false)
				else:
					if ladder_climb_dir != -1:
						ladder_climb_dir = -1
						climb_dist = 0.0
						_play_ladder_sound(true)
					elif climb_dist > 1.7:
						climb_dist = 0.0
						_play_ladder_sound(true)
		global_position = pos2
		velocity = Vector3.ZERO
		sprinting = false
		tactical_sprint = false
		tac_sprint_active = false
		ads = false
		if pos2.y >= top_y2 - 0.01 and climb > 0:
			# Haut de l'échelle : bascule fluide sur le toit
			_start_mantle(Vector3(float(l["exit_x"]), exit_y2, float(l["exit_z"])), -1)
			climb_ladder_id = -1
			ladder_climb_dir = 0
			return 2
		elif pos2.y <= base_y + 0.01 and climb < 0:
			# Bas de l'échelle : pieds au sol
			pos2.y = base_y
			global_position = pos2
			climb_ladder_id = -1
			ladder_cooldown = 0.2
			ladder_climb_dir = 0
			return 0
		return 1
	return 0


func _process(dt: float) -> void:
	# Éclair de bouche : fondu additif sur 60 ms (comme WeaponViewModel.update)
	if _flash_timer > 0.0:
		_flash_timer = maxf(0.0, _flash_timer - dt)
		var k := _flash_timer / _flash_max
		if _flash_star_mat != null:
			_flash_star_mat.albedo_color = Color(1.0, 1.0, 1.0, k * 0.95)
			_flash_core_mat.albedo_color = Color(1.0, 1.0, 1.0, k)
		flash_light.light_energy = 2.4 * k
		if _flash_timer <= 0.0:
			muzzle_flash.visible = false
			flash_light.visible = false
	_update_shells(dt)
	_update_impact_puffs(dt)

	# Récupération du recul (caméra + viewmodel, comme le web)
	var rec := 1.0 - exp(-9.0 * dt)
	recoil_pitch = lerpf(recoil_pitch, 0.0, rec)
	recoil_yaw = lerpf(recoil_yaw, 0.0, rec)
	_fire_bloom = lerpf(_fire_bloom, 0.0, 1.0 - exp(-10.0 * dt))
	_sway = _sway.lerp(Vector2.ZERO, minf(1.0, dt * 10.0))
	_vm_recoil_z = lerpf(_vm_recoil_z, 0.0, minf(1.0, dt * 16.0))
	_vm_recoil_pitch = lerpf(_vm_recoil_pitch, 0.0, minf(1.0, dt * 14.0))

	# Visée (ADS) : transition douce du FOV (72 base, élargi sprint/glissade)
	var ads_target := 1.0 if ads else 0.0
	_aim_t = lerpf(_aim_t, ads_target, minf(1.0, dt * 14.0))
	var target_fov: float = float(weapon["ads_fov"]) if ads else GameSettings.VIEW_FOV
	if not ads:
		if _slide_timer > 0.0:
			var sl_k := clampf(_slide_timer / float(cfg["slide_duration"]), 0.0, 1.0)
			target_fov = 72.0 + 5.0 + 5.0 * sl_k
		elif tactical_sprint:
			target_fov = 72.0 + 6.0
		elif sprinting:
			target_fov = 72.0 + 3.0
	camera.fov = lerpf(camera.fov, target_fov, minf(1.0, dt * 12.0))
	if absf(camera.fov - target_fov) < 0.06:
		camera.fov = target_fov
	_update_viewmodel(dt)


# ===========================================================================
# Mouvement : helpers
# ===========================================================================
func _tacmap_open() -> bool:
	var arena := get_parent()
	if arena == null:
		return false
	var h: Variant = arena.get("hud")
	if h != null and h.has_method("is_tacmap_open"):
		return bool(h.call("is_tacmap_open"))
	return false


## Traversée d'une vitre au contact (marche, saut, glissade) : même test AABB
## que _checkGlassCollision de combat.js.
func _check_glass_collision() -> void:
	var builder := get_tree().get_first_node_in_group("arena_builder")
	if builder == null:
		return
	var panes: Array = builder.get("glass_panes")
	if panes.is_empty():
		return
	var r: float = float(cfg["player_radius"])
	var h: float = 1.26 if crouching else float(cfg["player_height"])
	var p := global_position
	for i in range(panes.size()):
		var pane: Dictionary = panes[i]
		if bool(pane["broken"]):
			continue
		var ctr: Vector3 = pane["center"]
		var sz: Vector3 = pane["size"]
		var hx := sz.x * 0.5
		var hy := sz.y * 0.5
		var hz := sz.z * 0.5
		if p.x + r < ctr.x - hx or p.x - r > ctr.x + hx:
			continue
		if p.z + r < ctr.z - hz or p.z - r > ctr.z + hz:
			continue
		if p.y + h < ctr.y - hy or p.y > ctr.y + hy:
			continue
		var point := Vector3(
			clampf(p.x, ctr.x - hx, ctr.x + hx),
			clampf(p.y + h * 0.5, ctr.y - hy, ctr.y + hy),
			clampf(p.z, ctr.z - hz, ctr.z + hz)
		)
		var normal := Vector3.ZERO
		if absf(point.x - ctr.x) >= hx - 0.002:
			normal = Vector3(signf(p.x - ctr.x), 0.0, 0.0)
		elif absf(point.z - ctr.z) >= hz - 0.002:
			normal = Vector3(0.0, 0.0, signf(p.z - ctr.z))
		builder.call("break_glass", i, point, normal)


func _get_joypad() -> int:
	var pads := Input.get_connected_joypads()
	if pads.is_empty():
		_gp_device = -1
		return -1
	if not pads.has(_gp_device):
		_gp_device = int(pads[0])
		_gp_look_calibrated = false
		_gp_look_bias = Vector2.ZERO
	return _gp_device


func _radial_deadzone(x: float, y: float, deadzone: float, exponent: float) -> Vector2:
	var mag := sqrt(x * x + y * y)
	if mag < deadzone:
		return Vector2.ZERO
	var clamped: float = minf(1.0, (mag - deadzone) / (1.0 - deadzone))
	var curved: float = pow(clamped, exponent)
	return Vector2(x, y) * (curved / mag)


func _read_pad_look(device: int) -> Vector2:
	var rx := Input.get_joy_axis(device, JOY_AXIS_RIGHT_X)
	var ry := Input.get_joy_axis(device, JOY_AXIS_RIGHT_Y)
	var raw_mag := sqrt(rx * rx + ry * ry)
	# Apprentissage du point de repos du stick droit (dérive d'une manette usée),
	# comme GamepadManager.poll dans js/core/gamepad.js.
	if not _gp_look_calibrated:
		if raw_mag < 0.45:
			_gp_look_bias = Vector2(rx, ry)
			_gp_look_calibrated = true
	elif raw_mag < 0.3:
		var rate := 0.01 if raw_mag < 0.08 else 0.0008
		_gp_look_bias.x += (rx - _gp_look_bias.x) * rate
		_gp_look_bias.y += (ry - _gp_look_bias.y) * rate
	var look := _radial_deadzone(
		rx - _gp_look_bias.x,
		ry - _gp_look_bias.y,
		GameSettings.GP_LOOK_DEADZONE,
		GameSettings.GP_LOOK_EXPONENT
	)
	if look.length() < 0.012:
		return Vector2.ZERO
	return look


func _try_start_tactical_sprint(source: String = "key") -> void:
	if not alive or crouching or tactical_walk or ads or _slide_timer > 0.0:
		return
	if tac_sprint_exhausted:
		return
	if tac_sprint_stamina < float(cfg["tac_sprint_min"]):
		return
	if source == "pad":
		if _gp_device == -1 or pad_mag < 0.3 or -pad_move.y < 0.15:
			return
	elif not Input.is_action_pressed("move_forward"):
		return
	tac_sprint_active = true
	_tac_sprint_source = source


func _start_slide() -> void:
	var dir := Vector3(velocity.x, 0.0, velocity.z)
	if dir.length() < 1.0:
		dir = Vector3(-sin(yaw), 0.0, -cos(yaw))
	dir = dir.normalized()
	var cur_speed := Vector2(velocity.x, velocity.z).length()
	cur_speed = maxf(cur_speed, float(cfg["run_speed"]) * float(weapon.get("move_speed_mult", 1.0)))
	_slide_vx = dir.x * cur_speed * float(cfg["slide_speed_mult"])
	_slide_vz = dir.z * cur_speed * float(cfg["slide_speed_mult"])
	_slide_timer = float(cfg["slide_duration"])
	tac_sprint_active = false
	if slide_sfx != null and slide_sfx.stream != null:
		slide_sfx.pitch_scale = randf_range(0.97, 1.03)
		slide_sfx.play()


func _end_slide() -> void:
	_slide_timer = 0.0
	_slide_vx = 0.0
	_slide_vz = 0.0
	_slide_cooldown = float(cfg["slide_cooldown"])


func _apply_look() -> void:
	rotation.y = yaw
	if head == null:
		return
	head.rotation.x = clampf(pitch + recoil_pitch, -1.45, 1.45)
	head.rotation.y = recoil_yaw
	if camera != null:
		var roll := 0.0
		if _slide_timer > 0.0:
			var slide_k := clampf(_slide_timer / float(cfg["slide_duration"]), 0.0, 1.0)
			roll = sin(slide_k * PI) * float(cfg["slide_camera_roll"])
		camera.rotation.z = roll


func _play_footstep(vol_mult: float) -> void:
	var stream: AudioStream = null
	var in_site := false
	for site in sites:
		var c: Vector3 = site["center"]
		var r: float = float(site["radius"])
		if Vector2(global_position.x - c.x, global_position.z - c.z).length() <= r:
			in_site = true
			break
	var pool := _step_streams_stone if in_site else _step_streams_sand
	if pool.is_empty():
		return
	stream = pool[randi() % pool.size()]
	step_sfx.stream = stream
	step_sfx.volume_db = -10.0 + linear_to_db(clampf(vol_mult, 0.1, 2.0))
	step_sfx.pitch_scale = randf_range(0.94, 1.06)
	step_sfx.play()


# ===========================================================================
# Arme
# ===========================================================================
func _update_weapon(dt: float) -> void:
	fire_cooldown = maxf(0.0, fire_cooldown - dt)
	if reload_timer > 0.0:
		reload_timer = maxf(0.0, reload_timer - dt)
		if reload_timer <= 0.0:
			var need: int = int(weapon["mag_size"]) - mag
			var take: int = mini(need, reserve)
			mag += take
			reserve -= take
			reload_changed.emit(false)
			ammo_changed.emit(mag, reserve)

	if Input.is_action_just_pressed("reload") and reload_timer <= 0.0 \
			and mag < int(weapon["mag_size"]) and reserve > 0:
		start_reload()

	if reload_timer <= 0.0 and _slide_timer <= 0.0:
		var want_fire := Input.is_action_pressed("shoot") if bool(weapon["auto"]) else Input.is_action_just_pressed("shoot")
		if want_fire and fire_cooldown <= 0.0:
			if mag > 0:
				_fire()
			elif reserve > 0:
				start_reload()


func start_reload() -> void:
	if reload_timer > 0.0 or mag >= int(weapon["mag_size"]) or reserve <= 0:
		return
	reload_timer = float(weapon["reload_time"])
	ads = false
	reload_changed.emit(true)
	if reload_sfx.stream != null:
		reload_sfx.play()


func _current_spread() -> float:
	var base_spread: float = float(weapon["base_spread"])
	var move_spread: float = float(weapon["move_spread"])
	var hspeed := Vector2(velocity.x, velocity.z).length()
	var speed_ratio := clampf(hspeed / float(cfg["run_speed"]), 0.0, 1.4)
	var spread := base_spread + move_spread * speed_ratio
	if not is_on_floor():
		spread += move_spread * 0.6
	if crouching:
		spread *= 0.7
	if ads:
		spread *= 0.55
	return spread


func get_spread_radians() -> float:
	return _current_spread() + _fire_bloom * 0.014


func _fire() -> void:
	mag -= 1
	fire_cooldown = float(weapon["fire_rate"])
	_fire_bloom = minf(1.0, _fire_bloom + 0.35)
	ammo_changed.emit(mag, reserve)

	# Recul (ajouté à la visée puis récupéré dans _process)
	var ads_k := 0.72 if ads else 1.0
	recoil_pitch += float(weapon["recoil_pitch"]) * ads_k
	recoil_yaw += randf_range(-1.0, 1.0) * float(weapon["recoil_yaw"]) * ads_k
	_vm_recoil_z = 0.085
	_vm_recoil_pitch = 0.11

	# Tir hitscan depuis la caméra, avec cône de dispersion
	var origin := camera.global_position
	var dir := -camera.global_transform.basis.z
	var spread := _current_spread()
	if spread > 0.0:
		dir = dir.rotated(camera.global_transform.basis.x, randf_range(-spread, spread))
		dir = dir.rotated(camera.global_transform.basis.y, randf_range(-spread, spread))
		dir = dir.normalized()
	var space := get_world_3d().direct_space_state
	var query := PhysicsRayQueryParameters3D.create(origin, origin + dir * float(weapon["range"]))
	query.exclude = [get_rid()]
	query.collide_with_areas = false
	query.collide_with_bodies = true
	var hit := space.intersect_ray(query)
	if not hit.is_empty():
		var hit_col: Variant = hit.get("collider")
		if hit_col is Node and (hit_col as Node).has_meta("glass_index"):
			# Vitre touchée : elle se brise (éclats + son via ArenaBuilder/Arena)
			var builder := get_tree().get_first_node_in_group("arena_builder")
			if builder != null and builder.has_method("break_glass"):
				builder.call("break_glass", int((hit_col as Node).get_meta("glass_index")),
					hit["position"], hit["normal"])
		elif hit_col is Node and (hit_col as Node).has_meta("target_index"):
			# Cible d'entraînement touchée : elle tombe (trou + son via Arena)
			var builder_t := get_tree().get_first_node_in_group("arena_builder")
			if builder_t != null and builder_t.has_method("hit_target"):
				builder_t.call("hit_target", int((hit_col as Node).get_meta("target_index")),
					hit["position"], hit["normal"])
		else:
			_spawn_impact(hit["position"], hit["normal"])

	# Effets de tir
	if shoot_sfx.stream != null:
		shoot_sfx.play()
	_flash_timer = _flash_max
	if _flash_star_mat != null:
		_flash_star_mat.albedo_color = Color(1.0, 1.0, 1.0, 0.95)
		_flash_core_mat.albedo_color = Color(1.0, 1.0, 1.0, 1.0)
	muzzle_flash.visible = true
	muzzle_flash.rotation.z = randf() * TAU
	var fs := randf_range(0.75, 1.35)
	muzzle_flash.scale = Vector3(fs, fs, fs)
	flash_light.visible = true
	flash_light.light_energy = 2.4
	_spawn_shell_casing()
	weapon_fired.emit()


func _spawn_shell_casing() -> void:
	if gun_root == null or _shell_mesh == null:
		return
	var parent := get_parent()
	if parent == null:
		parent = self
	var shell := MeshInstance3D.new()
	shell.mesh = _shell_mesh
	shell.material_override = _shell_mat
	shell.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(shell)
	shell.global_position = gun_root.global_transform * _eject_local
	shell.rotation = Vector3(randf() * PI, randf() * PI, randf() * PI)
	# Éjection vers la droite et le haut, dans le repère de la caméra
	var cbasis := camera.global_transform.basis
	var vel := cbasis.x * (1.5 + randf() * 1.2) \
		+ cbasis.y * (1.0 + randf() * 0.8) \
		+ cbasis.z * (0.25 + randf() * 0.35)
	_shells.append({
		"mesh": shell,
		"vel": vel,
		"spin": Vector3(randf_range(-13.0, 13.0), randf_range(-13.0, 13.0), randf_range(-13.0, 13.0)),
		"life": 1.2 + randf() * 0.4,
	})
	while _shells.size() > 36:
		var old: Dictionary = _shells.pop_front()
		var om: MeshInstance3D = old["mesh"]
		if is_instance_valid(om):
			om.queue_free()


func _update_shells(dt: float) -> void:
	for i in range(_shells.size() - 1, -1, -1):
		var s: Dictionary = _shells[i]
		s["life"] = float(s["life"]) - dt
		var vel: Vector3 = s["vel"]
		vel.y -= 12.0 * dt
		var mesh: MeshInstance3D = s["mesh"]
		if not is_instance_valid(mesh):
			_shells.remove_at(i)
			continue
		var pos := mesh.global_position + vel * dt
		if pos.y < 0.02:
			pos.y = 0.02
			vel.y *= -0.35
			vel.x *= 0.6
			vel.z *= 0.6
			s["spin"] = (s["spin"] as Vector3) * 0.6
		s["vel"] = vel
		mesh.global_position = pos
		mesh.rotation += (s["spin"] as Vector3) * dt
		if float(s["life"]) <= 0.0:
			mesh.queue_free()
			_shells.remove_at(i)


func _spawn_impact(pos: Vector3, normal: Vector3) -> void:
	# Impact réaliste : trou irrégulier + éclat + fissures (texture procédurale),
	# orienté sur la surface avec rotation aléatoire, + éclats de poussière.
	var marker := MeshInstance3D.new()
	marker.name = "BulletHole"
	var quad := QuadMesh.new()
	var imp_size := randf_range(0.085, 0.12)
	quad.size = Vector2(imp_size, imp_size)
	marker.mesh = quad
	marker.material_override = _impact_mat
	marker.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var up := Vector3.UP if absf(normal.y) < 0.95 else Vector3.RIGHT
	var basis := Basis.looking_at(-normal, up)
	basis = Basis(normal, randf() * TAU) * basis
	var parent := get_parent()
	if parent == null:
		parent = self
	parent.add_child(marker)
	marker.global_transform = Transform3D(basis, pos + normal * 0.012)
	_impacts.append(marker)
	while _impacts.size() > MAX_IMPACTS:
		var old: MeshInstance3D = _impacts.pop_front()
		if is_instance_valid(old):
			old.queue_free()
	_spawn_impact_puff(pos, normal)


## Petit jet de poussière / éclats au point d'impact (pool recyclé, zéro
## allocation : évite tout freeze au premier tir).
func _spawn_impact_puff(pos: Vector3, normal: Vector3) -> void:
	if _puff_pool.is_empty():
		return
	var up_ref := Vector3.UP if absf(normal.y) < 0.95 else Vector3.RIGHT
	var t1 := normal.cross(up_ref).normalized()
	var t2 := normal.cross(t1).normalized()
	for i in range(6):
		var puff: Dictionary = _puff_pool[_puff_cursor]
		_puff_cursor = (_puff_cursor + 1) % _puff_pool.size()
		var mi: MeshInstance3D = puff["mesh"]
		mi.material_override = _puff_mats[0] if i < 4 else _puff_mats[1]
		var s := randf_range(0.6, 1.3)
		puff["scale"] = s
		mi.scale = Vector3.ONE * s
		mi.visible = true
		mi.global_position = pos + normal * 0.03 \
			+ Vector3(randf_range(-0.03, 0.03), randf_range(-0.03, 0.03), randf_range(-0.03, 0.03))
		mi.rotation = Vector3(randf() * PI, randf() * PI, randf() * PI)
		var dir := normal * randf_range(0.5, 2.0) + t1 * randf_range(-1.1, 1.1) \
			+ t2 * randf_range(-1.1, 1.1) + Vector3.UP * randf_range(0.1, 0.6)
		var life := randf_range(0.28, 0.48)
		puff["active"] = true
		puff["vel"] = dir * 1.35
		puff["spin"] = Vector3(randf_range(-9.0, 9.0), randf_range(-9.0, 9.0), randf_range(-9.0, 9.0))
		puff["life"] = life
		puff["max_life"] = life


func _update_impact_puffs(dt: float) -> void:
	for p in _puff_pool:
		if not bool(p["active"]):
			continue
		p["life"] = float(p["life"]) - dt
		var mesh: MeshInstance3D = p["mesh"]
		if float(p["life"]) <= 0.0:
			p["active"] = false
			mesh.visible = false
			continue
		var vel: Vector3 = p["vel"]
		vel.y -= 9.0 * dt
		p["vel"] = vel
		var pos := mesh.global_position + vel * dt
		if pos.y < 0.02:
			pos.y = 0.02
			vel.y *= -0.25
			vel.x *= 0.6
			vel.z *= 0.6
			p["vel"] = vel
		mesh.global_position = pos
		mesh.rotation += (p["spin"] as Vector3) * dt
		var k := clampf(float(p["life"]) / float(p["max_life"]), 0.0, 1.0)
		mesh.scale = Vector3.ONE * float(p["scale"]) * lerpf(0.25, 1.0, k)


func has_active_puffs() -> bool:
	for p in _puff_pool:
		if bool(p["active"]):
			return true
	return false


## Blocage d'arme : rayon court devant la caméra ; quand un mur est plus proche
## que le canon, l'arme se relève (pose « wall block » style CoD) au lieu de
## traverser le mur.
func _update_wall_block(dt: float) -> void:
	var target := 0.0
	if alive and camera != null:
		var origin := camera.global_position
		var dir := -camera.global_transform.basis.z
		var query := PhysicsRayQueryParameters3D.create(origin, origin + dir * WALL_BLOCK_DIST)
		query.exclude = [get_rid()]
		query.collision_mask = 1
		query.collide_with_areas = false
		var hit := get_world_3d().direct_space_state.intersect_ray(query)
		if not hit.is_empty():
			var d := (hit["position"] as Vector3).distance_to(origin)
			target = clampf((WALL_BLOCK_DIST - d) / (WALL_BLOCK_DIST - WALL_BLOCK_MIN), 0.0, 1.0)
	_wall_block = lerpf(_wall_block, target, 1.0 - exp(-10.0 * dt))


func _add_sway(dx: float, dy: float) -> void:
	_sway.x = clampf(_sway.x - dx * 0.0002, -0.04, 0.04)
	_sway.y = clampf(_sway.y + dy * 0.0002, -0.03, 0.03)


func get_crosshair_gap() -> float:
	var hspeed := Vector2(velocity.x, velocity.z).length()
	var move_norm := clampf(hspeed / float(cfg["run_speed"]), 0.0, 1.6)
	var gap_base := 5.0 + move_norm * 9.0 + _fire_bloom * 4.0
	if not is_on_floor():
		gap_base += 12.0
	return gap_base * (0.45 if ads else 1.0)


func _ease(x: float) -> float:
	return x * x * (3.0 - 2.0 * x)


func _update_viewmodel(dt: float) -> void:
	if gun_root == null:
		return
	var move_norm := 0.0
	if is_on_floor():
		move_norm = minf(1.6, Vector2(velocity.x, velocity.z).length() / float(cfg["run_speed"]))
	else:
		move_norm = 0.15

	# Balancement (bob) : même formule que WeaponViewModel.update
	var bob_x := 0.0
	var bob_y := 0.0
	if move_norm > 0.05:
		_bob_time += dt * (6.0 + move_norm * 5.5)
		bob_x = sin(_bob_time) * 0.012 * move_norm
		bob_y = absf(cos(_bob_time)) * 0.01 * move_norm
	else:
		_bob_time += dt * 1.4
		bob_y = sin(_bob_time) * 0.003

	# Rechargement multi-phases (abaissement, chargeur, culasse, retour)
	var reload_drop := 0.0
	var reload_roll := 0.0
	var reload_pitch := 0.0
	var reload_yaw := 0.0
	var reload_z := 0.0
	if reload_timer > 0.0:
		var t: float = clampf(1.0 - reload_timer / float(weapon["reload_time"]), 0.0, 1.0)
		if t < 0.18:
			var k := _ease(t / 0.18)
			reload_drop = -0.11 * k
			reload_roll = 0.38 * k
			reload_pitch = 0.16 * k
			reload_yaw = -0.10 * k
		elif t < 0.45:
			var k2 := _ease((t - 0.18) / 0.27)
			reload_drop = -0.11 - 0.09 * k2
			reload_roll = 0.38 + 0.34 * k2
			reload_pitch = 0.16 + 0.12 * k2
			reload_yaw = -0.10 - 0.06 * k2
			reload_z = 0.035 * k2
		elif t < 0.68:
			var k3 := _ease((t - 0.45) / 0.23)
			reload_drop = -0.20 + 0.11 * k3
			reload_roll = 0.72 - 0.36 * k3
			reload_pitch = 0.28 - 0.12 * k3
			reload_yaw = -0.16 + 0.08 * k3
			reload_z = 0.035 - 0.035 * k3
		elif t < 0.86:
			var k4 := sin(((t - 0.68) / 0.18) * PI)
			reload_drop = -0.09 - 0.025 * k4
			reload_roll = 0.36 + 0.10 * k4
			reload_pitch = 0.16 + 0.10 * k4
			reload_yaw = -0.08
			reload_z = 0.03 * k4
		else:
			var k5 := _ease((t - 0.86) / 0.14)
			reload_drop = -0.09 * (1.0 - k5)
			reload_roll = 0.36 * (1.0 - k5)
			reload_pitch = 0.16 * (1.0 - k5)
			reload_yaw = -0.08 * (1.0 - k5)

	# En visée : l'arme se centre sur l'œilleton (pose ADS calculée), le point
	# rouge reste sur l'axe de la caméra : quasi plus de bob ni de recul visuel.
	var sway_scale := 1.0 - _aim_t * 0.86
	var bob_scale := 1.0 - _aim_t * 0.88
	var base := GUN_ROOT_HIP.lerp(_ads_root, _aim_t)
	var pos := Vector3(
		base.x + (_sway.x + bob_x) * sway_scale,
		base.y + (_sway.y - bob_y) * sway_scale + reload_drop,
		base.z + _vm_recoil_z * (1.0 - _aim_t * 0.45) + reload_z
	)
	var rot := Vector3(
		_vm_recoil_pitch * (1.0 - _aim_t) + reload_pitch,
		reload_yaw,
		reload_roll
	)
	# Blocage contre les murs : l'arme se relève au lieu de traverser
	if _wall_block > 0.001:
		pos = pos.lerp(WALL_BLOCK_POS, _wall_block)
		rot = rot.lerp(Vector3(WALL_BLOCK_PITCH, 0.0, 0.0), _wall_block)
	gun_root.position = pos
	gun_root.rotation = rot
