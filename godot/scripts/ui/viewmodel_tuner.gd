class_name ViewmodelTuner
extends CanvasLayer
## Mode réglage viewmodel (dev) : F6 ouvre/ferme, F5 recharge le JSON,
## F7 sauvegarde, F1 masque/affiche l'aide. Clic gauche + glisser sur une main,
## sur un repère BRAS ou sur le repère ARME = déplacement direct (le bras bouge
## sans déplacer la main, les mains restent attachées à l'arme) ; clic droit +
## glisser sur une main = rotation de CETTE MAIN seule (poignet, le bras ne
## bouge pas), sur l'ARME = rotation gauche/droite et haut/bas de l'arme
## (mains attachées) ; Ctrl = lacet main / roulis arme. Molette = profondeur ;
## Ctrl + molette (ou touches 1/2 main gauche, 3/4 main droite, O/P main
## ciblée) = ouvrir/fermer les doigts. Manette : LB/RB cible, stick G
## déplacer, stick D paume haut/bas + tangage, croix haut/bas profondeur,
## croix G/D lacet, LT/RT fermer/ouvrir, Y hip/ADS, X sauver, Back recharger,
## Start quitter. Repères projetés à l'écran : cyan = main gauche, orange =
## main droite, vert = bras gauche, violet = bras droit, jaune = arme.

const HIT_RADIUS := 85.0
const ARM_RADIUS := 70.0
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
var _arm_dragging_side := ""
var _arm_drag_depth := 0.0
var _arm_drag_start_cursor := Vector3.ZERO
var _arm_drag_start_off := Vector3.ZERO
var _rot_mode := ""
var _last_mouse := Vector2.ZERO
var _selected_side := "left"
var _pad_target := "left"
var _feedback := ""
var _feedback_timer := 0.0


