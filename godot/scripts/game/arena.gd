extends Node3D
## Scène de jeu — assemble l'environnement, l'arène Sable, le joueur, le HUD,
## la musique et le menu pause. Un mode « --smoke » (args utilisateur) exécute
## un test automatisé sans affichage : `godot --headless --path godot -- --smoke`.

const ARENA_MUSIC := "res://assets/music/tactical_loop.ogg"
const GLASS_SFX_PATH := "res://assets/sfx/window_glass_broken.ogg"
const TARGET_SFX_PATH := "res://assets/sfx/bullet_hit_on_body.ogg"
const COL_ACCENT := Color("#e6b87f")

var builder: ArenaBuilder
var player: Player
var hud: GameHud
var pause_layer: CanvasLayer
var music: AudioStreamPlayer
var glass_sfx: AudioStreamPlayer
var target_sfx: AudioStreamPlayer
var _glass_shards: Array = []
var _glass_shard_mesh: BoxMesh
var _is_paused := false
var _resume_button: Button


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_setup_environment()

	builder = ArenaBuilder.new()
	builder.name = "Arena"
	builder.add_to_group("arena_builder")
	add_child(builder)
	var arena_meta := builder.build_sable()
	builder.glass_broken.connect(_on_glass_broken)
	builder.target_knocked.connect(_on_target_knocked)
	_setup_glass_fx()

	_spawn_player(arena_meta)
	_setup_hud(arena_meta)
	_setup_music()
	_setup_pause_menu()

	if DisplayServer.get_name() != "headless":
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

	if OS.get_cmdline_user_args().has("--smoke"):
		_run_smoke_test.call_deferred(arena_meta)


# ===========================================================================
# Environnement (équivalent de _buildSkyAndLighting dans materials.js)
# ===========================================================================
func _setup_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color("#2a5f9e")
	sky_mat.sky_horizon_color = Color("#d8c7a3")
	sky_mat.ground_horizon_color = Color("#e6b87f")
	sky_mat.ground_bottom_color = Color("#a68964")
	sky_mat.sun_angle_max = 8.0
	sky_mat.sun_curve = 0.08
	sky.sky_material = sky_mat
	env.sky = sky

	# Lumière ambiante chaude (0.52 côté web) : garde les intérieurs lisibles
	# sans brûler les façades exposées au soleil (réglage après retours visuels).
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#fff1dc")
	env.ambient_light_energy = 0.32

	# Brume sableuse (FogExp2 0xdcc8a4, densité 0.0019 côté web)
	env.fog_enabled = true
	env.fog_light_color = Color("#dcc8a4")
	env.fog_density = 0.0015
	env.fog_sky_affect = 0.0

	# ACES Filmic (comme la réf. web) avec exposition contenue : plus de murs blancs
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.84
	env.tonemap_white = 1.0

	var world_env := WorldEnvironment.new()
	world_env.name = "WorldEnvironment"
	world_env.environment = env
	add_child(world_env)

	# Soleil : DirectionalLight depuis (48, 70, 32) vers l'origine, ombres portées
	var sun := DirectionalLight3D.new()
	sun.name = "Sun"
	sun.light_color = Color("#fff0d0")
	sun.light_energy = 0.72
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = 110.0
	sun.directional_shadow_fade_start = 0.85
	add_child(sun)
	sun.look_at_from_position(Vector3(48.0, 70.0, 32.0), Vector3.ZERO, Vector3.UP)

	# Contre-jour bleuté depuis (-40, 28, -32), sans ombre
	var fill := DirectionalLight3D.new()
	fill.name = "Fill"
	fill.light_color = Color("#9bc2ea")
	fill.light_energy = 0.20
	fill.shadow_enabled = false
	add_child(fill)
	fill.look_at_from_position(Vector3(-40.0, 28.0, -32.0), Vector3.ZERO, Vector3.UP)


# ===========================================================================
# Joueur, HUD, musique, pause
# ===========================================================================
func _spawn_player(arena_meta: Dictionary) -> void:
	var ct_spawns: Array = arena_meta["spawns"]["CT"]
	var spawn_pos: Vector3 = ct_spawns[1] if ct_spawns.size() > 1 else Vector3(0.0, 0.0, -45.0)
	var dir := Vector3.ZERO - spawn_pos
	dir.y = 0.0
	var spawn_yaw := atan2(-dir.x, -dir.z)

	player = Player.new()
	player.name = "Player"
	player.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(player)
	player.setup_arena(spawn_pos, spawn_yaw, arena_meta["sites"])


func _setup_hud(arena_meta: Dictionary) -> void:
	hud = GameHud.new()
	hud.name = "HUD"
	add_child(hud)
	hud.setup(player, arena_meta)


