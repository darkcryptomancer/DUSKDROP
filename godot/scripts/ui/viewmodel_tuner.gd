class_name ViewmodelTuner
extends CanvasLayer
## Mode réglage viewmodel (dev) : F6 ouvre/ferme, F5 recharge le JSON,
## F7 sauvegarde. Clic gauche + glisser sur une main ou sur le repère ARME =
## déplacement direct (les mains restent attachées à l'arme) ; clic droit +
## glisser = rotations ; molette = profondeur ; H = hip/ADS. Repères visuels
## projetés à l'écran (cyan = main gauche, orange = main droite, jaune = arme).

const HIT_RADIUS := 85.0
const WEAPON_RADIUS := 95.0
const DEPTH_STEP := 0.002

var player: Player
var arena: Node

var _overlay: TunerOverlay
var _panel: PanelContainer
var _label: Label
var _active := false
var _drag_side := ""
var _drag_depth := 0.0
var _drag_start_cursor := Vector3.ZERO
var _drag_start_off := Vector3.ZERO
var _weapon_dragging := false
var _weapon_depth := 0.0
var _weapon_start_cam := Vector3.ZERO
var _weapon_start_off := Vector3.ZERO
var _rot_mode := ""
var _last_mouse := Vector2.ZERO
var _feedback := ""
var _feedback_timer := 0.0


class TunerOverlay extends Control:
	var tuner
	var anchors: Dictionary = {}
	var mouse_pos := Vector2.ZERO
	var dragging_side := ""
	var ads_preview := false
	var weapon_pos := Vector2.ZERO
	var weapon_visible := false
	var weapon_hovered := false
	var dragging_weapon := false

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		queue_redraw()

	func _draw() -> void:
		var s := size
		if s.x <= 1.0 or s.y <= 1.0:
			return
		if ads_preview:
			var c := s * 0.5
			draw_line(c + Vector2(-22.0, 0.0), c + Vector2(22.0, 0.0), Color(1.0, 1.0, 1.0, 0.45), 1.0, true)
			draw_line(c + Vector2(0.0, -22.0), c + Vector2(0.0, 22.0), Color(1.0, 1.0, 1.0, 0.45), 1.0, true)
			draw_arc(c, 14.0, 0.0, TAU, 24, Color(1.0, 1.0, 1.0, 0.35), 1.0, true)
		var font := get_theme_default_font()
		# Repère ARME (jaune) : déplace l'arme avec les mains attachées.
		if weapon_visible:
			var wcol := Color("#ffe066")
			if weapon_hovered or dragging_weapon:
				wcol = wcol.lightened(0.25)
			draw_circle(weapon_pos, 38.0, Color(wcol.r, wcol.g, wcol.b, 0.09))
			draw_arc(weapon_pos, 22.0, 0.0, TAU, 36, Color(0.0, 0.0, 0.0, 0.65), 5.0, true)
			draw_arc(weapon_pos, 22.0, 0.0, TAU, 36, wcol, 2.5, true)
			# Petit losange central
			var d := 8.0
			draw_colored_polygon(PackedVector2Array([
				weapon_pos + Vector2(0.0, -d), weapon_pos + Vector2(d, 0.0),
				weapon_pos + Vector2(0.0, d), weapon_pos + Vector2(-d, 0.0),
			]), Color(wcol.r, wcol.g, wcol.b, 0.9))
			if font != null:
				var wt := "ARME (glisser)" if not dragging_weapon else "ARME EN DÉPLACEMENT"
				var wc := wcol
				wc.a = 0.95
				draw_string(font, weapon_pos + Vector2(-90.0, -32.0), wt, HORIZONTAL_ALIGNMENT_CENTER, 180.0, 12, wc)
		# Repères mains
		for side in ["left", "right"]:
			var data: Dictionary = anchors.get(side, {})
			if data.is_empty() or not bool(data.get("visible", false)):
				continue
			var pos: Vector2 = data.get("pos", Vector2.ZERO)
			var col := Color("#58d7ff") if side == "left" else Color("#ffb454")
			var hovered: bool = str(side) == dragging_side or mouse_pos.distance_to(pos) <= 85.0
			if hovered:
				col = col.lightened(0.25)
			draw_circle(pos, 46.0, Color(col.r, col.g, col.b, 0.10))
			draw_arc(pos, 30.0, 0.0, TAU, 40, Color(0.0, 0.0, 0.0, 0.65), 6.0, true)
			draw_arc(pos, 30.0, 0.0, TAU, 40, col, 3.0, true)
			draw_line(pos + Vector2(-9.0, 0.0), pos + Vector2(9.0, 0.0), col, 2.0, true)
			draw_line(pos + Vector2(0.0, -9.0), pos + Vector2(0.0, 9.0), col, 2.0, true)
			draw_circle(pos, 3.2, col)
			if font != null:
				var txt := "MAIN GAUCHE" if side == "left" else "MAIN DROITE"
				var tcol := col
				tcol.a = 0.95
				draw_string(font, pos + Vector2(-80.0, 58.0), txt, HORIZONTAL_ALIGNMENT_CENTER, 160.0, 13, tcol)
				if side == dragging_side:
					draw_string(font, pos + Vector2(-80.0, -42.0), "EN DÉPLACEMENT", HORIZONTAL_ALIGNMENT_CENTER, 160.0, 11, tcol)
		# Cible sous la souris pendant un glisser
		if dragging_side != "" or dragging_weapon:
			var mc := Color("#ffe066") if dragging_weapon else (Color("#58d7ff") if dragging_side == "left" else Color("#ffb454"))
			draw_arc(mouse_pos, 20.0, 0.0, TAU, 32, Color(0.0, 0.0, 0.0, 0.65), 5.0, true)
			draw_arc(mouse_pos, 20.0, 0.0, TAU, 32, mc, 2.5, true)
			draw_line(mouse_pos + Vector2(-12.0, 0.0), mouse_pos + Vector2(12.0, 0.0), mc, 2.0, true)
			draw_line(mouse_pos + Vector2(0.0, -12.0), mouse_pos + Vector2(0.0, 12.0), mc, 2.0, true)
			if dragging_weapon and weapon_visible:
				draw_dashed_line(weapon_pos, mouse_pos, Color(mc.r, mc.g, mc.b, 0.55), 1.5, 8.0, true)
			elif dragging_side != "":
				var data_d: Dictionary = anchors.get(dragging_side, {})
				if not data_d.is_empty() and bool(data_d.get("visible", false)):
					draw_dashed_line(data_d.get("pos", Vector2.ZERO) as Vector2, mouse_pos, Color(mc.r, mc.g, mc.b, 0.55), 1.5, 8.0, true)


