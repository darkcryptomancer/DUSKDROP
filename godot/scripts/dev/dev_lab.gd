extends Node3D
## Lab de test des armes (scène rapide, sans carte ni lobby) :
## - choix de l'arme à la souris (liste),
## - aperçu Hip / ADS (H ou bouton),
## - réglage interactif F6 (mains, arme, rotations, molette, sauvegarde F7 / rechargement F5),
## - mode Test FPS (T) pour bouger/tirer/recharger dans une pièce vide,
## - bouton vers le lobby / menu principal.

var hud: Variant = null

var player: Player
var tuner: ViewmodelTuner
var _ui_layer: CanvasLayer
var _list: ItemList
var _info: Label
var _ids: Array[String] = []
var _current_id := "ak47"
var _ads := false
var _preview_mode := true
var _info_dirty := true
var _pad_nav_cd := 0.0
var _tuner_was_active := false

const SAVED_TUNING_COLOR := Color("#6dff9c")
const DEFAULT_ITEM_FG := Color(0, 0, 0, 1)


## Met en vert les armes dont le réglage viewmodel est sauvegardé (F7).
func _refresh_saved_weapon_colors() -> void:
	if _list == null or player == null:
		return
	var saved := {}
	if player.has_method("saved_tuning_weapon_ids"):
		var ids: Variant = player.call("saved_tuning_weapon_ids")
		if ids is Array:
			for wid in ids:
				saved[str(wid)] = true
	for i in range(_list.item_count):
		var wid := str(_list.get_item_metadata(i))
		_list.set_item_custom_fg_color(i, SAVED_TUNING_COLOR if saved.has(wid) else DEFAULT_ITEM_FG)


func _ready() -> void:
	UserSettings.ensure_loaded()
	KeybindSettings.apply_all()
	_build_room()
	player = Player.new()
	player.name = "Player"
	player.simple_viewmodel = true
	player.loadout_override = {"primary": _current_id, "secondary": "usp"}
	add_child(player)
	player.setup_arena(Vector3(0.0, 0.05, 0.0), 0.0, [])
	player.set_tuning_mode(true)
	_build_ui()
	_refresh_saved_weapon_colors()
	_select_weapon(_current_id)
	tuner = ViewmodelTuner.new()
	tuner.name = "ViewmodelTuner"
	add_child(tuner)
	tuner.setup(player, self)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	# Referme l'écran de chargement affiché par le splash (sinon il reste devant le lab).
	ScreenFade.hide_loading()


func _build_room() -> void:
	# Pièce minimaliste : sol gris, fond gris clair, une lumière, rien d'autre.
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.10, 0.11, 0.13)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.80, 0.84, 0.90)
	env.ambient_light_energy = 0.85
	var we := WorldEnvironment.new()
	we.name = "LabEnv"
	we.environment = env
	add_child(we)

	var sun := DirectionalLight3D.new()
	sun.name = "LabSun"
	sun.rotation_degrees = Vector3(-42.0, 32.0, 0.0)
	sun.light_energy = 1.25
	sun.light_color = Color("#fff4e2")
	sun.shadow_enabled = false
	add_child(sun)

	var floor_mat := StandardMaterial3D.new()
	floor_mat.albedo_color = Color(0.24, 0.26, 0.29)
	floor_mat.roughness = 0.95
	_add_box(Vector3(0.0, -0.1, -2.0), Vector3(16.0, 0.2, 18.0), floor_mat, true)
	var wall_mat := StandardMaterial3D.new()
	wall_mat.albedo_color = Color(0.52, 0.54, 0.57)
	wall_mat.roughness = 0.92
	_add_box(Vector3(0.0, 2.0, -5.2), Vector3(12.0, 4.0, 0.2), wall_mat, true)


func _add_box(pos: Vector3, size: Vector3, mat: Material, collide: bool) -> void:
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = mat
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.position = pos
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	if collide:
		var body := StaticBody3D.new()
		body.position = pos
		var shape := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = size
		shape.shape = box
		body.add_child(shape)
		add_child(body)


