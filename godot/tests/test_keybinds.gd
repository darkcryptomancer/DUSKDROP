extends SceneTree
## Test headless de la reconfiguration clavier / souris / manette (item 7) :
##   godot --headless --path godot -s res://tests/test_keybinds.gd
## Vérifie KeybindSettings (défauts, capture InputEventKey/MouseButton/
## JoypadButton/JoypadMotion, conflits, emplacements non supportés, réécriture
## InputMap via erase_events/add_event, persistance [keybinds] de settings.cfg,
## réapplication au boot après register_inputs, réinitialisation, ui_* fixes) et
## le parcours de capture dans SettingsPanel (onglet TOUCHES).

const TEST_PATH := "user://test_keybinds.cfg"
const REQUIRED_ACTIONS := [
	"move_forward", "move_back", "move_left", "move_right", "sprint",
	"tactical_sprint", "tactical_walk", "crouch", "crouch_pad", "jump",
	"shoot", "aim", "reload", "interact", "throw_grenade", "throw_tactical", "weapon_1", "weapon_2",
	"weapon_next", "weapon_prev", "scoreboard", "tactical_map", "pause",
]

var _fails: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _check(cond: bool, msg: String) -> void:
	if not cond:
		_fails.append(msg)


func _tr(key: String) -> String:
	return str(TranslationServer.translate(key))


func _remove_test_file() -> void:
	if FileAccess.file_exists(TEST_PATH):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(TEST_PATH))


func _key(code: int) -> InputEventKey:
	var ev := InputEventKey.new()
	ev.physical_keycode = code
	ev.pressed = true
	return ev


func _mouse(button: int) -> InputEventMouseButton:
	var ev := InputEventMouseButton.new()
	ev.button_index = button
	ev.pressed = true
	return ev


func _pad_btn(button: int) -> InputEventJoypadButton:
	var ev := InputEventJoypadButton.new()
	ev.device = -1
	ev.button_index = button
	ev.pressed = true
	return ev


func _pad_axis(axis: int, value: float) -> InputEventJoypadMotion:
	var ev := InputEventJoypadMotion.new()
	ev.device = -1
	ev.axis = axis
	ev.axis_value = value
	return ev


func _has_key(action: String, code: int) -> bool:
	for ev in InputMap.action_get_events(action):
		if ev is InputEventKey and int((ev as InputEventKey).physical_keycode) == code:
			return true
	return false


func _has_mouse(action: String, button: int) -> bool:
	for ev in InputMap.action_get_events(action):
		if ev is InputEventMouseButton and int((ev as InputEventMouseButton).button_index) == button:
			return true
	return false


func _has_pad_button(action: String, button: int) -> bool:
	for ev in InputMap.action_get_events(action):
		if ev is InputEventJoypadButton:
			var jb := ev as InputEventJoypadButton
			if int(jb.button_index) == button and jb.device == -1:
				return true
	return false


func _has_pad_axis(action: String, axis: int, positive: bool) -> bool:
	for ev in InputMap.action_get_events(action):
		if ev is InputEventJoypadMotion:
			var jm := ev as InputEventJoypadMotion
			if jm.axis == axis and jm.device == -1 and ((jm.axis_value >= 0.0) == positive):
				return true
	return false


func _events_signature(actions: Array) -> String:
	var parts: Array[String] = []
	for a in actions:
		var action := str(a)
		var sig := ""
		for ev in InputMap.action_get_events(action):
			if ev is InputEventKey:
				sig += "k%d;" % int((ev as InputEventKey).physical_keycode)
			elif ev is InputEventMouseButton:
				sig += "m%d;" % int((ev as InputEventMouseButton).button_index)
			elif ev is InputEventJoypadButton:
				sig += "jb%d:%d;" % [int((ev as InputEventJoypadButton).button_index), (ev as InputEventJoypadButton).device]
			elif ev is InputEventJoypadMotion:
				var jm := ev as InputEventJoypadMotion
				sig += "ja%d:%d:%d;" % [jm.axis, 1 if jm.axis_value >= 0.0 else -1, jm.device]
		parts.append(action + "=" + sig)
	return "|".join(parts)