# ===========================================================================
# Vitres cassables : son + éclats (combat.js : playGlassBreak / _spawnGlassShards)
# ===========================================================================
func _setup_glass_fx() -> void:
	glass_sfx = AudioStreamPlayer.new()
	glass_sfx.name = "GlassSfx"
	if ResourceLoader.exists(GLASS_SFX_PATH):
		glass_sfx.stream = load(GLASS_SFX_PATH) as AudioStream
	glass_sfx.volume_db = -2.0
	add_child(glass_sfx)
	_glass_shard_mesh = BoxMesh.new()
	_glass_shard_mesh.size = Vector3(0.1, 0.015, 0.14)

	target_sfx = AudioStreamPlayer.new()
	target_sfx.name = "TargetSfx"
	if ResourceLoader.exists(TARGET_SFX_PATH):
		target_sfx.stream = load(TARGET_SFX_PATH) as AudioStream
	target_sfx.volume_db = -2.0
	add_child(target_sfx)


## Cible d'entraînement touchée : son d'impact + hitmarker (la chute est animée
## par ArenaBuilder._process).
func _on_target_knocked(_pos: Vector3, _normal: Vector3) -> void:
	if target_sfx != null and target_sfx.stream != null:
		target_sfx.pitch_scale = randf_range(0.92, 1.06)
		target_sfx.play()
	if hud != null:
		hud.flash_hitmarker(false)


func _on_glass_broken(pos: Vector3, normal: Vector3) -> void:
	if glass_sfx != null and glass_sfx.stream != null:
		glass_sfx.pitch_scale = randf_range(0.95, 1.05)
		glass_sfx.play()
	_spawn_glass_shards(pos + normal * 0.02)


func _spawn_glass_shards(point: Vector3) -> void:
	# 16 éclats couleur #cdeef5, opacité 0,85, projection + gravité + rebond
	for i in range(16):
		var mi := MeshInstance3D.new()
		mi.mesh = _glass_shard_mesh
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color(205.0 / 255.0, 238.0 / 255.0, 245.0 / 255.0, 0.85)
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		mi.material_override = mat
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
		mi.global_position = point + Vector3(
			(randf() - 0.5) * 0.6, (randf() - 0.5) * 0.7, (randf() - 0.5) * 0.6)
		mi.rotation = Vector3(randf() * PI, randf() * PI, randf() * PI)
		_glass_shards.append({
			"mesh": mi, "mat": mat,
			"vel": Vector3((randf() - 0.5) * 3.6, randf() * 2.6 + 0.6, (randf() - 0.5) * 3.6),
			"spin": Vector3((randf() - 0.5) * 12.0, (randf() - 0.5) * 12.0, (randf() - 0.5) * 12.0),
			"life": 0.7 + randf() * 0.5,
		})


func _update_glass_shards(dt: float) -> void:
	for i in range(_glass_shards.size() - 1, -1, -1):
		var p: Dictionary = _glass_shards[i]
		p["life"] = float(p["life"]) - dt
		var vel: Vector3 = p["vel"]
		vel.y -= 14.0 * dt
		p["vel"] = vel
		var mesh: MeshInstance3D = p["mesh"]
		if not is_instance_valid(mesh):
			_glass_shards.remove_at(i)
			continue
		var pos := mesh.global_position + vel * dt
		if pos.y < 0.05:
			pos.y = 0.05
			vel.y *= -0.3
			vel.x *= 0.7
			vel.z *= 0.7
			p["vel"] = vel
		mesh.global_position = pos
		mesh.rotation += (p["spin"] as Vector3) * dt
		var mat: StandardMaterial3D = p["mat"]
		mat.albedo_color.a = clampf(float(p["life"]) / 1.2, 0.0, 1.0)
		if float(p["life"]) <= 0.0:
			mesh.queue_free()
			_glass_shards.remove_at(i)


func _process(dt: float) -> void:
	if _is_paused:
		return
	_update_glass_shards(dt)


func _setup_music() -> void:
	music = AudioStreamPlayer.new()
	music.name = "ArenaMusic"
	if ResourceLoader.exists(ARENA_MUSIC):
		var stream := load(ARENA_MUSIC) as AudioStream
		if stream is AudioStreamOggVorbis:
			(stream as AudioStreamOggVorbis).loop = true
		elif stream is AudioStreamMP3:
			(stream as AudioStreamMP3).loop = true
		music.stream = stream
	music.volume_db = -14.0
	add_child(music)
	if music.stream != null:
		music.play()