func _build_ui() -> void:
	_ui_layer = CanvasLayer.new()
	_ui_layer.name = "LabUI"
	_ui_layer.layer = 80
	add_child(_ui_layer)
	var panel := PanelContainer.new()
	panel.name = "LabPanel"
	panel.position = Vector2(16.0, 16.0)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(8.0 / 255.0, 12.0 / 255.0, 18.0 / 255.0, 0.90)
	sb.border_color = Color(1.0, 1.0, 1.0, 0.16)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(4)
	sb.content_margin_left = 10.0
	sb.content_margin_right = 10.0
	sb.content_margin_top = 8.0
	sb.content_margin_bottom = 8.0
	panel.add_theme_stylebox_override("panel", sb)
	_ui_layer.add_child(panel)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 6)
	panel.add_child(vb)

	var title := Label.new()
	title.text = "LAB ARMES — DUSKDROP"
	title.add_theme_font_size_override("font_size", 14)
	title.add_theme_color_override("font_color", Color("#e5a93c"))
	vb.add_child(title)

	_list = ItemList.new()
	_list.name = "WeaponList"
	_list.custom_minimum_size = Vector2(330.0, 360.0)
	_list.focus_mode = Control.FOCUS_NONE
	_list.max_text_lines = 1
	_list.add_theme_font_size_override("font_size", 12)
	var weapons: Dictionary = GameSettings.weapons()
	for wid in GameSettings.weapon_ids():
		var w: Dictionary = weapons.get(wid, {})
		var label := "%s  (%s)" % [str(w.get("name", wid)), str(wid)]
		var idx := _list.add_item(label)
		_list.set_item_metadata(idx, wid)
		_list.set_item_tooltip(idx, str(w.get("model", "")))
	_list.item_selected.connect(_on_weapon_list_selected)
	vb.add_child(_list)

	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	vb.add_child(grid)
	_add_button(grid, "Hip / ADS (H)", func() -> void: _set_ads(not _ads))
	_add_button(grid, "Tester FPS (T)", func() -> void: _set_test_mode(true))
	_add_button(grid, "Réglage F6", func() -> void: _open_tuner())
	_add_button(grid, "Sauver F7", func() -> void: _save_tuning())
	_add_button(grid, "Recharger F5", func() -> void: _reload_tuning())
	_add_button(grid, "Menu principal", func() -> void: ScreenFade.change_scene("res://scenes/main_menu.tscn"))

	_info = Label.new()
	_info.custom_minimum_size = Vector2(330.0, 0.0)
	_info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_info.add_theme_font_size_override("font_size", 11)
	_info.add_theme_color_override("font_color", Color(0.82, 0.86, 0.90))
	vb.add_child(_info)


func _add_button(parent: Node, text: String, callback: Callable) -> void:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 12)
	b.pressed.connect(callback)
	parent.add_child(b)


func _on_weapon_list_selected(idx: int) -> void:
	var wid := str(_list.get_item_metadata(idx))
	_select_weapon(wid)


func _cycle_weapon(dir: int) -> void:
	if _list == null or _list.item_count == 0:
		return
	var idx := 0
	for i in range(_list.item_count):
		if str(_list.get_item_metadata(i)) == _current_id:
			idx = i
			break
	idx = (idx + dir + _list.item_count) % _list.item_count
	_select_weapon(str(_list.get_item_metadata(idx)))


func _select_weapon(id: String) -> void:
	if not GameSettings.weapons().has(id):
		return
	_current_id = id
	for i in range(_list.item_count):
		if str(_list.get_item_metadata(i)) == id:
			_list.select(i)
			_list.ensure_current_is_visible()
			break
	if player != null and str(player.weapon.get("id", "")) != id:
		player.select_loadout_weapon(id)
		if _preview_mode:
			player.tuning_preview_ads = _ads
			player.call("_apply_weapon_tuning_state", _ads)
	_info_dirty = true


func _set_ads(on: bool) -> void:
	_ads = on
	if player != null:
		if _preview_mode and _preview_mode and not tuner.is_active():
			player.tuning_preview_ads = _ads
			player.call("_apply_weapon_tuning_state", _ads)
		else:
			player.tuning_preview_ads = _ads
	_info_dirty = true


func _set_test_mode(on: bool) -> void:
	if player == null:
		return
	if on:
		if tuner != null and tuner.is_active():
			tuner.close()
		_preview_mode = false
		player.set_tuning_mode(false)
		player.tuning_preview_ads = false
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	else:
		_preview_mode = true
		player.set_tuning_mode(true)
		player.tuning_preview_ads = _ads
		player.call("_apply_weapon_tuning_state", _ads)
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_info_dirty = true


func _open_tuner() -> void:
	if not _preview_mode or tuner == null:
		return
	if not tuner.is_active():
		tuner.open()
		# set_tuning_mode(true) remet l'aperçu en hip : on restaure le mode ADS choisi.
		player.tuning_preview_ads = _ads
		player.call("_apply_weapon_tuning_state", _ads)


func _save_tuning() -> void:
	if player != null:
		player.save_viewmodel_tuning()
		_refresh_saved_weapon_colors()