class TunerOverlay extends Control:
	var tuner
	var anchors: Dictionary = {}
	var arm_anchors: Dictionary = {}
	var arm_dragging_side := ""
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
		# Repère ARME (jaune) : déplace / pivote l'arme avec les mains attachées.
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
				var wt := "ARME (glisser / clic D rot.)" if not dragging_weapon else "ARME EN DÉPLACEMENT"
				var wc := wcol
				wc.a = 0.95
				draw_string(font, weapon_pos + Vector2(-110.0, -32.0), wt, HORIZONTAL_ALIGNMENT_CENTER, 220.0, 12, wc)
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
		# Repères BRAS (vert = gauche, violet = droit) : déplace le bras
		# gauche/droite + haut/bas ; la main reste ancrée sur l'arme.
		for side in ["left", "right"]:
			var adata: Dictionary = arm_anchors.get(side, {})
			if adata.is_empty() or not bool(adata.get("visible", false)):
				continue
			var apos: Vector2 = adata.get("pos", Vector2.ZERO)
			var acol := Color("#6dff9c") if side == "left" else Color("#d09cff")
			var ahover: bool = str(side) == arm_dragging_side or mouse_pos.distance_to(apos) <= ARM_RADIUS
			if ahover:
				acol = acol.lightened(0.2)
			draw_circle(apos, 30.0, Color(acol.r, acol.g, acol.b, 0.10))
			draw_arc(apos, 19.0, 0.0, TAU, 32, Color(0.0, 0.0, 0.0, 0.65), 5.0, true)
			draw_arc(apos, 19.0, 0.0, TAU, 32, acol, 2.2, true)
			# Petites flèches gauche/droite + haut/bas
			draw_line(apos + Vector2(-10.0, 0.0), apos + Vector2(10.0, 0.0), acol, 1.8, true)
			draw_line(apos + Vector2(0.0, -10.0), apos + Vector2(0.0, 10.0), acol, 1.8, true)
			if font != null:
				var atxt := "BRAS G" if side == "left" else "BRAS D"
				var atcol := acol
				atcol.a = 0.95
				draw_string(font, apos + Vector2(-60.0, 38.0), atxt, HORIZONTAL_ALIGNMENT_CENTER, 120.0, 11, atcol)
		# Cible sous la souris pendant un glisser
		if dragging_side != "" or dragging_weapon or arm_dragging_side != "":
			var mc := Color("#ffe066") if dragging_weapon else (Color("#58d7ff") if dragging_side == "left" else Color("#ffb454"))
			if arm_dragging_side != "":
				mc = Color("#6dff9c") if arm_dragging_side == "left" else Color("#d09cff")
			draw_arc(mouse_pos, 20.0, 0.0, TAU, 32, Color(0.0, 0.0, 0.0, 0.65), 5.0, true)
			draw_arc(mouse_pos, 20.0, 0.0, TAU, 32, mc, 2.5, true)
			draw_line(mouse_pos + Vector2(-12.0, 0.0), mouse_pos + Vector2(12.0, 0.0), mc, 2.0, true)
			draw_line(mouse_pos + Vector2(0.0, -12.0), mouse_pos + Vector2(0.0, 12.0), mc, 2.0, true)
			if dragging_weapon and weapon_visible:
				draw_dashed_line(weapon_pos, mouse_pos, Color(mc.r, mc.g, mc.b, 0.55), 1.5, 8.0, true)
			elif arm_dragging_side != "":
				var adata_d: Dictionary = arm_anchors.get(arm_dragging_side, {})
				if not adata_d.is_empty() and bool(adata_d.get("visible", false)):
					draw_dashed_line(adata_d.get("pos", Vector2.ZERO) as Vector2, mouse_pos, Color(mc.r, mc.g, mc.b, 0.55), 1.5, 8.0, true)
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
	# Panneau compact en haut à gauche (ne recouvre plus la mire en ADS) ;
	# F1 le masque complètement pour dégager toute la vue.
	_panel = PanelContainer.new()
	_panel.name = "TunerPanel"
	_panel.position = Vector2(12.0, 12.0)
	_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(8.0 / 255.0, 12.0 / 255.0, 18.0 / 255.0, 0.80)
	sb.border_color = Color("#e5a93c")
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(4)
	sb.content_margin_left = 9.0
	sb.content_margin_right = 9.0
	sb.content_margin_top = 6.0
	sb.content_margin_bottom = 6.0
	_panel.add_theme_stylebox_override("panel", sb)
	_label = Label.new()
	_label.name = "TunerLabel"
	_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_label.add_theme_font_size_override("font_size", 11)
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
	_arm_dragging_side = ""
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
	_arm_dragging_side = ""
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
	_poll_gamepad(dt)
	_update_overlay()
	_update_label()


func _update_overlay() -> void:
	if _overlay == null:
		return
	var cam := player.camera
	var arms := player.gun_arms
	var out: Dictionary = {}
	var arm_out: Dictionary = {}
	var w_visible := false
	var w_pos := Vector2.ZERO
	if cam != null and arms != null and is_instance_valid(arms):
		for side in ["left", "right"]:
			if arms.has_method("is_hand_visible") and not bool(arms.call("is_hand_visible", side)):
				out[side] = {"visible": false, "pos": Vector2.ZERO}
				arm_out[side] = {"visible": false, "pos": Vector2.ZERO}
				continue
			var loc: Vector3 = arms.call("get_hand_anchor_local", side)
			var world: Vector3 = player.gun_root.global_transform * loc
			if cam.is_position_behind(world):
				out[side] = {"visible": false, "pos": Vector2.ZERO}
			else:
				out[side] = {"visible": true, "pos": cam.unproject_position(world)}
			var aloc: Vector3 = arms.call("get_arm_anchor_local", side)
			var aworld: Vector3 = player.gun_root.global_transform * aloc
			if cam.is_position_behind(aworld):
				arm_out[side] = {"visible": false, "pos": Vector2.ZERO}
			else:
				arm_out[side] = {"visible": true, "pos": cam.unproject_position(aworld)}
		var hold_local: Vector3 = arms.call("get_hold_local")
		var w_world: Vector3 = player.gun_root.global_transform * hold_local
		if not cam.is_position_behind(w_world):
			w_visible = true
			w_pos = cam.unproject_position(w_world)
	_overlay.anchors = out
	_overlay.arm_anchors = arm_out
	_overlay.arm_dragging_side = _arm_dragging_side
	_overlay.mouse_pos = _last_mouse
	_overlay.dragging_side = _drag_side
	_overlay.ads_preview = player.tuning_preview_ads
	_overlay.weapon_visible = w_visible
	_overlay.weapon_pos = w_pos
	_overlay.dragging_weapon = _weapon_dragging
	_overlay.weapon_hovered = _pick_target(_last_mouse) == "weapon"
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
	var nv := _num(key, 0.0) + delta
	if key.ends_with("_open_deg"):
		nv = clampf(nv, -80.0, 120.0)
	elif key == "weapon_scale":
		nv = clampf(nv, 0.25, 3.0)
	player.set_viewmodel_tuning_value(key, nv)