func _setup_pause_menu() -> void:
	pause_layer = CanvasLayer.new()
	pause_layer.name = "PauseLayer"
	pause_layer.layer = 10
	pause_layer.process_mode = Node.PROCESS_MODE_ALWAYS
	pause_layer.visible = false
	add_child(pause_layer)

	var dim := ColorRect.new()
	dim.color = Color(0.02, 0.03, 0.05, 0.72)
	pause_layer.add_child(dim)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var center := CenterContainer.new()
	pause_layer.add_child(center)
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var box := VBoxContainer.new()
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 16)
	center.add_child(box)

	var title := Label.new()
	title.text = "PAUSE"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 52)
	title.add_theme_color_override("font_color", Color("#f4f1e8"))
	title.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	title.add_theme_constant_override("outline_size", 8)
	box.add_child(title)

	var sub := Label.new()
	sub.text = "Terrain d'entraînement — Arène Sable II"
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.add_theme_font_size_override("font_size", 16)
	sub.add_theme_color_override("font_color", COL_ACCENT)
	box.add_child(sub)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0.0, 10.0)
	box.add_child(spacer)

	_resume_button = _make_menu_button("REPRENDRE", _resume)
	box.add_child(_resume_button)
	box.add_child(_make_menu_button("RETOUR AU MENU", _back_to_menu))
	box.add_child(_make_menu_button("QUITTER", _quit_game))

	var hint := Label.new()
	hint.text = "Manette : croix/stick pour choisir · A valider · B ou Start reprendre"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.add_theme_font_size_override("font_size", 13)
	hint.add_theme_color_override("font_color", Color(0.85, 0.87, 0.90, 0.82))
	box.add_child(hint)


func _make_menu_button(text: String, callback: Callable) -> Button:
	var btn := Button.new()
	btn.text = text
	btn.custom_minimum_size = Vector2(420.0, 56.0)
	btn.add_theme_font_size_override("font_size", 22)
	btn.add_theme_color_override("font_color", Color("#f4f1e8"))
	btn.add_theme_color_override("font_hover_color", Color("#14161a"))
	btn.add_theme_color_override("font_pressed_color", Color("#14161a"))
	btn.add_theme_color_override("font_focus_color", Color("#14161a"))

	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.08, 0.10, 0.13, 0.92)
	normal.border_color = COL_ACCENT
	normal.set_border_width_all(2)
	normal.set_corner_radius_all(4)
	var hover := normal.duplicate() as StyleBoxFlat
	hover.bg_color = COL_ACCENT
	var pressed := normal.duplicate() as StyleBoxFlat
	pressed.bg_color = Color("#c99a5c")

	btn.add_theme_stylebox_override("normal", normal)
	btn.add_theme_stylebox_override("hover", hover)
	btn.add_theme_stylebox_override("pressed", pressed)
	btn.add_theme_stylebox_override("focus", hover)
	btn.pressed.connect(callback)
	return btn


# ===========================================================================
# Boucle & entrées
# ===========================================================================
func _physics_process(dt: float) -> void:
	if _is_paused or player == null or builder == null:
		return
	builder.update_doors(player.global_position, dt)


func _input(event: InputEvent) -> void:
	if hud == null or _is_paused:
		return
	if event.is_action_pressed("tactical_map") and not event.is_echo():
		hud.toggle_tacmap()
		get_viewport().set_input_as_handled()
	elif hud.is_tacmap_open() and not event.is_echo() \
			and (event.is_action_pressed("pause") or event.is_action_pressed("ui_cancel")):
		hud.set_tacmap_open(false)
		get_viewport().set_input_as_handled()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause") and not event.is_echo():
		_toggle_pause()
		get_viewport().set_input_as_handled()
	elif _is_paused and event.is_action_pressed("ui_cancel"):
		_resume()
		get_viewport().set_input_as_handled()


func _toggle_pause() -> void:
	if _is_paused:
		_resume()
	else:
		_pause()


func _pause() -> void:
	if _is_paused:
		return
	_is_paused = true
	get_tree().paused = true
	pause_layer.visible = true
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if _resume_button != null:
		_resume_button.grab_focus.call_deferred()
	if music != null:
		music.volume_db = -24.0


func _resume() -> void:
	if not _is_paused:
		return
	_is_paused = false
	get_tree().paused = false
	pause_layer.visible = false
	get_viewport().gui_release_focus()
	if DisplayServer.get_name() != "headless":
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	if music != null:
		music.volume_db = -14.0


func _back_to_menu() -> void:
	_is_paused = false
	get_tree().paused = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file("res://scenes/main_menu.tscn")


func _quit_game() -> void:
	get_tree().quit()


# ===========================================================================
# Test automatisé sans affichage : godot --headless --path godot -- --smoke
# ===========================================================================
func _send_pad_button(button: int, pressed: bool) -> void:
	var ev := InputEventJoypadButton.new()
	ev.device = 0
	ev.button_index = button
	ev.pressed = pressed
	Input.parse_input_event(ev)


func _send_pad_axis(axis: int, value: float) -> void:
	var ev := InputEventJoypadMotion.new()
	ev.device = 0
	ev.axis = axis
	ev.axis_value = value
	Input.parse_input_event(ev)


func _finish_smoke(code: int) -> void:
	# Libère les flux OGG avant la sortie (évite les avertissements de fuite).
	if music != null:
		music.stop()
		music.stream = null
	for sfx in [glass_sfx, target_sfx, player.jump_sfx, player.slide_sfx, player.ladder_sfx, player.step_sfx]:
		if sfx != null:
			sfx.stop()
			sfx.stream = null
	await get_tree().create_timer(0.2).timeout
	get_tree().quit(code)