func setup(p_player: Player, p_arena: Node) -> void:
	player = p_player
	arena = p_arena
	layer = 95
	_overlay = TunerOverlay.new()
	_overlay.name = "TunerOverlay"
	_overlay.tuner = self
	add_child(_overlay)
	_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_build_panel()
	visible = false
	set_process(true)


func _build_panel() -> void:
	_panel = PanelContainer.new()
	_panel.name = "TunerPanel"
	_panel.position = Vector2(16.0, 230.0)
	_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(8.0 / 255.0, 12.0 / 255.0, 18.0 / 255.0, 0.92)
	sb.border_color = Color("#e5a93c")
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(4)
	sb.content_margin_left = 12.0
	sb.content_margin_right = 12.0
	sb.content_margin_top = 10.0
	sb.content_margin_bottom = 10.0
	_panel.add_theme_stylebox_override("panel", sb)
	_label = Label.new()
	_label.name = "TunerLabel"
	_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_label.add_theme_font_size_override("font_size", 12)
	_label.add_theme_color_override("font_color", Color("#e8eef5"))
	_label.add_theme_color_override("font_shadow_color", Color(0.0, 0.0, 0.0, 0.85))
	_label.add_theme_constant_override("shadow_offset_x", 1)
	_label.add_theme_constant_override("shadow_offset_y", 1)
	_panel.add_child(_label)
	add_child(_panel)


func is_active() -> bool:
	return _active