func _hand_prefix(side: String) -> String:
	return "hand_l_" if side == "left" else "hand_r_"


func _hand_open_key(side: String) -> String:
	return "hand_l_open_deg" if side == "left" else "hand_r_open_deg"


func _side_label(side: String) -> String:
	return "gauche" if side == "left" else "droite"


func _update_label() -> void:
	if _label == null or player == null:
		return
	var wid := str(player.weapon.get("id", ""))
	var ads := player.tuning_preview_ads
	var mode := "ADS" if ads else "HIP"
	var s := "RÉGLAGE %s — %s · H=hip/ADS · F1=aide · F6=quitter\n" % [wid, mode]
	s += "Clic G glisser : main, BRAS (vert/violet, la main reste sur l'arme) ou ARME · Clic D : rotation\n"
	s += "  ARME en ADS : vertical = avant/arrière · Maj+vertical = haut/bas · horizontal = gauche/droite\n"
	s += "  ARME en hip : vertical = haut/bas · Maj+vertical = avant/arrière · molette = profondeur\n"
	s += "  main : horizontal = paume haut/bas · vertical = tangage · Ctrl = lacet · Q/E = paume ±1°\n"
	s += "  ARME (clic D) : horizontal = gauche/droite · vertical = haut/bas · Ctrl = roulis\n"
	s += "Ouvrir/fermer doigts : 1/2 main gauche · 3/4 main droite · Ctrl+molette sur une main · O/P ciblée\n"
	s += "Molette : profondeur · Maj = fin · [ ] : échelle arme\n"
	if ads:
		s += "ADS : Alt+clic D = mire · Alt+molette = recul œil · Alt+Ctrl+molette = FOV\n"
	s += "Manette : LB/RB cible (mains, bras, arme) · stick G déplacer · stick D paume/tangage · LT/RT doigts\n"
	s += "  croix haut/bas profondeur · croix G/D lacet (main) / roulis (arme) · Y hip/ADS · X sauver · Back recharger · Start quitter\n"
	var off_l := _vec3(player.get_viewmodel_tuning_value("wrist_l_offset", null))
	var off_r := _vec3(player.get_viewmodel_tuning_value("wrist_r_offset", null))
	s += "G off(%.3f,%.3f,%.3f) rot P%.0f Y%.0f R%.0f ouv %.0f°\n" % [
		off_l.x, off_l.y, off_l.z,
		_num("hand_l_pitch_deg", 0.0), _num("hand_l_yaw_deg", 0.0), _num("hand_l_roll_deg", 0.0),
		_num("hand_l_open_deg", 0.0)]
	s += "D off(%.3f,%.3f,%.3f) rot P%.0f Y%.0f R%.0f ouv %.0f°\n" % [
		off_r.x, off_r.y, off_r.z,
		_num("hand_r_pitch_deg", 0.0), _num("hand_r_yaw_deg", 0.0), _num("hand_r_roll_deg", 0.0),
		_num("hand_r_open_deg", 0.0)]
	var aoff_l := _vec3(player.get_viewmodel_tuning_value("arm_l_offset", null))
	var aoff_r := _vec3(player.get_viewmodel_tuning_value("arm_r_offset", null))
	s += "Bras G off(%.3f,%.3f,%.3f) · Bras D off(%.3f,%.3f,%.3f)\n" % [
		aoff_l.x, aoff_l.y, aoff_l.z, aoff_r.x, aoff_r.y, aoff_r.z]
	var wo := _vec3(player.get_viewmodel_tuning_value("weapon_offset", null))
	s += "Arme off(%.3f,%.3f,%.3f) rot P%.1f Y%.1f R%.1f éch %.2f" % [
		wo.x, wo.y, wo.z, _num("weapon_pitch_deg", 0.0), _num("weapon_yaw_deg", 0.0),
		_num("weapon_roll_deg", 0.0), _num("weapon_scale", 1.0)]
	if ads:
		var so := _vec3(player.get_viewmodel_tuning_value("sight_offset", null))
		s += "\nMire (%.3f, %.3f, %.3f) · œil %.3f · FOV %.1f" % [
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


func _arm_offset_key(side: String) -> String:
	return "arm_r_offset" if side == "right" else "arm_l_offset"


func _current_arm_offset(side: String) -> Vector3:
	if player == null:
		return Vector3.ZERO
	return _vec3(player.get_viewmodel_tuning_value(_arm_offset_key(side), null))


func _set_arm_offset(side: String, off: Vector3) -> void:
	if player == null:
		return
	player.set_viewmodel_tuning_value(_arm_offset_key(side), [off.x, off.y, off.z])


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


## Cible la plus proche sous le curseur : main gauche/droite, bras
## gauche/droit ou arme (évite que des repères qui se chevauchent se volent
## le clic : on prend le plus proche).
func _pick_target(pos: Vector2) -> String:
	if _overlay == null:
		return ""
	var best := ""
	var best_d := 1e9
	for side in ["left", "right"]:
		var data: Dictionary = _overlay.anchors.get(side, {})
		if not data.is_empty() and bool(data.get("visible", false)):
			var d := pos.distance_to(data.get("pos", Vector2.ZERO) as Vector2)
			if d <= HIT_RADIUS and d < best_d:
				best_d = d
				best = str(side)
		var adata: Dictionary = _overlay.arm_anchors.get(side, {})
		if not adata.is_empty() and bool(adata.get("visible", false)):
			var da := pos.distance_to(adata.get("pos", Vector2.ZERO) as Vector2)
			if da <= ARM_RADIUS and da < best_d:
				best_d = da
				best = "arm_" + str(side)
	if _overlay.weapon_visible:
		var dw := pos.distance_to(_overlay.weapon_pos)
		if dw <= WEAPON_RADIUS and dw < best_d:
			best = "weapon"
	return best


func _target_hand() -> String:
	var s := _near_hand(_last_mouse)
	if s != "":
		_selected_side = s
	return _selected_side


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
	_selected_side = side
	_pad_target = side
	_weapon_dragging = false
	_arm_dragging_side = ""
	_drag_depth = depth
	_drag_start_off = _current_offset(side)
	_drag_start_cursor = _cursor_local_at_depth(mouse_pos, depth)
	_feedback = "Main attrapée — glisser = déplacer · clic droit = rotation main seule · Ctrl+molette = ouvrir/fermer"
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


func _begin_arm_drag(side: String, mouse_pos: Vector2) -> void:
	var arms := player.gun_arms
	var cam := player.camera
	if arms == null or not is_instance_valid(arms) or cam == null:
		return
	var anchor_local: Vector3 = arms.call("get_arm_anchor_local", side)
	var world: Vector3 = player.gun_root.global_transform * anchor_local
	var depth: float = (cam.global_transform.affine_inverse() * world).z
	_arm_dragging_side = side
	_drag_side = ""
	_weapon_dragging = false
	_pad_target = "arm_" + side
	_arm_drag_depth = depth
	_arm_drag_start_off = _current_arm_offset(side)
	_arm_drag_start_cursor = _cursor_local_at_depth(mouse_pos, depth)
	_feedback = "Bras %s attrapé — glisser gauche/droite + haut/bas (la main reste sur l'arme)" % _side_label(side)
	_feedback_timer = 2.5


func _update_arm_drag(mouse_pos: Vector2) -> void:
	if _arm_dragging_side == "":
		return
	var c := _cursor_local_at_depth(mouse_pos, _arm_drag_depth)
	var off := _arm_drag_start_off + (c - _arm_drag_start_cursor)
	off.x = clampf(off.x, -0.6, 0.6)
	off.y = clampf(off.y, -0.6, 0.6)
	off.z = clampf(off.z, -0.6, 0.6)
	_set_arm_offset(_arm_dragging_side, off)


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
	_arm_dragging_side = ""
	_pad_target = "weapon"
	_weapon_depth = cl.z
	_weapon_start_cam = _cursor_cam_local(mouse_pos, _weapon_depth)
	_weapon_start_off = _vec3(player.get_viewmodel_tuning_value("weapon_offset", null))
	_feedback = "Arme attrapée (mains attachées) — glisser = déplacer" + (" · vertical = avant/arrière (Maj = haut/bas)" if player.tuning_preview_ads else " · Maj+vertical = avant/arrière") + " · clic droit = rotation arme"
	_feedback_timer = 2.8


func _update_weapon_drag(mouse_pos: Vector2, shift_held := false) -> void:
	if not _weapon_dragging:
		return
	var ads := bool(player.tuning_preview_ads)
	var c := _cursor_cam_local(mouse_pos, _weapon_depth)
	var d := c - _weapon_start_cam
	var off := _weapon_start_off
	off.x = clampf(off.x + d.x, -1.5, 1.5)
	# En ADS : glisser verticalement = avancer / reculer l'arme (profondeur z),
	# Maj + vertical = haut/bas (y). En hip : vertical = haut/bas, Maj + vertical
	# = avancer / reculer l'arme.
	if ads:
		if shift_held:
			off.y = clampf(off.y + d.y, -1.5, 1.5)
		else:
			off.z = clampf(off.z - d.y, -0.8, 0.8)
	else:
		if shift_held:
			off.z = clampf(off.z - d.y, -1.5, 1.5)
		else:
			off.y = clampf(off.y + d.y, -1.5, 1.5)
	off.z = clampf(off.z, -1.5, 1.5)
	if player != null:
		player.set_viewmodel_tuning_value("weapon_offset", [off.x, off.y, off.z])


func _begin_rot_drag(mb: InputEventMouseButton) -> void:
	if player.tuning_preview_ads and mb.alt_pressed:
		_rot_mode = "sight"
		_feedback = "Décalage mire ADS (sight_offset) — glisser"
		_feedback_timer = 2.2
		return
	var target := _pick_target(mb.position)
	if target == "left" or target == "right":
		_selected_side = target
		_pad_target = target
		_rot_mode = "hand_" + target
		_feedback = "Rotation main %s uniquement (paume haut/bas) — Ctrl = lacet (le bras ne bouge pas)" % _side_label(target)
	elif target.begins_with("arm_"):
		_rot_mode = ""
		_feedback = "Bras : clic gauche + glisser pour le déplacer (gauche/droite, haut/bas) — la main reste sur l'arme"
	elif target == "weapon":
		_pad_target = "weapon"
		_rot_mode = "weapon"
		_feedback = "Rotation de l'arme gauche/droite + haut/bas (mains attachées) — Ctrl = roulis"
	else:
		_rot_mode = ""
		_feedback = "Clic droit sur une main (rotation main seule) ou sur ARME (rotation arme)"
	_feedback_timer = 2.2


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
	if _rot_mode.begins_with("hand_"):
		var side := _rot_mode.substr(5)
		var hprefix := _hand_prefix(side)
		if mm.ctrl_pressed:
			_add_num(hprefix + "yaw_deg", mm.relative.x * fine)
		else:
			# Glisser horizontal = paume vers le haut/bas (autour de l'avant-bras),
			# glisser vertical = tangage du poignet.
			_add_num(hprefix + "roll_deg", mm.relative.x * fine)
			_add_num(hprefix + "pitch_deg", mm.relative.y * fine)
		return
	if mm.ctrl_pressed:
		_add_num("weapon_roll_deg", mm.relative.x * fine)
	else:
		_add_num("weapon_yaw_deg", mm.relative.x * fine)
		_add_num("weapon_pitch_deg", mm.relative.y * fine)


func _toggle_ads() -> void:
	if player == null:
		return
	player.tuning_preview_ads = not player.tuning_preview_ads
	_drag_side = ""
	_weapon_dragging = false
	_arm_dragging_side = ""
	_rot_mode = ""
	_feedback = "Aperçu ADS (H = hip)" if player.tuning_preview_ads else "Aperçu hip (H = ADS)"
	_feedback_timer = 1.6


func _adjust_hand_open(side: String, delta: float) -> void:
	if player == null or side == "":
		return
	_selected_side = side
	_pad_target = side
	_add_num(_hand_open_key(side), delta)
	_feedback = "Main %s : ouverture %.0f° (+ = ouvrir)" % [
		_side_label(side), _num(_hand_open_key(side), 0.0)]
	_feedback_timer = 1.8


func _do_reload() -> void:
	var ok: bool = bool(player.call("reload_viewmodel_tuning"))
	_feedback = "JSON rechargé" if ok else "JSON introuvable/invalide — valeurs par défaut"
	_feedback_timer = 2.5


func _do_save() -> void:
	var ok: bool = bool(player.call("save_viewmodel_tuning"))
	_feedback = "Sauvegardé dans data/viewmodel_tuning.json" if ok else "Échec sauvegarde"
	_feedback_timer = 2.5


func _cycle_pad_target(dir: int) -> void:
	var order: Array = ["left", "right", "arm_left", "arm_right", "weapon"]
	var i := order.find(_pad_target)
	if i < 0:
		i = 0
	i = (i + dir + order.size()) % order.size()
	_pad_target = str(order[i])
	if _pad_target == "left" or _pad_target == "right":
		_selected_side = _pad_target
	if _pad_target == "weapon":
		_feedback = "Cible manette : arme"
	elif _pad_target.begins_with("arm_"):
		_feedback = "Cible manette : bras %s" % _side_label(_pad_target.substr(4))
	else:
		_feedback = "Cible manette : main %s" % _side_label(_pad_target)
	_feedback_timer = 1.8


func _pad_dead(v: float) -> float:
	return 0.0 if absf(v) < 0.22 else v


func _poll_gamepad(dt: float) -> void:
	var pads := Input.get_connected_joypads()
	if pads.is_empty():
		return
	var dev: int = pads[0]
	var lx := _pad_dead(Input.get_joy_axis(dev, JOY_AXIS_LEFT_X))
	var ly := _pad_dead(Input.get_joy_axis(dev, JOY_AXIS_LEFT_Y))
	var rx := _pad_dead(Input.get_joy_axis(dev, JOY_AXIS_RIGHT_X))
	var ry := _pad_dead(Input.get_joy_axis(dev, JOY_AXIS_RIGHT_Y))
	var lt := maxf(0.0, Input.get_joy_axis(dev, JOY_AXIS_TRIGGER_LEFT) - 0.15)
	var rt := maxf(0.0, Input.get_joy_axis(dev, JOY_AXIS_TRIGGER_RIGHT) - 0.15)
	var dpad_y := 0.0
	if Input.is_joy_button_pressed(dev, JOY_BUTTON_DPAD_UP):
		dpad_y += 1.0
	if Input.is_joy_button_pressed(dev, JOY_BUTTON_DPAD_DOWN):
		dpad_y -= 1.0
	var dpad_x := 0.0
	if Input.is_joy_button_pressed(dev, JOY_BUTTON_DPAD_LEFT):
		dpad_x -= 1.0
	if Input.is_joy_button_pressed(dev, JOY_BUTTON_DPAD_RIGHT):
		dpad_x += 1.0
	if lx == 0.0 and ly == 0.0 and rx == 0.0 and ry == 0.0 and lt <= 0.0 and rt <= 0.0 and dpad_x == 0.0 and dpad_y == 0.0:
		return
	if _pad_target == "weapon":
		var wo := _vec3(player.get_viewmodel_tuning_value("weapon_offset", null))
		wo.x = clampf(wo.x + lx * 0.35 * dt, -1.5, 1.5)
		wo.y = clampf(wo.y - ly * 0.35 * dt, -1.5, 1.5)
		wo.z = clampf(wo.z - dpad_y * 0.18 * dt, -1.5, 1.5)
		player.set_viewmodel_tuning_value("weapon_offset", [wo.x, wo.y, wo.z])
		_add_num("weapon_yaw_deg", rx * 75.0 * dt)
		_add_num("weapon_pitch_deg", ry * 75.0 * dt)
		_add_num("weapon_roll_deg", dpad_x * 60.0 * dt)
	elif _pad_target.begins_with("arm_"):
		var aside := _pad_target.substr(4)
		var aoff := _current_arm_offset(aside)
		aoff.x = clampf(aoff.x + lx * 0.35 * dt, -0.6, 0.6)
		aoff.y = clampf(aoff.y - ly * 0.35 * dt, -0.6, 0.6)
		aoff.z = clampf(aoff.z - dpad_y * 0.18 * dt, -0.6, 0.6)
		_set_arm_offset(aside, aoff)
	else:
		var side := _pad_target
		var off := _current_offset(side)
		off.x = clampf(off.x + lx * 0.35 * dt, -0.6, 0.6)
		off.y = clampf(off.y - ly * 0.35 * dt, -0.6, 0.6)
		off.z = clampf(off.z - dpad_y * 0.18 * dt, -0.6, 0.6)
		_set_offset(side, off)
		var prefix := _hand_prefix(side)
		_add_num(prefix + "roll_deg", rx * 75.0 * dt)
		_add_num(prefix + "pitch_deg", ry * 75.0 * dt)
		_add_num(prefix + "yaw_deg", dpad_x * 60.0 * dt)
		if rt > 0.0 or lt > 0.0:
			_selected_side = side
			_add_num(_hand_open_key(side), (rt - lt) * 70.0 * dt)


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
		elif kc == KEY_F1:
			_panel.visible = not _panel.visible
		elif kc == KEY_F5:
			_do_reload()
		elif kc == KEY_F7:
			_do_save()
		elif kc == KEY_H:
			_toggle_ads()
		elif kc == KEY_Q:
			var side_q := _target_hand()
			_add_num(_hand_prefix(side_q) + "roll_deg", -fine)
		elif kc == KEY_E:
			var side_e := _target_hand()
			_add_num(_hand_prefix(side_e) + "roll_deg", fine)
		elif kc == KEY_1:
			_adjust_hand_open("left", 4.0 * fine)
		elif kc == KEY_2:
			_adjust_hand_open("left", -4.0 * fine)
		elif kc == KEY_3:
			_adjust_hand_open("right", 4.0 * fine)
		elif kc == KEY_4:
			_adjust_hand_open("right", -4.0 * fine)
		elif kc == KEY_O:
			_adjust_hand_open(_target_hand(), 4.0 * fine)
		elif kc == KEY_P:
			_adjust_hand_open(_target_hand(), -4.0 * fine)
		elif kc == KEY_BRACKETLEFT:
			_add_num("weapon_scale", -0.02 * fine)
		elif kc == KEY_BRACKETRIGHT:
			_add_num("weapon_scale", 0.02 * fine)
		return true
	if event is InputEventJoypadButton:
		var jb := event as InputEventJoypadButton
		if jb.pressed:
			match jb.button_index:
				JOY_BUTTON_LEFT_SHOULDER:
					_cycle_pad_target(-1)
				JOY_BUTTON_RIGHT_SHOULDER:
					_cycle_pad_target(1)
				JOY_BUTTON_Y:
					_toggle_ads()
				JOY_BUTTON_X:
					_do_save()
				JOY_BUTTON_BACK:
					_do_reload()
				JOY_BUTTON_START:
					close()
		return true
	if event is InputEventJoypadMotion:
		return true
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			_last_mouse = mb.position
			if mb.pressed:
				var target := _pick_target(mb.position)
				if target == "weapon":
					_begin_weapon_drag(mb.position)
				elif target.begins_with("arm_"):
					_begin_arm_drag(target.substr(4), mb.position)
				elif target != "":
					_begin_drag(target, mb.position)
			else:
				_drag_side = ""
				_weapon_dragging = false
				_arm_dragging_side = ""
		elif mb.button_index == MOUSE_BUTTON_RIGHT:
			_last_mouse = mb.position
			if mb.pressed:
				_begin_rot_drag(mb)
			else:
				_rot_mode = ""
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP or mb.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			_last_mouse = mb.position
			var dir := -1.0 if mb.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0
			var fine_w := 0.25 if mb.shift_pressed else 1.0
			var step := DEPTH_STEP * fine_w
			if player.tuning_preview_ads and mb.alt_pressed:
				if mb.ctrl_pressed:
					var fov := float(player.call("get_effective_ads_fov"))
					player.set_viewmodel_tuning_value("ads_fov", clampf(fov + dir * 0.5, 15.0, 90.0))
				else:
					var az := float(player.call("get_effective_ads_sight_z"))
					player.set_viewmodel_tuning_value("ads_sight_z", az + dir * 0.004)
			elif mb.ctrl_pressed:
				var side_open := _drag_side
				if side_open == "":
					side_open = _near_hand(mb.position)
				if side_open != "":
					_adjust_hand_open(side_open, -dir * 4.0 * fine_w)
				else:
					_feedback = "Survolez une main pour ouvrir/fermer les doigts (Ctrl+molette, ou 1/2 main gauche, 3/4 main droite)"
					_feedback_timer = 2.0
			elif _weapon_dragging:
				# Molette pendant le glisser de l'arme = avant/arrière (z) sans
				# changer le plan de glissement x/y.
				_weapon_start_off.z = clampf(_weapon_start_off.z + dir * step, -1.5, 1.5)
				_update_weapon_drag(mb.position, mb.shift_pressed)
			elif _drag_side != "":
				_drag_depth += dir * step
				_update_drag_to_cursor(mb.position)
			elif _arm_dragging_side != "":
				_set_arm_offset(_arm_dragging_side,
					_current_arm_offset(_arm_dragging_side) + Vector3(0.0, 0.0, dir * step))
				_arm_drag_start_off = _current_arm_offset(_arm_dragging_side)
			else:
				var target := _pick_target(mb.position)
				if target == "left" or target == "right":
					_selected_side = target
					_pad_target = target
					_set_offset(target, _current_offset(target) + Vector3(0.0, 0.0, dir * step))
				elif target.begins_with("arm_"):
					var aside := target.substr(4)
					_set_arm_offset(aside, _current_arm_offset(aside) + Vector3(0.0, 0.0, dir * step))
				elif target == "weapon":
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
			_update_weapon_drag(mm.position, mm.shift_pressed)
		elif _arm_dragging_side != "":
			_update_arm_drag(mm.position)
		elif _rot_mode != "":
			_apply_rotation_motion(mm)
		return true
	return true