func _tap_key(code: int, pressed: bool = true) -> void:
	var ev := _key(code)
	ev.pressed = pressed
	Input.parse_input_event(ev)
	for i in range(2):
		await process_frame


func _run() -> void:
	# 0) Environnement propre : anglais, InputMap par défaut, cfg isolé
	TranslationServer.set_locale("en")
	GameSettings.register_inputs()
	_remove_test_file()
	UserSettings.load_settings(TEST_PATH)
	UserSettings.reset_all()
	KeybindSettings.reset_defaults()
	await process_frame

	# 1) Définitions des actions remappables
	var actions_ok := KeybindSettings.ACTIONS.size() == REQUIRED_ACTIONS.size()
	var seen_actions := {}
	var seen_labels := {}
	for req in REQUIRED_ACTIONS:
		if KeybindSettings.action_def(req).is_empty():
			actions_ok = false
	for def_v in KeybindSettings.ACTIONS:
		var def: Dictionary = def_v
		var act := str(def.get("action", ""))
		var lbl := str(def.get("label", ""))
		if act == "" or lbl == "" or seen_actions.has(act) or seen_labels.has(lbl):
			actions_ok = false
		if not bool(def.get("kb", false)) and not bool(def.get("pad", false)):
			actions_ok = false
		seen_actions[act] = true
		seen_labels[lbl] = true
	_check(actions_ok, "définitions d'actions remappables incohérentes (23 actions attendues, clés uniques)")
	_check(KeybindSettings.action_def("inconnu").is_empty(), "action_def(inconnu) devrait être vide")
	_check(KeybindSettings.binding_text("jump").contains(OS.get_keycode_string(KEY_SPACE))
		and KeybindSettings.binding_text("jump").contains("A"),
		"binding_text(jump) incorrect : '%s'" % KeybindSettings.binding_text("jump"))
	_check(KeybindSettings.binding_text("shoot").contains(_tr("BIND_MOUSE_LEFT"))
		and KeybindSettings.binding_text("shoot").contains("RT"),
		"binding_text(shoot) incorrect : '%s'" % KeybindSettings.binding_text("shoot"))

	# 2) Liaisons par défaut dans l'InputMap + actions ui_* fixes
	_check(_has_key("jump", KEY_SPACE) and _has_pad_button("jump", JOY_BUTTON_A),
		"défauts jump (Space + A) absents")
	_check(_has_key("crouch", KEY_C) and _has_key("crouch", KEY_CTRL),
		"défauts crouch (C + Ctrl) absents")
	_check(_has_mouse("shoot", MOUSE_BUTTON_LEFT) and _has_pad_axis("shoot", JOY_AXIS_TRIGGER_RIGHT, true),
		"défauts shoot (clic gauche + RT) absents")
	_check(_has_key("tactical_map", KEY_M) and _has_pad_button("tactical_map", JOY_BUTTON_RIGHT_STICK),
		"défauts tactical_map (M + R3) absents")
	_check(_has_pad_button("throw_grenade", JOY_BUTTON_RIGHT_SHOULDER)
		and _has_key("throw_grenade", KEY_G),
		"défauts throw_grenade (G + RB) absents")
	_check(_has_pad_button("throw_tactical", JOY_BUTTON_DPAD_LEFT)
		and _has_key("throw_tactical", KEY_H),
		"défauts throw_tactical (H + Croix gauche) absents")
	_check(_has_pad_button("weapon_next", JOY_BUTTON_Y)
		and _has_pad_button("weapon_prev", JOY_BUTTON_LEFT_SHOULDER),
		"défauts weapon_next/prev (Y/LB) absents")
	_check(_has_pad_button("interact", JOY_BUTTON_X) and _has_pad_button("reload", JOY_BUTTON_DPAD_DOWN),
		"défauts interact/reload manette (X / Croix bas) absents")
	_check(_has_key("pause", KEY_ESCAPE) and _has_pad_button("pause", JOY_BUTTON_START),
		"défauts pause (Échap + Start) absents")
	var ui_actions := ["ui_accept", "ui_cancel", "ui_up", "ui_down", "ui_left", "ui_right"]
	var ui_sig_before := _events_signature(ui_actions)
	_check(_has_pad_button("ui_accept", JOY_BUTTON_A)
		and _has_pad_button("ui_cancel", JOY_BUTTON_B),
		"liaisons ui_accept/ui_cancel manette absentes")
	var any_custom := false
	for req in REQUIRED_ACTIONS:
		if KeybindSettings.has_custom(req):
			any_custom = true
	_check(not any_custom, "has_custom vrai sans surcharge")

	# 3) Capture clavier : réécriture via erase_events/add_event, slot pad conservé
	var res := KeybindSettings.try_bind("jump", "kb", _key(KEY_T))
	_check(bool(res.get("ok", false)) and KeybindSettings.has_custom("jump"),
		"try_bind clavier jump→T refusé : %s" % str(res))
	_check(_has_key("jump", KEY_T) and not _has_key("jump", KEY_SPACE),
		"InputMap jump : T attendu, Space retiré")
	_check(_has_pad_button("jump", JOY_BUTTON_A), "le slot manette de jump (A) a été perdu")
	_check(InputMap.event_is_action(_key(KEY_T), "jump"), "InputMap.event_is_action(T, jump) faux")
	_check(KeybindSettings.binding_text("jump").contains("T") and KeybindSettings.binding_text("jump").contains("A"),
		"binding_text(jump) après remap incorrect : '%s'" % KeybindSettings.binding_text("jump"))
	var again := KeybindSettings.try_bind("jump", "kb", _key(KEY_T))
	_check(bool(again.get("ok", false)), "reliaison de la même touche sur la même action refusée")
	_check(KeybindSettings.try_bind("jump", "pad", _pad_axis(JOY_AXIS_RIGHT_X, 1.0)).get("ok", false),
		"try_bind manette (axe) jump refusé")
	_check(_has_pad_axis("jump", JOY_AXIS_RIGHT_X, true) and not _has_pad_button("jump", JOY_BUTTON_A),
		"slot manette jump non remplacé par RS →")
	KeybindSettings.reset_defaults()

	# 4) Conflits et emplacements non supportés
	res = KeybindSettings.try_bind("reload", "kb", _key(KEY_SPACE))
	_check(not bool(res.get("ok", true)) and str(res.get("error", "")) == "conflict"
		and str(res.get("conflict", "")) == "jump",
		"conflit clavier Space (jump) non détecté : %s" % str(res))
	_check(not KeybindSettings.has_custom("reload") and _has_key("reload", KEY_R),
		"un conflit a modifié reload")
	res = KeybindSettings.try_bind("reload", "pad", _pad_btn(JOY_BUTTON_A))
	_check(str(res.get("error", "")) == "conflict" and str(res.get("conflict", "")) == "jump",
		"conflit bouton manette A (jump) non détecté : %s" % str(res))
	res = KeybindSettings.try_bind("reload", "pad", _pad_axis(JOY_AXIS_TRIGGER_RIGHT, 1.0))
	_check(str(res.get("error", "")) == "conflict" and str(res.get("conflict", "")) == "shoot",
		"conflit gâchette RT (shoot) non détecté : %s" % str(res))
	res = KeybindSettings.try_bind("interact", "kb", _mouse(MOUSE_BUTTON_LEFT))
	_check(str(res.get("error", "")) == "conflict" and str(res.get("conflict", "")) == "shoot",
		"conflit clic gauche (shoot) non détecté : %s" % str(res))
	res = KeybindSettings.try_bind("crouch", "kb", _key(KEY_R))
	_check(str(res.get("error", "")) == "conflict" and str(res.get("conflict", "")) == "reload",
		"conflit touche R (reload) non détecté : %s" % str(res))
	_check(_has_key("reload", KEY_R) and _has_pad_button("reload", JOY_BUTTON_DPAD_DOWN)
		and _has_key("crouch", KEY_C) and _has_mouse("shoot", MOUSE_BUTTON_LEFT),
		"les conflits ont altéré les actions existantes")
	_check(str(KeybindSettings.try_bind("inconnu", "kb", _key(KEY_K)).get("error", "")) == "unknown",
		"action inconnue acceptée")
	_check(str(KeybindSettings.try_bind("move_forward", "pad", _pad_btn(JOY_BUTTON_A)).get("error", "")) == "unsupported",
		"slot manette accepté pour move_forward (kb uniquement)")
	_check(str(KeybindSettings.try_bind("tactical_sprint", "kb", _key(KEY_K)).get("error", "")) == "unsupported",
		"slot clavier accepté pour tactical_sprint (manette uniquement)")
	_check(str(KeybindSettings.try_bind("jump", "pad", _key(KEY_K)).get("error", "")) == "invalid",
		"touche clavier acceptée dans un slot manette")
	_check(_has_key("move_forward", KEY_W) and _has_pad_button("tactical_sprint", JOY_BUTTON_LEFT_STICK),
		"liaisons inchangées après refus")

	# 5) Capture souris / bouton manette / axe manette
	res = KeybindSettings.try_bind("interact", "kb", _mouse(MOUSE_BUTTON_MIDDLE))
	_check(bool(res.get("ok", false)) and _has_mouse("interact", MOUSE_BUTTON_MIDDLE)
		and not _has_key("interact", KEY_F) and _has_pad_button("interact", JOY_BUTTON_X),
		"remap souris interact (clic molette, F retiré, X conservé) incorrect")
	_check(KeybindSettings.binding_text("interact").contains(_tr("BIND_MOUSE_MIDDLE")),
		"binding_text(interact) sans clic molette : '%s'" % KeybindSettings.binding_text("interact"))
	res = KeybindSettings.try_bind("reload", "pad", _pad_btn(JOY_BUTTON_GUIDE))
	_check(bool(res.get("ok", false)) and _has_pad_button("reload", JOY_BUTTON_GUIDE)
		and not _has_pad_button("reload", JOY_BUTTON_DPAD_DOWN) and _has_key("reload", KEY_R),
		"remap bouton manette reload (Croix gauche, X retiré, R conservé) incorrect")
	res = KeybindSettings.try_bind("aim", "pad", _pad_axis(JOY_AXIS_RIGHT_X, 0.7))
	_check(bool(res.get("ok", false)) and _has_pad_axis("aim", JOY_AXIS_RIGHT_X, true)
		and not _has_pad_axis("aim", JOY_AXIS_TRIGGER_LEFT, true)
		and _has_mouse("aim", MOUSE_BUTTON_RIGHT),
		"remap axe manette aim (RS →, LT retiré, clic droit conservé) incorrect")
	res = KeybindSettings.try_bind("interact", "pad", _pad_axis(JOY_AXIS_LEFT_Y, -0.8))
	_check(bool(res.get("ok", false)) and _has_pad_axis("interact", JOY_AXIS_LEFT_Y, false),
		"remap axe négatif manette interact (LS ↑) incorrect")
	_check(str(KeybindSettings.try_bind("reload", "pad", _pad_axis(JOY_AXIS_LEFT_Y, -1.0)).get("conflict", "")) == "interact",
		"conflit d'axe manette négatif non détecté")

	# 6) Persistance [keybinds] + réapplication au boot après register_inputs()
	KeybindSettings.reset_defaults()
	KeybindSettings.try_bind("jump", "kb", _key(KEY_T))
	KeybindSettings.try_bind("reload", "pad", _pad_btn(JOY_BUTTON_GUIDE))
	KeybindSettings.try_bind("interact", "kb", _mouse(MOUSE_BUTTON_MIDDLE))
	KeybindSettings.try_bind("aim", "pad", _pad_axis(JOY_AXIS_RIGHT_X, 1.0))
	KeybindSettings.try_bind("shoot", "pad", _pad_btn(JOY_BUTTON_MISC1))
	var save_err := UserSettings.save_settings()
	_check(save_err == OK, "save_settings (keybinds) a échoué (%d)" % save_err)
	var cfg := ConfigFile.new()
	_check(cfg.load(TEST_PATH) == OK and cfg.has_section("keybinds")
		and cfg.get_value("keybinds", "jump", null) is Array
		and not (cfg.get_value("keybinds", "jump", []) as Array).is_empty()
		and cfg.get_value("keybinds", "reload", null) is Array
		and not cfg.has_section_key("keybinds", "move_forward"),
		"section [keybinds] de settings.cfg incorrecte")
	# Simule un redémarrage : InputMap remis aux défauts, settings relus, apply_all()
	KeybindSettings.reset_defaults()
	for req in REQUIRED_ACTIONS:
		if InputMap.has_action(req):
			InputMap.action_erase_events(req)
	GameSettings.register_inputs()
	UserSettings.load_settings()
	KeybindSettings.apply_all()
	_check(KeybindSettings.has_custom("jump") and KeybindSettings.has_custom("reload")
		and KeybindSettings.has_custom("interact") and KeybindSettings.has_custom("aim")
		and KeybindSettings.has_custom("shoot"),
		"surcharges non rechargées depuis settings.cfg")
	_check(_has_key("jump", KEY_T) and not _has_key("jump", KEY_SPACE) and _has_pad_button("jump", JOY_BUTTON_A),
		"boot : jump T + A attendu")
	_check(_has_pad_button("reload", JOY_BUTTON_GUIDE) and not _has_pad_button("reload", JOY_BUTTON_DPAD_DOWN)
		and _has_key("reload", KEY_R), "boot : reload bouton pad + R attendu")
	_check(_has_mouse("interact", MOUSE_BUTTON_MIDDLE) and not _has_key("interact", KEY_F)
		and _has_pad_button("interact", JOY_BUTTON_X), "boot : interact clic molette + X attendu")
	_check(_has_pad_axis("aim", JOY_AXIS_RIGHT_X, true) and _has_mouse("aim", MOUSE_BUTTON_RIGHT),
		"boot : aim RS → + clic droit attendu")
	_check(_has_pad_button("shoot", JOY_BUTTON_MISC1) and _has_mouse("shoot", MOUSE_BUTTON_LEFT),
		"boot : shoot bouton pad + clic gauche attendu")
	_check(_has_key("move_forward", KEY_W) and _has_key("pause", KEY_ESCAPE)
		and _has_pad_button("pause", JOY_BUTTON_START),
		"boot : actions non surchargées non restaurées aux défauts")
	_check(_events_signature(ui_actions) == ui_sig_before, "boot : les actions ui_* ont été modifiées")
	# Données invalides dans [keybinds] → défauts sans plantage
	var bad_cfg := ConfigFile.new()
	bad_cfg.set_value("keybinds", "jump", "pas un tableau")
	bad_cfg.set_value("keybinds", "reload", [{"type": "key", "physical_keycode": 0}, "x"])
	bad_cfg.set_value("keybinds", "interact", [{"type": "mouse", "button": MOUSE_BUTTON_MIDDLE}])
	bad_cfg.save(TEST_PATH)
	UserSettings.load_settings()
	KeybindSettings.apply_all()
	_check(not KeybindSettings.has_custom("jump") and _has_key("jump", KEY_SPACE)
		and not KeybindSettings.has_custom("reload") and _has_key("reload", KEY_R)
		and KeybindSettings.has_custom("interact") and _has_mouse("interact", MOUSE_BUTTON_MIDDLE),
		"lecture de [keybinds] invalide incorrecte")

	# 7) Réinitialisation globale des touches
	KeybindSettings.reset_defaults()
	_check(_has_key("jump", KEY_SPACE) and _has_pad_button("jump", JOY_BUTTON_A)
		and _has_key("reload", KEY_R) and _has_pad_button("reload", JOY_BUTTON_DPAD_DOWN)
		and _has_key("interact", KEY_F) and _has_pad_button("interact", JOY_BUTTON_X)
		and _has_mouse("shoot", MOUSE_BUTTON_LEFT) and _has_pad_axis("shoot", JOY_AXIS_TRIGGER_RIGHT, true)
		and _has_key("crouch", KEY_CTRL),
		"reset_defaults : défauts InputMap non restaurés")
	var still_custom := false
	for req in REQUIRED_ACTIONS:
		if KeybindSettings.has_custom(req):
			still_custom = true
	_check(not still_custom, "reset_defaults : surcharges non effacées")

	# 8) SettingsPanel : onglet TOUCHES (capture, conflit, annulation, reset)
	UserSettings.load_settings(TEST_PATH)
	UserSettings.reset_all()
	KeybindSettings.reset_defaults()
	UserSettings.apply_language()
	UserSettings.save_settings()
	var panel := SettingsPanel.new()
	panel.name = "TestKeybindPanel"
	root.add_child(panel)
	for i in range(2):
		await process_frame
	panel.open()
	for i in range(2):
		await process_frame
	panel._select_section("keybinds")
	for i in range(2):
		await process_frame
	_check(panel._active_section == "keybinds" and panel._sliders.is_empty()
		and panel._bind_buttons.size() == KeybindSettings.ACTIONS.size(),
		"SettingsPanel : onglet TOUCHES incomplet (%d boutons)" % panel._bind_buttons.size())
	_check(root.gui_get_focus_owner() == panel._bind_buttons.get("move_forward"),
		"SettingsPanel : focus absent de la 1re action de l'onglet TOUCHES")
	_check((panel._row_labels["jump"] as Label).text == "Jump", "SettingsPanel : libellé jump non traduit")
	_check(panel._page_scroll != null and panel._page_scroll.is_ancestor_of(panel._box)
		and panel._box.is_ancestor_of(panel._rows_box)
		and panel.custom_minimum_size.y <= 640.0,
		"SettingsPanel : scroll de page globale attendu (hauteur <= 640)")
	_check(panel._subtitle.text == "BINDINGS — KEYBOARD & GAMEPAD", "SettingsPanel : sous-titre TOUCHES")
	# Capture clavier jump → T
	(panel._bind_buttons["jump"] as Button).pressed.emit()
	await process_frame
	_check(panel._capturing and panel._capture_action == "jump"
		and (panel._bind_buttons["jump"] as Button).text == _tr("SETTINGS_PRESS_KEY")
		and panel._status_label.text == _tr("SETTINGS_CAPTURE_HINT"),
		"SettingsPanel : entrée en capture clavier incorrecte")
	await _tap_key(KEY_T)
	await process_frame
	_check(not panel._capturing and _has_key("jump", KEY_T) and _has_pad_button("jump", JOY_BUTTON_A),
		"SettingsPanel : capture clavier T non appliquée à jump")
	_check(panel._status_label.text == (_tr("SETTINGS_BOUND_OK") % KeybindSettings.event_label({"type": "key", "physical_keycode": KEY_T})),
		"SettingsPanel : message de liaison incorrect : '%s'" % panel._status_label.text)
	var cfg_panel := ConfigFile.new()
	cfg_panel.load(TEST_PATH)
	_check(cfg_panel.has_section("keybinds") and cfg_panel.has_section_key("keybinds", "jump"),
		"SettingsPanel : capture non enregistrée dans settings.cfg")
	# Conflit clavier reload → T (déjà jump)
	(panel._bind_buttons["reload"] as Button).pressed.emit()
	await process_frame
	await _tap_key(KEY_T)
	await process_frame
	_check(not panel._capturing and _has_key("reload", KEY_R) and not KeybindSettings.has_custom("reload"),
		"SettingsPanel : conflit a modifié reload")
	_check(panel._status_label.text == (_tr("SETTINGS_CONFLICT") % _tr("BIND_JUMP")),
		"SettingsPanel : message de conflit incorrect : '%s'" % panel._status_label.text)
	# Annulation par Échap (capture) sans fermer le panneau
	(panel._bind_buttons["reload"] as Button).pressed.emit()
	await process_frame
	await _tap_key(KEY_ESCAPE)
	await process_frame
	_check(not panel._capturing and panel.visible and panel._status_label.text == ""
		and _has_key("reload", KEY_R),
		"SettingsPanel : Échap n'annule pas la capture (ou ferme le panneau)")
	# Emplacement non supporté : manette sur move_forward (clavier uniquement)
	(panel._bind_buttons["move_forward"] as Button).pressed.emit()
	await process_frame
	var joy_a := _pad_btn(JOY_BUTTON_A)
	Input.parse_input_event(joy_a)
	for i in range(2):
		await process_frame
	var joy_a_up := _pad_btn(JOY_BUTTON_A)
	joy_a_up.pressed = false
	Input.parse_input_event(joy_a_up)
	for i in range(2):
		await process_frame
	_check(not panel._capturing and _has_key("move_forward", KEY_W),
		"SettingsPanel : slot manette non supporté a modifié move_forward")
	_check(panel._status_label.text == (_tr("SETTINGS_SLOT_UNSUPPORTED") % _tr("SETTINGS_SLOT_PAD")),
		"SettingsPanel : message d'emplacement non supporté incorrect : '%s'" % panel._status_label.text)
	# Capture manette jump → Croix bas (T conservé)
	(panel._bind_buttons["jump"] as Button).pressed.emit()
	await process_frame
	var joy_down := _pad_btn(JOY_BUTTON_MISC1)
	Input.parse_input_event(joy_down)
	for i in range(2):
		await process_frame
	var joy_down_up := _pad_btn(JOY_BUTTON_MISC1)
	joy_down_up.pressed = false
	Input.parse_input_event(joy_down_up)
	for i in range(2):
		await process_frame
	_check(not panel._capturing and _has_pad_button("jump", JOY_BUTTON_MISC1)
		and not _has_pad_button("jump", JOY_BUTTON_A) and _has_key("jump", KEY_T)
		and KeybindSettings.binding_text("jump").contains(str(_tr("BIND_PAD_BUTTON")) % JOY_BUTTON_MISC1),
		"SettingsPanel : capture manette jump (bouton pad, T conservé) incorrecte")
	# RÉINITIALISER : touche + réglages + InputMap par défaut
	panel._reset_button.pressed.emit()
	await process_frame
	var cfg_after_reset := ConfigFile.new()
	cfg_after_reset.load(TEST_PATH)
	_check(_has_key("jump", KEY_SPACE) and _has_pad_button("jump", JOY_BUTTON_A)
		and not KeybindSettings.has_custom("jump") and panel._status_label.text == ""
		and not cfg_after_reset.has_section_key("keybinds", "jump")
		and (panel._bind_buttons["jump"] as Button).text.contains(OS.get_keycode_string(KEY_SPACE)),
		"SettingsPanel : RÉINITIALISER ne restaure pas les touches par défaut")
	root.remove_child(panel)
	panel.free()
	for i in range(2):
		await process_frame

	# Nettoyage
	_remove_test_file()
	UserSettings.settings_path = UserSettings.DEFAULT_PATH
	UserSettings.reset_all()
	KeybindSettings.reset_defaults()
	TranslationServer.set_locale("en")
	await process_frame
	await create_timer(0.2).timeout
	_finish()


func _finish() -> void:
	if _fails.is_empty():
		print("[TEST KEYBINDS] OK - KeybindSettings (23 actions, clavier/souris/manette, conflits, persistance cfg, boot, reset, ui_* fixes) et SettingsPanel (onglet TOUCHES, capture) validés")
		quit(0)
	else:
		for f in _fails:
			printerr("[TEST KEYBINDS] ÉCHEC : ", f)
		quit(1)