func open() -> void:
	if _active or player == null or not is_instance_valid(player):
		return
	_active = true
	visible = true
	_drag_side = ""
	_weapon_dragging = false
	_rot_mode = ""
	_feedback = ""
	_feedback_timer = 0.0
	_last_mouse = get_viewport().get_mouse_position()
	player.set_tuning_mode(true)
	_update_overlay()
	_update_label()


func close() -> void:
	if not _active:
		return
	_active = false
	_drag_side = ""
	_weapon_dragging = false
	_rot_mode = ""
	visible = false
	if player != null and is_instance_valid(player):
		player.set_tuning_mode(false)


func _process(dt: float) -> void:
	if not _active or player == null or not is_instance_valid(player):
		return
	if _feedback_timer > 0.0:
		_feedback_timer -= dt
		if _feedback_timer <= 0.0:
			_feedback = ""
	_update_overlay()
	_update_label()


func _update_overlay() -> void:
	if _overlay == null:
		return
	var cam := player.camera
	var arms := player.gun_arms
	var out: Dictionary = {}
	var w_visible := false
	var w_pos := Vector2.ZERO
	if cam != null and arms != null and is_instance_valid(arms):
		for side in ["left", "right"]:
			if arms.has_method("is_hand_visible") and not bool(arms.call("is_hand_visible", side)):
				out[side] = {"visible": false, "pos": Vector2.ZERO}
				continue
			var loc: Vector3 = arms.call("get_hand_anchor_local", side)
			var world: Vector3 = player.gun_root.global_transform * loc
			if cam.is_position_behind(world):
				out[side] = {"visible": false, "pos": Vector2.ZERO}
			else:
				out[side] = {"visible": true, "pos": cam.unproject_position(world)}
		var hold_local: Vector3 = arms.call("get_hold_local")
		var w_world: Vector3 = player.gun_root.global_transform * hold_local
		if not cam.is_position_behind(w_world):
			w_visible = true
			w_pos = cam.unproject_position(w_world)
	_overlay.anchors = out
	_overlay.mouse_pos = _last_mouse
	_overlay.dragging_side = _drag_side
	_overlay.ads_preview = player.tuning_preview_ads
	_overlay.weapon_visible = w_visible
	_overlay.weapon_pos = w_pos
	_overlay.dragging_weapon = _weapon_dragging
	_overlay.weapon_hovered = _near_weapon(_last_mouse) and _near_hand(_last_mouse) == ""
	_overlay.queue_redraw()


func _vec3(v: Variant) -> Vector3:
	if v is Array and (v as Array).size() >= 3:
		var a: Array = v as Array
		return Vector3(float(a[0]), float(a[1]), float(a[2]))
	if v is Vector3:
		return v as Vector3
	return Vector3.ZERO


func _num(key: String, fallback: float) -> float:
	if player == null:
		return fallback
	var v: Variant = player.get_viewmodel_tuning_value(key, null)
	if v is float or v is int:
		return float(v)
	return fallback


func _add_num(key: String, delta: float) -> void:
	if player == null:
		return
	player.set_viewmodel_tuning_value(key, _num(key, 0.0) + delta)