func _reload_tuning() -> void:
	if player != null:
		player.reload_viewmodel_tuning()
		_refresh_saved_weapon_colors()


func _input(event: InputEvent) -> void:
	if tuner != null and tuner.is_active():
		if tuner.handle_input(event):
			get_viewport().set_input_as_handled()
			return
	if event is InputEventJoypadButton:
		var jb := event as InputEventJoypadButton
		if jb.pressed:
			if _preview_mode:
				match jb.button_index:
					JOY_BUTTON_DPAD_UP, JOY_BUTTON_DPAD_LEFT, JOY_BUTTON_LEFT_SHOULDER:
						_cycle_weapon(-1)
					JOY_BUTTON_DPAD_DOWN, JOY_BUTTON_DPAD_RIGHT, JOY_BUTTON_RIGHT_SHOULDER:
						_cycle_weapon(1)
					JOY_BUTTON_Y:
						_set_ads(not _ads)
					JOY_BUTTON_A:
						_set_test_mode(true)
					JOY_BUTTON_X:
						_open_tuner()
					JOY_BUTTON_START:
						ScreenFade.change_scene("res://scenes/main_menu.tscn")
			else:
				if jb.button_index == JOY_BUTTON_BACK or jb.button_index == JOY_BUTTON_START:
					_set_test_mode(false)
			get_viewport().set_input_as_handled()
		return
	if event is InputEventKey and event.pressed and not event.echo:
		var kev := event as InputEventKey
		var kc := kev.keycode if kev.keycode != 0 else kev.physical_keycode
		if _preview_mode:
			if kc == KEY_F6:
				_open_tuner()
				get_viewport().set_input_as_handled()
				return
			if kc == KEY_H:
				_set_ads(not _ads)
				get_viewport().set_input_as_handled()
				return
			if kc == KEY_T:
				_set_test_mode(true)
				get_viewport().set_input_as_handled()
				return
			if kc == KEY_F5:
				_reload_tuning()
				get_viewport().set_input_as_handled()
				return
			if kc == KEY_F7:
				_save_tuning()
				get_viewport().set_input_as_handled()
				return
		else:
			if kc == KEY_TAB or kc == KEY_T or kc == KEY_F1:
				_set_test_mode(false)
				get_viewport().set_input_as_handled()
				return


func _process(dt: float) -> void:
	if player == null or tuner == null:
		return
	var ta := tuner.is_active()
	if _tuner_was_active and not ta:
		_refresh_saved_weapon_colors()
	_tuner_was_active = ta
	if ta:
		_ads = player.tuning_preview_ads
	if _ui_layer != null:
		_ui_layer.visible = (not ta) and _preview_mode
	if _preview_mode and not ta:
		_poll_pad_nav(dt)
		if not player.tuning_mode:
			player.set_tuning_mode(true)
		if player.tuning_preview_ads != _ads:
			player.tuning_preview_ads = _ads
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif not _preview_mode:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if not ta else Input.MOUSE_MODE_VISIBLE
	if _info_dirty:
		_info_dirty = false
		_update_info()


func _poll_pad_nav(dt: float) -> void:
	if _pad_nav_cd > 0.0:
		_pad_nav_cd -= dt
	var pads := Input.get_connected_joypads()
	if pads.is_empty():
		return
	var ly := Input.get_joy_axis(int(pads[0]), JOY_AXIS_LEFT_Y)
	if absf(ly) < 0.6 or _pad_nav_cd > 0.0:
		return
	_cycle_weapon(1 if ly > 0.0 else -1)
	_pad_nav_cd = 0.25


func _update_info() -> void:
	if _info == null or player == null:
		return
	var wid := str(player.weapon.get("id", ""))
	var wname := str(player.weapon.get("name", wid))
	var s := "%s (%s)\n" % [wname, wid]
	if _preview_mode:
		s += "Mode aperçu — souris libre. Clique une arme dans la liste.\n"
		s += "Armes simplifiées (matériaux unis, sans textures) pour un chargement rapide.\n"
		s += "H : Hip / ADS · T : tester en FPS (ZQSD, clic gauche tirer, clic droit viser, R recharger)\n"
		s += "Manette : croix/LB-RB = arme · Y = Hip/ADS · A = tester en FPS · X = réglage · Start = menu\n"
		s += "F6 : réglage interactif (glisser mains/arme, clic droit rotation main seule ou arme, Ctrl+molette/O-P doigts, F7 sauve, F5 recharge)"
	else:
		s += "Mode test FPS — ZQSD + souris ou sticks · Tab / T / F1 / Retour manette : revenir au choix d'arme"
	_info.text = s