func _run_smoke_test(arena_meta: Dictionary) -> void:
	await get_tree().process_frame
	var fails: Array[String] = []
	var colliders: int = builder.collision_body.get_child_count()
	print("[SMOKE] Arène : %s | colliders=%d | portes=%d | noeuds=%d" % [
		str(arena_meta["name"]), colliders, builder.doors.size(), builder.get_child_count()])
	# 11 blocs traversants (18 portes) + 2 salles de site (2 portes chacune) = 22
	if builder.doors.size() != 22:
		fails.append("nombre de portes inattendu : %d (attendu 22)" % builder.doors.size())
	if colliders < 400:
		fails.append("trop peu de colliders : %d" % colliders)

	# 0) Liaisons manette enregistrées (boutons + gâchettes)
	var pad_buttons := {
		"jump": JOY_BUTTON_A,
		"crouch_pad": JOY_BUTTON_B,
		"reload": JOY_BUTTON_X,
		"interact": JOY_BUTTON_Y,
		"tactical_sprint": JOY_BUTTON_LEFT_STICK,
		"scoreboard": JOY_BUTTON_BACK,
		"tactical_map": JOY_BUTTON_RIGHT_STICK,
		"pause": JOY_BUTTON_START,
		"ui_accept": JOY_BUTTON_A,
		"ui_cancel": JOY_BUTTON_B,
		"ui_up": JOY_BUTTON_DPAD_UP,
		"ui_down": JOY_BUTTON_DPAD_DOWN,
		"ui_left": JOY_BUTTON_DPAD_LEFT,
		"ui_right": JOY_BUTTON_DPAD_RIGHT,
	}
	var pad_axes := {
		"shoot": JOY_AXIS_TRIGGER_RIGHT,
		"aim": JOY_AXIS_TRIGGER_LEFT,
		"ui_up": JOY_AXIS_LEFT_Y,
		"ui_down": JOY_AXIS_LEFT_Y,
		"ui_left": JOY_AXIS_LEFT_X,
		"ui_right": JOY_AXIS_LEFT_X,
	}
	var pad_bound := 0
	for action in pad_buttons:
		for ev in InputMap.action_get_events(action):
			if ev is InputEventJoypadButton:
				var jb := ev as InputEventJoypadButton
				if int(jb.button_index) == int(pad_buttons[action]) and jb.device == -1:
					pad_bound += 1
					break
	for action in pad_axes:
		for ev in InputMap.action_get_events(action):
			if ev is InputEventJoypadMotion:
				var jm := ev as InputEventJoypadMotion
				if int(jm.axis) == int(pad_axes[action]) and jm.device == -1:
					pad_bound += 1
					break
	var pad_total: int = pad_buttons.size() + pad_axes.size()
	print("[SMOKE] Manette : %d/%d liaisons" % [pad_bound, pad_total])
	if pad_bound != pad_total:
		fails.append("liaisons manette incomplètes : %d/%d" % [pad_bound, pad_total])

	# 1) Chute initiale puis contact du sol
	for i in range(30):
		await get_tree().physics_frame
	if not player.is_on_floor():
		fails.append("le joueur n'est pas au sol (y=%.2f)" % player.global_position.y)

	# 2) Déplacement avant (touche maintenue 0,5 s)
	var start_pos := player.global_position
	var start_yaw := player.yaw
	Input.action_press("move_forward")
	for i in range(30):
		await get_tree().physics_frame
	Input.action_release("move_forward")
	await get_tree().physics_frame
	var moved := Vector2(player.global_position.x - start_pos.x, player.global_position.z - start_pos.z).length()
	print("[SMOKE] Déplacement 0,5 s : %.2f m (yaw=%.2f)" % [moved, start_yaw])
	if moved < 1.5:
		fails.append("déplacement insuffisant : %.2f m" % moved)

	# 2b) Visée ADS centrée : œilleton point rouge sur l'axe caméra, FOV réduit
	Input.action_press("aim")
	for i in range(40):
		await get_tree().physics_frame
	var ads_dist := player.gun_root.position.distance_to(player._ads_root)
	var sight_cam: Vector3 = player.camera.global_transform.affine_inverse() \
		* (player.gun_root.global_transform * player._sight_local)
	var ads_fov := player.camera.fov
	var ads_ok := player.ads and ads_dist < 0.02 \
		and absf(sight_cam.x) < 0.012 and absf(sight_cam.y) < 0.012 \
		and absf(ads_fov - float(player.weapon["ads_fov"])) < 1.0 \
		and player._optic != null and player._optic.get_node_or_null("RedDot") != null
	Input.action_release("aim")
	for i in range(6):
		await get_tree().physics_frame
	print("[SMOKE] ADS : œilleton cam=(%.3f, %.3f, %.3f), FOV=%.1f (cible %.1f)" % [
		sight_cam.x, sight_cam.y, sight_cam.z, ads_fov, float(player.weapon["ads_fov"])])
	if not ads_ok:
		fails.append("visée ADS incorrecte (écart=%.3f,%.3f FOV=%.1f)" % [sight_cam.x, sight_cam.y, ads_fov])

	# 3) Tir automatique (12 images physiques) + éclair / douilles / bras
	var mag0 := player.mag
	Input.action_press("shoot")
	for i in range(12):
		await get_tree().physics_frame
	Input.action_release("shoot")
	await get_tree().physics_frame
	print("[SMOKE] Tir : munitions %d -> %d / %d" % [mag0, player.mag, player.reserve])
	if player.mag >= mag0:
		fails.append("aucun tir effectué (mag=%d)" % player.mag)
	if player.gun_arms == null or player.gun_arms.get_child_count() != 2:
		fails.append("bras/mains du viewmodel absents")
	if player.muzzle_flash == null or player.muzzle_flash.get_child_count() != 2:
		fails.append("éclair de bouche incomplet (étoile + cœur)")
	if player._shells.is_empty():
		fails.append("aucune douille éjectée au tir")
	if player._impacts.is_empty() or player._impact_puffs.is_empty():
		fails.append("impacts de balle / poussière absents")

	# 4) Rechargement complet
	player.start_reload()
	if player.reload_timer <= 0.0:
		fails.append("rechargement non déclenché")
	for i in range(140):
		await get_tree().physics_frame
	await get_tree().physics_frame
	print("[SMOKE] Rechargement : %d / %d" % [player.mag, player.reserve])
	if player.mag != int(player.weapon["mag_size"]):
		fails.append("chargeur non rechargé (mag=%d)" % player.mag)

	# 4b) HUD : widgets portés du web + tableau des scores (Tab / Back manette)
	var tab_ok := false
	for ev in InputMap.action_get_events("scoreboard"):
		if ev is InputEventKey and (ev as InputEventKey).physical_keycode == KEY_TAB:
			tab_ok = true
	var hud_ok: bool = tab_ok and hud._radar.walls.size() > 0 \
		and hud._damage_dir != null and hud._scope_overlay != null \
		and hud._kill_confirm_panel != null and hud._scoreboard_overlay != null \
		and hud._banner_panel != null and hud._action_prompt != null \
		and hud._drop_wrap != null and hud._downed_wrap != null \
		and hud._carry_c4 != null and hud._bomb_badge != null
	hud.show_damage(0.4, player.global_position + Vector3(8.0, 0.0, 0.0))
	hud.show_kill_confirm("BOT_01", "M4A1", true, 150)
	hud.show_banner("BATTLE ROYALE", "Test")
	hud.show_action_prompt("RÉANIMER", 0.5)
	hud.set_downed(9.5)
	hud.set_drop_hud(true, 120.0, 24.0)
	hud.set_bomb_planted(true)
	hud.set_carry_c4(true)
	hud.set_scoped(true)
	Input.action_press("scoreboard")
	for i in range(3):
		await get_tree().process_frame
	var sb_visible := hud._scoreboard_overlay.visible
	var kc_visible := hud._kill_confirm_panel.visible
	Input.action_release("scoreboard")
	for i in range(2):
		await get_tree().process_frame
	var sb_hidden := not hud._scoreboard_overlay.visible
	print("[SMOKE] HUD : widgets=%s Tab=%s scoreboard=%s/%s killconfirm=%s" % [
		str(hud._radar.walls.size() > 0), str(tab_ok), str(sb_visible), str(sb_hidden), str(kc_visible)])
	if not hud_ok or not sb_visible or not sb_hidden or not kc_visible:
		fails.append("HUD : widgets ou tableau des scores incomplets")
	hud.set_scoped(false)
	hud.hide_downed()
	hud.hide_action_prompt()
	hud.set_drop_hud(false)
	hud.set_bomb_planted(false)
	hud.set_carry_c4(false)

	# 4b-bis) Blocage d'arme contre un mur : l'arme se relève au lieu de traverser
	var saved_wall_pos := player.global_position
	var saved_wall_yaw := player.yaw
	player.global_position = Vector3(0.0, 0.05, -47.3)
	player.velocity = Vector3.ZERO
	player.yaw = 0.0
	player.pitch = 0.0
	for i in range(16):
		await get_tree().physics_frame
	var wall_ok := player._wall_block > 0.6 and player.gun_root.rotation.x > 0.45
	print("[SMOKE] Blocage mur : wall_block=%.2f, rotation.x=%.2f rad" % [
		player._wall_block, player.gun_root.rotation.x])
	if not wall_ok:
		fails.append("blocage d'arme contre les murs inactif")
	player.global_position = saved_wall_pos
	player.velocity = Vector3.ZERO
	player.yaw = saved_wall_yaw
	for i in range(4):
		await get_tree().physics_frame

	# 4c) Carte tactique (R3 / M) : ouverture / fermeture via bouton manette simulé
	_send_pad_button(JOY_BUTTON_RIGHT_STICK, true)
	await get_tree().process_frame
	_send_pad_button(JOY_BUTTON_RIGHT_STICK, false)
	await get_tree().process_frame
	var map_open := hud.is_tacmap_open()
	_send_pad_button(JOY_BUTTON_RIGHT_STICK, true)
	await get_tree().process_frame
	_send_pad_button(JOY_BUTTON_RIGHT_STICK, false)
	await get_tree().process_frame
	var map_closed := not hud.is_tacmap_open()
	print("[SMOKE] Carte tactique R3 : ouverte=%s fermée=%s" % [str(map_open), str(map_closed)])
	if not map_open or not map_closed:
		fails.append("carte tactique R3 non fonctionnelle")

	# 4d) Boutiques (2 comptoirs 3D) + vitres cassables (balle, contact, son, éclats)
	var shop_count := 0
	for ch in builder.get_children():
		if str(ch.name).begins_with("BuyStation"):
			shop_count += 1
	var glass_n := builder.glass_panes.size()
	var glass_ray_ok := false
	var glass_break_ok := false
	var glass_contact_ok := false
	if glass_n >= 2:
		var p0: Dictionary = builder.glass_panes[0]
		var gc: Vector3 = p0["center"]
		var gsz: Vector3 = p0["size"]
		var axis := Vector3(1.0, 0.0, 0.0) if gsz.x < gsz.z else Vector3(0.0, 0.0, 1.0)
		var gq := PhysicsRayQueryParameters3D.create(gc + axis * 0.8, gc - axis * 0.3)
		var gh := player.get_world_3d().direct_space_state.intersect_ray(gq)
		if not gh.is_empty():
			var col: Variant = gh.get("collider")
			if col is Node and (col as Node).has_meta("glass_index") \
					and int((col as Node).get_meta("glass_index")) == 0:
				glass_ray_ok = true
		glass_break_ok = builder.break_glass(0, gc, axis)
		var shards_ok := _glass_shards.size() >= 16 and glass_sfx.stream != null
		# Contact : le joueur traverse une autre vitre → elle se brise
		var p1: Dictionary = builder.glass_panes[1]
		var c1: Vector3 = p1["center"]
		var saved_pos := player.global_position
		player.global_position = Vector3(c1.x, 0.0, c1.z)
		player._check_glass_collision()
		player.global_position = saved_pos
		player.velocity = Vector3.ZERO
		glass_contact_ok = bool(builder.glass_panes[1]["broken"])
		glass_break_ok = glass_break_ok and shards_ok \
			and not (builder.glass_panes[0]["mesh"] as MeshInstance3D).visible
	print("[SMOKE] Boutiques : %d | Vitres : %d (rayon=%s, bris=%s, contact=%s, éclats+son=%s)" % [
		shop_count, glass_n, str(glass_ray_ok), str(glass_break_ok), str(glass_contact_ok), str(not _glass_shards.is_empty())])
	if shop_count != 2:
		fails.append("boutiques manquantes (%d/2)" % shop_count)
	if glass_n < 10 or not glass_ray_ok or not glass_break_ok or not glass_contact_ok:
		fails.append("vitres cassables incomplètes (n=%d)" % glass_n)

	# 4e) Affiches murales (décor sans collider) + cibles qui tombent au tir
	var poster_count := builder.posters.size()
	var target_n := builder.targets.size()
	var target_ray_ok := false
	var target_down_ok := false
	if target_n > 0:
		var t0: Dictionary = builder.targets[0]
		var tc: Vector3 = t0["center"]
		var tyaw := float(t0["yaw"])
		var front := Vector3(sin(tyaw), 0.0, cos(tyaw))
		var tq := PhysicsRayQueryParameters3D.create(tc + front * 1.2, tc - front * 0.5)
		var th := player.get_world_3d().direct_space_state.intersect_ray(tq)
		if not th.is_empty():
			var col2: Variant = th.get("collider")
			if col2 is Node and (col2 as Node).has_meta("target_index") \
					and int((col2 as Node).get_meta("target_index")) == 0:
				target_ray_ok = true
		var first_hit: bool = builder.hit_target(0, tc, front)
		for i in range(45):
			await get_tree().physics_frame
		var pv: Node3D = t0["pivot"]
		target_down_ok = first_hit and bool(t0["down"]) and pv.rotation.x <= -PI * 0.5 + 0.02 \
			and target_sfx.stream != null
	print("[SMOKE] Affiches : %d | Cibles : %d (rayon=%s, chute=%s)" % [
		poster_count, target_n, str(target_ray_ok), str(target_down_ok)])
	if poster_count != 7 or builder.get_node_or_null("TrainingRoomPoster") == null:
		fails.append("affiches murales : %d (attendu 6 + panneau TRAINING GROUND)" % poster_count)
	if target_n < 10 or not target_ray_ok or not target_down_ok:
		fails.append("cibles d'entraînement incomplètes (n=%d)" % target_n)

	# 5) Porte automatique : ouverture à proximité
	if builder.doors.size() > 0:
		var d0: Dictionary = builder.doors[0]
		var open_before: float = float(d0["open"])
		builder.update_doors(Vector3(float(d0["cx"]), 0.0, float(d0["cz"])), 0.6)
		var open_after: float = float(d0["open"])
		print("[SMOKE] Porte 0 : ouverture %.2f -> %.2f" % [open_before, open_after])
		if open_after < 0.99:
			fails.append("porte non ouverte (%.2f)" % open_after)
		builder.update_doors(Vector3(999.0, 0.0, 999.0), 0.6)
		builder.update_doors(Vector3(999.0, 0.0, 999.0), 0.6)
		if float(d0["open"]) > 0.05:
			fails.append("porte non refermée (%.2f)" % float(d0["open"]))

	# 6) Saut
	var y_before := player.global_position.y
	Input.action_press("jump")
	for i in range(4):
		await get_tree().physics_frame
	Input.action_release("jump")
	var max_y := y_before
	for i in range(40):
		await get_tree().physics_frame
		max_y = maxf(max_y, player.global_position.y)
	print("[SMOKE] Saut : hauteur max %.2f m" % (max_y - y_before))
	if max_y - y_before < 0.7:
		fails.append("saut trop faible : %.2f m" % (max_y - y_before))
	# Sons dédiés : saut (player_jump.ogg) + glissade (Fast_tactical_slide.ogg)
	player._slide_cooldown = 0.0
	player._start_slide()
	var slide_sound_ok := player.slide_sfx.stream != null
	var slide_playing := player.slide_sfx.playing
	player._slide_timer = 0.0
	player._slide_vx = 0.0
	player._slide_vz = 0.0
	player._slide_cooldown = 0.0
	player.velocity = Vector3.ZERO
	print("[SMOKE] Sons : saut=%s (joué=%s) glissade=%s (joué=%s)" % [
		str(player.jump_sfx.stream != null), str(player.jump_sfx.playing),
		str(slide_sound_ok), str(slide_playing)])
	if player.jump_sfx.stream == null:
		fails.append("son de saut manquant")
	if not slide_sound_ok:
		fails.append("son de glissade manquant")

	# 7) Manette : A = saut (événement bouton réel simulé)
	for i in range(120):
		if player.is_on_floor():
			break
		await get_tree().physics_frame
	var pad_y := player.global_position.y
	_send_pad_button(JOY_BUTTON_A, true)
	for i in range(2):
		await get_tree().physics_frame
	_send_pad_button(JOY_BUTTON_A, false)
	var pad_max_y := pad_y
	for i in range(40):
		await get_tree().physics_frame
		pad_max_y = maxf(pad_max_y, player.global_position.y)
	print("[SMOKE] Manette A (saut) : hauteur max %.2f m" % (pad_max_y - pad_y))
	if pad_max_y - pad_y < 0.7:
		fails.append("saut manette (A) trop faible : %.2f m" % (pad_max_y - pad_y))

	# 8) Manette : RT = tir, X = rechargement
	var pad_mag0 := player.mag
	_send_pad_axis(JOY_AXIS_TRIGGER_RIGHT, 1.0)
	for i in range(12):
		await get_tree().physics_frame
	_send_pad_axis(JOY_AXIS_TRIGGER_RIGHT, 0.0)
	await get_tree().physics_frame
	print("[SMOKE] Manette RT (tir) : munitions %d -> %d" % [pad_mag0, player.mag])
	if player.mag >= pad_mag0:
		fails.append("tir manette (RT) sans effet (mag=%d)" % player.mag)
	_send_pad_button(JOY_BUTTON_X, true)
	for i in range(2):
		await get_tree().physics_frame
	_send_pad_button(JOY_BUTTON_X, false)
	await get_tree().physics_frame
	var pad_reload := player.reload_timer > 0.0
	print("[SMOKE] Manette X (rechargement) : déclenché=%s" % str(pad_reload))
	if not pad_reload:
		fails.append("rechargement manette (X) non déclenché")

	# 9) Manette : B = accroupi (bascule)
	for i in range(120):
		if player.is_on_floor():
			break
		await get_tree().physics_frame
	_send_pad_button(JOY_BUTTON_B, true)
	await get_tree().physics_frame
	_send_pad_button(JOY_BUTTON_B, false)
	await get_tree().physics_frame
	var crouched_pad := player.gp_crouch_toggle
	_send_pad_button(JOY_BUTTON_B, true)
	await get_tree().physics_frame
	_send_pad_button(JOY_BUTTON_B, false)
	await get_tree().physics_frame
	print("[SMOKE] Manette B (accroupi) : bascule %s -> %s" % [str(crouched_pad), str(player.gp_crouch_toggle)])
	if not crouched_pad or player.gp_crouch_toggle:
		fails.append("bascule accroupi manette (B) incorrecte")

	# 10) Manette : menu pause (Start ouvre, croix navigue, A valide, B reprend)
	_send_pad_button(JOY_BUTTON_START, true)
	await get_tree().process_frame
	_send_pad_button(JOY_BUTTON_START, false)
	for i in range(3):
		await get_tree().process_frame
	var pause_opened := _is_paused
	var focus_resume := get_viewport().gui_get_focus_owner() == _resume_button
	_send_pad_button(JOY_BUTTON_DPAD_DOWN, true)
	await get_tree().process_frame
	_send_pad_button(JOY_BUTTON_DPAD_DOWN, false)
	for i in range(2):
		await get_tree().process_frame
	var focus_down := get_viewport().gui_get_focus_owner()
	var moved_down := focus_down != null and focus_down != _resume_button and focus_down is Button
	_send_pad_button(JOY_BUTTON_DPAD_UP, true)
	await get_tree().process_frame
	_send_pad_button(JOY_BUTTON_DPAD_UP, false)
	for i in range(2):
		await get_tree().process_frame
	var back_on_resume := get_viewport().gui_get_focus_owner() == _resume_button
	_send_pad_button(JOY_BUTTON_A, true)
	for i in range(2):
		await get_tree().process_frame
	_send_pad_button(JOY_BUTTON_A, false)
	for i in range(2):
		await get_tree().process_frame
	var resumed_by_a := not _is_paused
	print("[SMOKE] Manette pause : ouvert=%s focus=%s croix=%s retour=%s A=%s" % [
		str(pause_opened), str(focus_resume), str(moved_down), str(back_on_resume), str(resumed_by_a)])
	if not pause_opened or not focus_resume or not moved_down or not back_on_resume or not resumed_by_a:
		fails.append("navigation manette du menu pause incorrecte")

	# B referme aussi la pause (ui_cancel)
	_send_pad_button(JOY_BUTTON_START, true)
	await get_tree().process_frame
	_send_pad_button(JOY_BUTTON_START, false)
	for i in range(3):
		await get_tree().process_frame
	var pause_reopened := _is_paused
	_send_pad_button(JOY_BUTTON_B, true)
	for i in range(2):
		await get_tree().process_frame
	_send_pad_button(JOY_BUTTON_B, false)
	for i in range(2):
		await get_tree().process_frame
	var resumed_by_b := not _is_paused
	print("[SMOKE] Manette pause : réouverture=%s, B reprend=%s" % [str(pause_reopened), str(resumed_by_b)])
	if not pause_reopened or not resumed_by_b:
		fails.append("reprise de la pause manette (B) incorrecte")

	# 11) Échelle de l'arène : montée automatique + bascule sur le toit
	var ladder_ok := false
	if builder.ladders.size() >= 4:
		var l0: Dictionary = builder.ladders[0]
		var saved_pos := player.global_position
		var saved_yaw := player.yaw
		player.global_position = Vector3(float(l0["x"]), 0.05, float(l0["z"]))
		player.velocity = Vector3.ZERO
		player.yaw = atan2(-float(l0["in_x"]), -float(l0["in_z"]))
		player.pitch = 0.0
		player.mantle_timer = 0.0
		player.climb_ladder_id = -1
		player._slide_timer = 0.0
		Input.action_press("move_forward")
		var ladder_max_y := 0.0
		var saw_ladder := false
		for i in range(280):
			await get_tree().physics_frame
			ladder_max_y = maxf(ladder_max_y, player.global_position.y)
			if player.climb_ladder_id >= 0:
				saw_ladder = true
			if saw_ladder and player.climb_ladder_id < 0 and player.mantle_timer <= 0.0 \
					and player.global_position.y > float(l0["roof_y"]) - 0.3:
				break
		Input.action_release("move_forward")
		for i in range(10):
			await get_tree().physics_frame
		ladder_ok = saw_ladder and player.is_on_floor() \
			and player.global_position.y >= float(l0["roof_y"]) - 0.15 \
			and player.global_position.y <= float(l0["roof_y"]) + 0.4 \
			and ladder_max_y > float(l0["roof_y"]) - 0.1
		print("[SMOKE] Échelle : accroche=%s montée jusqu'à y=%.2f (toit %.2f)" % [
			str(saw_ladder), ladder_max_y, float(l0["roof_y"])])
		player.global_position = saved_pos
		player.velocity = Vector3.ZERO
		player.yaw = saved_yaw
		player.climb_ladder_id = -1
		player.mantle_timer = 0.0
		player.ladder_cooldown = 0.0
		player.ladder_climb_dir = 0
	if builder.ladders.size() < 4 or not ladder_ok:
		fails.append("échelle de l'arène : montée non validée")

	if fails.is_empty():
		print("[SMOKE] OK")
		await _finish_smoke(0)
	else:
		for f in fails:
			printerr("[SMOKE] ÉCHEC : ", f)
		await _finish_smoke(1)