func _update_label() -> void:
	if _label == null or player == null:
		return
	var wid := str(player.weapon.get("id", ""))
	var wname := str(player.weapon.get("name", wid))
	var mode := "ADS (H = hip)" if player.tuning_preview_ads else "HIP (H = ADS)"
	var s := "MODE RÉGLAGE — %s (%s) — %s\n" % [wname, wid, mode]
	s += "Clic gauche + glisser : main (cercle cyan/orange) ou ARME (losange jaune, mains attachées qui suivent).\n"
	s += "Clic droit + glisser : rotation (sur une main = bras ; sur l'arme = arme) · Ctrl = roulis. Q/E : roulis bras ±1°.\n"
	s += "Molette : profondeur (Maj = fin) · [ / ] : échelle arme · H : hip/ADS\n"
	if player.tuning_preview_ads:
		s += "ADS : Alt + clic droit = décalage mire (sight_offset x/y) · Alt + molette = recul œil (ads_sight_z) · Alt+Ctrl + molette = FOV\n"
	s += "F5 recharger JSON · F7 sauvegarder (hip et ADS séparés) · F6 / Échap quitter\n"
	var orr := _vec3(player.get_viewmodel_tuning_value("wrist_r_offset", null))
	var orl := _vec3(player.get_viewmodel_tuning_value("wrist_l_offset", null))
	var wo := _vec3(player.get_viewmodel_tuning_value("weapon_offset", null))
	var sc_v: Variant = player.get_viewmodel_tuning_value("arm_scale", 1.0)
	var sc_f := float(sc_v) if (sc_v is float or sc_v is int) else 1.0
	var wsc := _num("weapon_scale", 1.0)
	s += "Main D (%.4f, %.4f, %.4f) · Main G (%.4f, %.4f, %.4f) · éch. mains %.3f" % [
		orr.x, orr.y, orr.z, orl.x, orl.y, orl.z, sc_f]
	s += "\nArme off (%.3f, %.3f, %.3f) · rot P %.1f° Y %.1f° R %.1f° · éch. %.2f" % [
		wo.x, wo.y, wo.z, _num("weapon_pitch_deg", 0.0), _num("weapon_yaw_deg", 0.0),
		_num("weapon_roll_deg", 0.0), wsc]
	s += "\nBras rot P %.1f° Y %.1f° R %.1f°" % [
		_num("arm_pitch_deg", 0.0), _num("arm_yaw_deg", 0.0), _num("arm_roll_deg", 0.0)]
	if player.tuning_preview_ads:
		var so := _vec3(player.get_viewmodel_tuning_value("sight_offset", null))
		s += " · mire (%.4f, %.4f, %.4f) · ads_z %.3f · FOV %.1f" % [
			so.x, so.y, so.z,
			float(player.call("get_effective_ads_sight_z")),
			float(player.call("get_effective_ads_fov"))]
	if _feedback != "":
		s += "\n" + _feedback
	_label.text = s


func _offset_key(side: String) -> String:
	return "wrist_r_offset" if side == "right" else "wrist_l_offset"


func _current_offset(side: String) -> Vector3:
	if player == null:
		return Vector3.ZERO
	return _vec3(player.get_viewmodel_tuning_value(_offset_key(side), null))


func _set_offset(side: String, off: Vector3) -> void:
	if player == null:
		return
	player.set_viewmodel_tuning_value(_offset_key(side), [off.x, off.y, off.z])


func _near_hand(pos: Vector2) -> String:
	if _overlay == null:
		return ""
	var best := ""
	var best_d := HIT_RADIUS
	for side in ["left", "right"]:
		var data: Dictionary = _overlay.anchors.get(side, {})
		if data.is_empty() or not bool(data.get("visible", false)):
			continue
		var d := pos.distance_to(data.get("pos", Vector2.ZERO) as Vector2)
		if d <= best_d:
			best_d = d
			best = str(side)
	return best


func _near_weapon(pos: Vector2) -> bool:
	if _overlay == null or not _overlay.weapon_visible:
		return false
	return pos.distance_to(_overlay.weapon_pos) <= WEAPON_RADIUS


func _cursor_local_at_depth(mouse_pos: Vector2, depth: float) -> Vector3:
	var cam := player.camera
	if cam == null:
		return Vector3.ZERO
	var ray_o := cam.project_ray_origin(mouse_pos)
	var ray_d := cam.project_ray_normal(mouse_pos)
	var inv := cam.global_transform.affine_inverse()
	var o_loc := inv * ray_o
	var d_loc := inv.basis * ray_d
	if absf(d_loc.z) < 1e-6:
		return Vector3.ZERO
	var t := (depth - o_loc.z) / d_loc.z
	var world := ray_o + ray_d * t
	return player.gun_root.global_transform.affine_inverse() * world


func _cursor_cam_local(mouse_pos: Vector2, depth: float) -> Vector3:
	var cam := player.camera
	if cam == null:
		return Vector3.ZERO
	var ray_o := cam.project_ray_origin(mouse_pos)
	var ray_d := cam.project_ray_normal(mouse_pos)
	var inv := cam.global_transform.affine_inverse()
	var o_loc := inv * ray_o
	var d_loc := inv.basis * ray_d
	if absf(d_loc.z) < 1e-6:
		return Vector3.ZERO
	var t := (depth - o_loc.z) / d_loc.z
	var world := ray_o + ray_d * t
	return inv * world


