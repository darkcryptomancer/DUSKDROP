extends SceneTree
## Test headless des réglages utilisateur (contrôles) :
##   godot --headless --path godot -s res://tests/test_settings.gd
## Vérifie UserSettings (défauts, bornes, sauvegarde/relecture, fichier
## corrompu), SettingsPanel (curseurs, modification → sauvegarde immédiate,
## réinitialisation, signal closed) et leur prise en compte par Player
## (sensibilité souris, sensibilité manette, zones mortes des sticks).

const TEST_PATH := "user://test_settings.cfg"

var _fails: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _check(cond: bool, msg: String) -> void:
	if not cond:
		_fails.append(msg)


func _approx(a: float, b: float, eps: float = 1e-5) -> bool:
	return absf(a - b) <= eps


func _remove_test_file() -> void:
	if FileAccess.file_exists(TEST_PATH):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(TEST_PATH))


func _silence_audio(n: Node) -> void:
	if n is AudioStreamPlayer:
		(n as AudioStreamPlayer).stop()
		(n as AudioStreamPlayer).stream = null
	elif n is AudioStreamPlayer3D:
		(n as AudioStreamPlayer3D).stop()
		(n as AudioStreamPlayer3D).stream = null
	for ch in n.get_children():
		_silence_audio(ch)