func _begin_drag(side: String, mouse_pos: Vector2) -> void:
	var arms := player.gun_arms
	var cam := player.camera
	if arms == null or not is_instance_valid(arms) or cam == null:
		return
	var anchor_local: Vector3 = arms.call("get_hand_anchor_local", side)
	var world: Vector3 = player.gun_root.global_transform * anchor_local
	var depth: float = (cam.global_transform.affine_inverse() * world).z
	_drag_side = side
	_weapon_dragging = false
	_drag_depth = depth
	_drag_start_off = _current_offset(side)
	_drag_start_cursor = _cursor_local_at_depth(mouse_pos, depth)
	_feedback = "Main attrapée — déplace la souris (molette = profondeur, clic droit = rotation bras)"
	_feedback_timer = 2.5


func _update_drag_to_cursor(mouse_pos: Vector2) -> void:
	if _drag_side == "":
		return
	var c := _cursor_local_at_depth(mouse_pos, _drag_depth)
	var off := _drag_start_off + (c - _drag_start_cursor)
	off.x = clampf(off.x, -0.6, 0.6)
	off.y = clampf(off.y, -0.6, 0.6)
	off.z = clampf(off.z, -0.6, 0.6)
	_set_offset(_drag_side, off)


func _begin_weapon_drag(mouse_pos: Vector2) -> void:
	var arms := player.gun_arms
	var cam := player.camera
	if arms == null or not is_instance_valid(arms) or cam == null:
		return
	var anchor_local: Vector3 = arms.call("get_hold_local")
	var world: Vector3 = player.gun_root.global_transform * anchor_local
	var inv := cam.global_transform.affine_inverse()
	var cl := inv * world
	_weapon_dragging = true
	_drag_side = ""
	_weapon_depth = cl.z
	_weapon_start_cam = _cursor_cam_local(mouse_pos, _weapon_depth)
	_weapon_start_off = _vec3(player.get_viewmodel_tuning_value("weapon_offset", null))
	_feedback = "Arme attrapée (mains attachées) — glisser = déplacer, molette = profondeur, clic droit = rotation"
	_feedback_timer = 2.5


func _update_weapon_drag(mouse_pos: Vector2) -> void:
	if not _weapon_dragging:
		return
	var c := _cursor_cam_local(mouse_pos, _weapon_depth)
	var off := _weapon_start_off + (c - _weapon_start_cam)
	off.x = clampf(off.x, -1.5, 1.5)
	off.y = clampf(off.y, -1.5, 1.5)
	off.z = clampf(off.z, -1.5, 1.5)
	if player != null:
		player.set_viewmodel_tuning_value("weapon_offset", [off.x, off.y, off.z])


func _begin_rot_drag(mb: InputEventMouseButton) -> void:
	if player.tuning_preview_ads and mb.alt_pressed:
		_rot_mode = "sight"
		_feedback = "Décalage mire ADS (sight_offset) — glisser"
	elif _near_hand(mb.position) != "":
		_rot_mode = "arms"
		_feedback = "Rotation des bras — Ctrl = roulis"
	else:
		_rot_mode = "weapon"
		_feedback = "Rotation de l'arme (mains attachées) — Ctrl = roulis"
	_feedback_timer = 2.0


func _apply_rotation_motion(mm: InputEventMouseMotion) -> void:
	if _rot_mode == "":
		return
	if _rot_mode == "sight":
		var off := _vec3(player.get_viewmodel_tuning_value("sight_offset", null))
		off.x += mm.relative.x * 0.0005
		off.y -= mm.relative.y * 0.0005
		player.set_viewmodel_tuning_value("sight_offset", [off.x, off.y, off.z])
		return
	var fine := 0.05 if mm.shift_pressed else 0.25
	var prefix := "arm_" if _rot_mode == "arms" else "weapon_"
	if mm.ctrl_pressed:
		_add_num(prefix + "roll_deg", mm.relative.x * fine)
	else:
		_add_num(prefix + "yaw_deg", mm.relative.x * fine)
		_add_num(prefix + "pitch_deg", mm.relative.y * fine)


func handle_input(event: InputEvent) -> bool:
	if not _active:
		return false
	if event is InputEventKey:
		var kev := event as InputEventKey
		if not kev.pressed or kev.echo:
			return true
		var kc := kev.keycode if kev.keycode != 0 else kev.physical_keycode
		var fine := 0.1 if kev.shift_pressed else 1.0
		if kc == KEY_F6 or kc == KEY_ESCAPE:
			close()
		elif kc == KEY_F5:
			var ok: bool = bool(player.call("reload_viewmodel_tuning"))
			_feedback = "JSON rechargé" if ok else "JSON introuvable/invalide — valeurs par défaut"
			_feedback_timer = 2.5
		elif kc == KEY_F7:
			var ok: bool = bool(player.call("save_viewmodel_tuning"))
			_feedback = "Sauvegardé dans data/viewmodel_tuning.json" if ok else "Échec sauvegarde"
			_feedback_timer = 2.5
		elif kc == KEY_H:
			player.tuning_preview_ads = not player.tuning_preview_ads
			_drag_side = ""
			_weapon_dragging = false
			_rot_mode = ""
			_feedback = "Aperçu ADS (H = hip)" if player.tuning_preview_ads else "Aperçu hip (H = ADS)"
			_feedback_timer = 1.6
		elif kc == KEY_Q:
			_add_num("arm_roll_deg", -fine)
		elif kc == KEY_E:
			_add_num("arm_roll_deg", fine)
		elif kc == KEY_BRACKETLEFT:
			_add_num("weapon_scale", -0.02 * fine)
		elif kc == KEY_BRACKETRIGHT:
			_add_num("weapon_scale", 0.02 * fine)
		return true
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			_last_mouse = mb.position
			if mb.pressed:
				var side := _near_hand(mb.position)
				if side != "":
					_begin_drag(side, mb.position)
				elif _near_weapon(mb.position):
					_begin_weapon_drag(mb.position)
			else:
				_drag_side = ""
				_weapon_dragging = false
		elif mb.button_index == MOUSE_BUTTON_RIGHT:
			_last_mouse = mb.position
			if mb.pressed:
				_begin_rot_drag(mb)
			else:
				_rot_mode = ""
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP or mb.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			_last_mouse = mb.position
			var dir := -1.0 if mb.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0
			var step := DEPTH_STEP * (0.25 if mb.shift_pressed else 1.0)
			if player.tuning_preview_ads and mb.alt_pressed:
				if mb.ctrl_pressed:
					var fov := float(player.call("get_effective_ads_fov"))
					player.set_viewmodel_tuning_value("ads_fov", clampf(fov + dir * 0.5, 15.0, 90.0))
				else:
					var az := float(player.call("get_effective_ads_sight_z"))
					player.set_viewmodel_tuning_value("ads_sight_z", az + dir * 0.004)
			elif _weapon_dragging:
				_weapon_depth += dir * step
				_update_weapon_drag(mb.position)
			elif _drag_side != "":
				_drag_depth += dir * step
				_update_drag_to_cursor(mb.position)
			else:
				var side := _near_hand(mb.position)
				if side != "":
					_set_offset(side, _current_offset(side) + Vector3(0.0, 0.0, dir * step))
				elif _near_weapon(mb.position):
					var wo := _vec3(player.get_viewmodel_tuning_value("weapon_offset", null))
					wo.z += dir * step
					player.set_viewmodel_tuning_value("weapon_offset", [wo.x, wo.y, wo.z])
		return true
	if event is InputEventMouseMotion:
		var mm := event as InputEventMouseMotion
		_last_mouse = mm.position
		if _drag_side != "":
			_update_drag_to_cursor(mm.position)
		elif _weapon_dragging:
			_update_weapon_drag(mm.position)
		elif _rot_mode != "":
			_apply_rotation_motion(mm)
		return true
	return true