func _run() -> void:
	GameSettings.register_inputs()
	_remove_test_file()
	UserSettings.load_settings(TEST_PATH)
	_check(UserSettings.settings_path == TEST_PATH, "settings_path non mémorisé")

	# 1) Défauts (fichier absent) et définitions exposées à l'UI
	_check(_approx(UserSettings.mouse_sensitivity, UserSettings.MOUSE_SENS_DEFAULT), "défaut sensibilité souris")
	_check(_approx(UserSettings.pad_look_sensitivity, UserSettings.PAD_LOOK_SENS_DEFAULT), "défaut sensibilité manette")
	_check(_approx(UserSettings.pad_look_deadzone, UserSettings.PAD_LOOK_DEADZONE_DEFAULT), "défaut zone morte stick droit")
	_check(_approx(UserSettings.pad_move_deadzone, UserSettings.PAD_MOVE_DEADZONE_DEFAULT), "défaut zone morte stick gauche")
	var defs_ok := UserSettings.CONTROLS.size() == 4
	var seen := {}
	for def_v in UserSettings.CONTROLS:
		var def: Dictionary = def_v
		var k := str(def["key"])
		if seen.has(k) or UserSettings.control_def(k).is_empty():
			defs_ok = false
		seen[k] = true
		if not (float(def["min"]) < float(def["default"]) and float(def["default"]) < float(def["max"])):
			defs_ok = false
		if float(def["step"]) <= 0.0:
			defs_ok = false
	_check(defs_ok, "définitions des contrôles incohérentes (clés, bornes, pas)")
	_check(UserSettings.control_def("inconnu").is_empty(), "control_def(inconnu) devrait être vide")
	_check(_approx(UserSettings.get_control("inconnu"), 0.0), "get_control(inconnu) devrait valoir 0")
	_check(_approx(UserSettings.set_control("inconnu", 1.0), 0.0), "set_control(inconnu) devrait valoir 0")

	# 2) Bornes (clamp) et valeurs invalides
	_check(_approx(UserSettings.set_control("mouse_sensitivity", 99.0), UserSettings.MOUSE_SENS_MAX), "borne max souris")
	_check(_approx(UserSettings.mouse_sensitivity, UserSettings.MOUSE_SENS_MAX), "champ souris non borné au max")
	_check(_approx(UserSettings.set_control("mouse_sensitivity", -5.0), UserSettings.MOUSE_SENS_MIN), "borne min souris")
	_check(_approx(UserSettings.set_control("mouse_sensitivity", NAN), UserSettings.MOUSE_SENS_DEFAULT), "NaN souris → défaut")
	_check(_approx(UserSettings.set_control("pad_look_sensitivity", 99.0), UserSettings.PAD_LOOK_SENS_MAX), "borne max sensibilité manette")
	_check(_approx(UserSettings.set_control("pad_look_sensitivity", 0.0), UserSettings.PAD_LOOK_SENS_MIN), "borne min sensibilité manette")
	_check(_approx(UserSettings.set_control("pad_look_deadzone", 0.0), UserSettings.PAD_LOOK_DEADZONE_MIN), "borne min zone morte droite")
	_check(_approx(UserSettings.set_control("pad_look_deadzone", 5.0), UserSettings.PAD_LOOK_DEADZONE_MAX), "borne max zone morte droite")
	_check(_approx(UserSettings.set_control("pad_move_deadzone", -1.0), UserSettings.PAD_MOVE_DEADZONE_MIN), "borne min zone morte gauche")
	_check(_approx(UserSettings.set_control("pad_move_deadzone", 5.0), UserSettings.PAD_MOVE_DEADZONE_MAX), "borne max zone morte gauche")

	# 3) Sauvegarde / relecture / réinitialisation / formatage
	UserSettings.set_control("mouse_sensitivity", 1.75)
	UserSettings.set_control("pad_look_sensitivity", 1.4)
	UserSettings.set_control("pad_look_deadzone", 0.08)
	UserSettings.set_control("pad_move_deadzone", 0.22)
	var err := UserSettings.save_settings()
	_check(err == OK and FileAccess.file_exists(TEST_PATH), "save_settings a échoué (%d)" % err)
	UserSettings.reset_controls()
	_check(_approx(UserSettings.mouse_sensitivity, 1.0) and _approx(UserSettings.pad_look_deadzone, 0.12),
		"reset_controls ne restaure pas les défauts")
	UserSettings.load_settings()
	_check(_approx(UserSettings.mouse_sensitivity, 1.75) and _approx(UserSettings.pad_look_sensitivity, 1.4)
		and _approx(UserSettings.pad_look_deadzone, 0.08) and _approx(UserSettings.pad_move_deadzone, 0.22),
		"relecture settings.cfg incorrecte")
	_check(UserSettings.format_control("mouse_sensitivity", 1.75) == "×1.75", "format multiplicateur")
	_check(UserSettings.format_control("pad_look_deadzone", 0.08) == "0.08", "format zone morte")

	# 4) Valeurs hors bornes ou de mauvais type dans le fichier
	var cfg := ConfigFile.new()
	cfg.set_value("controls", "mouse_sensitivity", 99.0)
	cfg.set_value("controls", "pad_look_sensitivity", -2.0)
	cfg.set_value("controls", "pad_look_deadzone", 0.0)
	cfg.set_value("controls", "pad_move_deadzone", "pas un nombre")
	cfg.save(TEST_PATH)
	UserSettings.load_settings()
	_check(_approx(UserSettings.mouse_sensitivity, 4.0) and _approx(UserSettings.pad_look_sensitivity, 0.3)
		and _approx(UserSettings.pad_look_deadzone, 0.02) and _approx(UserSettings.pad_move_deadzone, 0.14),
		"lecture de valeurs hors bornes/mal typées incorrecte")

	# 5) Fichier corrompu → défauts sans plantage
	var f := FileAccess.open(TEST_PATH, FileAccess.WRITE)
	f.store_string("ceci n'est pas un fichier de configuration [[[")
	f.close()
	UserSettings.load_settings()
	_check(_approx(UserSettings.mouse_sensitivity, 1.0) and _approx(UserSettings.pad_look_sensitivity, 1.0)
		and _approx(UserSettings.pad_look_deadzone, 0.12) and _approx(UserSettings.pad_move_deadzone, 0.14),
		"fichier corrompu : les défauts ne sont pas restaurés")

	# 6) Panneau Paramètres : curseurs, focus, modification → sauvegarde, reset, closed
	UserSettings.load_settings(TEST_PATH)
	UserSettings.reset_controls()
	UserSettings.save_settings()
	var panel := SettingsPanel.new()
	panel.name = "TestSettingsPanel"
	root.add_child(panel)
	for i in range(2):
		await process_frame
	_check(panel._sliders.size() == 4 and panel._value_labels.size() == 4,
		"SettingsPanel : curseurs manquants (%d)" % panel._sliders.size())
	panel.open()
	for i in range(2):
		await process_frame
	_check(panel.visible and root.gui_get_focus_owner() == panel._sliders.get("mouse_sensitivity"),
		"SettingsPanel : focus initial absent du premier curseur")
	var s_mouse := panel._sliders["mouse_sensitivity"] as HSlider
	s_mouse.value = 2.25
	await process_frame
	_check(_approx(UserSettings.mouse_sensitivity, 2.25), "SettingsPanel : curseur souris non appliqué")
	_check((panel._value_labels["mouse_sensitivity"] as Label).text == "×2.25", "SettingsPanel : libellé valeur souris")
	var cfg2 := ConfigFile.new()
	var load_err := cfg2.load(TEST_PATH)
	_check(load_err == OK and _approx(float(cfg2.get_value("controls", "mouse_sensitivity", 0.0)), 2.25),
		"SettingsPanel : modification non enregistrée dans settings.cfg")
	var s_move := panel._sliders["pad_move_deadzone"] as HSlider
	s_move.value = 0.05
	await process_frame
	_check(_approx(UserSettings.pad_move_deadzone, 0.05), "SettingsPanel : curseur zone morte non appliqué")
	UserSettings.set_control("pad_look_deadzone", 0.30)
	panel.refresh()
	_check(_approx((panel._sliders["pad_look_deadzone"] as HSlider).value, 0.30)
		and (panel._value_labels["pad_look_deadzone"] as Label).text == "0.30",
		"SettingsPanel : refresh ne recharge pas les curseurs")
	panel._reset_button.pressed.emit()
	await process_frame
	var cfg3 := ConfigFile.new()
	cfg3.load(TEST_PATH)
	var reset_ok := _approx(UserSettings.mouse_sensitivity, 1.0) and _approx(UserSettings.pad_move_deadzone, 0.14) \
		and _approx(s_mouse.value, 1.0) and _approx(s_move.value, 0.14) \
		and _approx(float(cfg3.get_value("controls", "pad_look_deadzone", -1.0)), 0.12)
	_check(reset_ok, "SettingsPanel : réinitialisation incomplète (mémoire/curseurs/fichier)")
	var closed_count := [0]
	panel.closed.connect(func() -> void: closed_count[0] += 1)
	panel._back_button.pressed.emit()
	await process_frame
	_check(closed_count[0] == 1, "SettingsPanel : signal closed non émis par RETOUR")
	root.remove_child(panel)
	panel.free()
	await process_frame

	# 7) Player : les réglages sont bien lus (souris, manette, zones mortes)
	UserSettings.set_control("mouse_sensitivity", 2.0)
	UserSettings.set_control("pad_look_sensitivity", 1.5)
	UserSettings.set_control("pad_look_deadzone", 0.20)
	UserSettings.set_control("pad_move_deadzone", 0.25)
	var player := Player.new()
	player.name = "TestSettingsPlayer"
	root.add_child(player)
	player.setup_arena(Vector3.ZERO, 0.0, [])
	for i in range(2):
		await process_frame
	var expect_mouse := Player.MOUSE_SENS_BASE * 2.0
	_check(_approx(player.mouse_look_scale(1.0), expect_mouse, 1e-7), "Player : sensibilité souris non appliquée")
	_check(_approx(player.mouse_look_scale(0.5), expect_mouse * 0.5, 1e-7), "Player : facteur ADS souris")
	var expect_pad := GameSettings.GP_LOOK_SENS * 1.5
	_check(_approx(player.pad_look_speed(1.0), expect_pad, 1e-6), "Player : sensibilité manette non appliquée")
	_check(_approx(player.pad_look_speed(0.5), expect_pad * 0.5, 1e-6), "Player : facteur zoom manette")
	_check(_approx(player.pad_look_speed(1.0), 2.2 * 1.5, 1e-5), "Player : constante GP_LOOK_SENS modifiée")
	# La zone morte réglée coupe bien le stick (même formule que le déplacement/la visée)
	var dz := UserSettings.pad_move_deadzone
	_check(player._radial_deadzone(dz * 0.5, 0.0, dz, GameSettings.GP_MOVE_EXPONENT).length_squared() < 1e-9,
		"Player : zone morte stick gauche non respectée")
	_check(_approx(player._radial_deadzone(1.0, 0.0, dz, GameSettings.GP_MOVE_EXPONENT).x, 1.0, 1e-5),
		"Player : sortie de zone morte à pleine poussée incorrecte")
	_silence_audio(player)
	player.queue_free()
	for i in range(2):
		await process_frame

	# Nettoyage
	_remove_test_file()
	UserSettings.settings_path = UserSettings.DEFAULT_PATH
	UserSettings.reset_controls()
	await process_frame
	await create_timer(0.2).timeout
	_finish()


func _finish() -> void:
	if _fails.is_empty():
		print("[TEST SETTINGS] OK — UserSettings (bornes, cfg), SettingsPanel (curseurs, reset) et Player (souris/manette) validés")
		quit(0)
	else:
		for f in _fails:
			printerr("[TEST SETTINGS] ÉCHEC : ", f)
		quit(1)
