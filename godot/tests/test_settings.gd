extends SceneTree
## Test headless des réglages utilisateur (contrôles, affichage, audio) :
##   godot --headless --path godot -s res://tests/test_settings.gd
## Vérifie UserSettings (défauts, bornes, sauvegarde/relecture des 3 sections,
## fichier corrompu), apply_display/apply_audio (viewport racine, bus AudioServer),
## SettingsPanel (onglets, curseurs, modification → sauvegarde immédiate,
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
	UserSettings.apply_language()
	_check(UserSettings.settings_path == TEST_PATH, "settings_path non mémorisé")
	_check(TranslationServer.get_locale() == "en", "langue par défaut : EN attendu au chargement")

	# 1) Défauts (fichier absent) et définitions exposées à l'UI
	_check(_approx(UserSettings.mouse_sensitivity, UserSettings.MOUSE_SENS_DEFAULT), "défaut sensibilité souris")
	_check(_approx(UserSettings.pad_look_sensitivity, UserSettings.PAD_LOOK_SENS_DEFAULT), "défaut sensibilité manette")
	_check(_approx(UserSettings.pad_look_deadzone, UserSettings.PAD_LOOK_DEADZONE_DEFAULT), "défaut zone morte stick droit")
	_check(_approx(UserSettings.pad_move_deadzone, UserSettings.PAD_MOVE_DEADZONE_DEFAULT), "défaut zone morte stick gauche")
	_check(UserSettings.DISPLAY.size() == 13, "13 réglages d'affichage attendus (%d)" % UserSettings.DISPLAY.size())
	_check(UserSettings.AUDIO.size() == 6, "6 réglages audio attendus (%d)" % UserSettings.AUDIO.size())
	_check(UserSettings.GENERAL.size() == 1, "1 réglage général (langue) attendu (%d)" % UserSettings.GENERAL.size())
	_check(UserSettings.section_defs("inconnue").is_empty(), "section_defs(inconnue) devrait être vide")
	var defs_ok := UserSettings.CONTROLS.size() == 4
	var seen := {}
	for section in UserSettings.SECTIONS:
		for def_v in UserSettings.section_defs(section):
			var def: Dictionary = def_v
			var k := str(def["key"])
			if seen.has(k) or UserSettings.setting_def(section, k).is_empty():
				defs_ok = false
			seen[k] = true
			if str(def.get("kind", "float")) == "choice":
				var choices: Array = def.get("choices", [])
				var values: Array = def.get("values", [])
				if choices.size() < 2 or choices.size() != values.size():
					defs_ok = false
				if float(def["default"]) < 0.0 or float(def["default"]) > float(choices.size() - 1):
					defs_ok = false
			else:
				if not (float(def["min"]) <= float(def["default"]) and float(def["default"]) <= float(def["max"]) \
						and float(def["min"]) < float(def["max"])):
					defs_ok = false
				if float(def["step"]) <= 0.0:
					defs_ok = false
	_check(defs_ok, "définitions des réglages incohérentes (clés, bornes, pas, choix)")
	_check(UserSettings.control_def("inconnu").is_empty(), "control_def(inconnu) devrait être vide")
	_check(UserSettings.setting_def("display", "inconnu").is_empty(), "setting_def(inconnu) devrait être vide")
	_check(_approx(UserSettings.get_control("inconnu"), 0.0), "get_control(inconnu) devrait valoir 0")
	_check(_approx(UserSettings.set_control("inconnu", 1.0), 0.0), "set_control(inconnu) devrait valoir 0")
	_check(_approx(UserSettings.get_setting("display", "inconnu"), 0.0), "get_setting(inconnu) devrait valoir 0")
	_check(_approx(UserSettings.set_setting("display", "inconnu", 1.0), 0.0), "set_setting(inconnu) devrait valoir 0")
	# Défauts affichage / audio (alignés sur project.godot et les bus à 0 dB)
	_check(UserSettings.window_mode == UserSettings.WINDOWED
		and UserSettings.resolution == UserSettings.RESOLUTION_DEFAULT
		and UserSettings.resolution_size() == Vector2i(1280, 720)
		and _approx(UserSettings.render_scale_3d, 1.0)
		and UserSettings.msaa_3d == UserSettings.MSAA_3D_DEFAULT
		and UserSettings.anisotropic_filtering == UserSettings.ANISOTROPIC_FILTERING_DEFAULT
		and UserSettings.shadow_size == UserSettings.SHADOW_SIZE_DEFAULT
		and UserSettings.shadow_quality == UserSettings.SHADOW_QUALITY_DEFAULT
		and _approx(UserSettings.shadow_distance, UserSettings.SHADOW_DISTANCE_DEFAULT)
		and UserSettings.texture_quality == UserSettings.TEXTURE_QUALITY_DEFAULT
		and UserSettings.hardware_acceleration == UserSettings.HARDWARE_ACCELERATION_DEFAULT
		and UserSettings.vsync == UserSettings.VSYNC_DEFAULT
		and UserSettings.colorblind_filter == UserSettings.COLORBLIND_DEFAULT
		and _approx(UserSettings.fov, UserSettings.FOV_DEFAULT)
		and _approx(UserSettings.fov, 72.0),
		"défauts d'affichage incorrects")
	_check(_approx(UserSettings.music_volume, 1.0) and _approx(UserSettings.sfx_volume, 1.0)
		and _approx(UserSettings.ui_volume, 1.0) and _approx(UserSettings.voice_volume, 1.0)
		and _approx(UserSettings.ambient_volume, 1.0) and UserSettings.mute == 0,
		"défauts audio incorrects")
	_check(UserSettings.language == UserSettings.LANGUAGE_EN
		and UserSettings.language_locale() == "en",
		"langue par défaut incorrecte (EN attendu)")
	_check(UserSettings.choice_value("display", "shadow_size") == 2048
		and UserSettings.choice_value("display", "window_mode") == 0
		and UserSettings.choice_value("display", "msaa_3d") == 1,
		"choice_value incorrect")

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
	_check(_approx(UserSettings.set_setting("display", "render_scale_3d", 0.1), 0.5), "borne min échelle 3D")
	_check(_approx(UserSettings.set_setting("display", "render_scale_3d", 9.0), 1.0), "borne max échelle 3D")
	_check(_approx(UserSettings.set_setting("display", "render_scale_3d", NAN), 1.0), "NaN échelle 3D → défaut")
	_check(_approx(UserSettings.set_setting("display", "shadow_distance", 1.0), 40.0), "borne min distance ombres")
	_check(_approx(UserSettings.set_setting("display", "shadow_distance", 999.0), 200.0), "borne max distance ombres")
	_check(_approx(UserSettings.set_setting("display", "window_mode", 99.0), 1.0), "borne max mode fenêtre")
	_check(_approx(UserSettings.set_setting("display", "window_mode", -3.0), 0.0), "borne min mode fenêtre")
	_check(_approx(UserSettings.set_setting("display", "msaa_3d", 42.0), 3.0), "borne max MSAA")
	_check(_approx(UserSettings.set_setting("display", "anisotropic_filtering", 42.0), 4.0), "borne max anisotrope")
	_check(_approx(UserSettings.set_setting("display", "shadow_size", -2.0), 0.0), "borne min taille ombres")
	_check(UserSettings.choice_value("display", "shadow_size") == 512, "choice_value taille ombres index 0")
	_check(_approx(UserSettings.set_setting("display", "shadow_quality", 99.0), 5.0), "borne max qualité ombres")
	_check(_approx(UserSettings.set_setting("display", "texture_quality", 99.0), 2.0), "borne max qualité textures")
	_check(_approx(UserSettings.set_setting("display", "hardware_acceleration", 99.0), 1.0), "borne max accélération matérielle")
	_check(_approx(UserSettings.set_setting("display", "hardware_acceleration", -5.0), 0.0), "borne min accélération matérielle")
	_check(_approx(UserSettings.set_setting("display", "vsync", 9.0), 1.0), "borne max vsync")
	_check(_approx(UserSettings.set_setting("display", "vsync", -2.0), 0.0), "borne min vsync")
	_check(_approx(UserSettings.set_setting("display", "resolution", 99.0), 5.0), "borne max résolution")
	_check(UserSettings.resolution_size() == Vector2i(3840, 2160), "résolution 4K UHD attendue (3840×2160)")
	_check(_approx(UserSettings.set_setting("display", "resolution", -3.0), 0.0), "borne min résolution")
	_check(UserSettings.resolution_size() == Vector2i(1280, 720), "résolution par défaut 1280×720 attendue")
	_check(_approx(UserSettings.set_setting("display", "colorblind_filter", 99.0), 4.0), "borne max filtre daltonien")
	_check(_approx(UserSettings.set_setting("display", "colorblind_filter", -4.0), 0.0), "borne min filtre daltonien")
	_check(_approx(UserSettings.set_setting("display", "fov", 10.0), 60.0), "borne min FOV")
	_check(_approx(UserSettings.set_setting("display", "fov", 999.0), 110.0), "borne max FOV")
	_check(_approx(UserSettings.set_setting("display", "fov", NAN), 72.0), "NaN FOV → défaut 72")
	UserSettings.set_setting("display", "fov", 72.0)
	_check(_approx(UserSettings.set_setting("display", "window_mode", NAN), 0.0), "NaN choix → défaut")
	_check(_approx(UserSettings.set_setting("audio", "music_volume", -1.0), 0.0), "borne min volume")
	_check(_approx(UserSettings.set_setting("audio", "sfx_volume", 5.0), 1.0), "borne max volume")
	_check(_approx(UserSettings.set_setting("audio", "mute", 9.0), 1.0), "borne max mute")
	_check(_approx(UserSettings.set_setting("audio", "mute", -9.0), 0.0), "borne min mute")
	_check(UserSettings.format_setting("display", "window_mode", 0.0) == "WINDOWED"
		and UserSettings.format_setting("display", "window_mode", 1.0) == "FULLSCREEN"
		and UserSettings.format_setting("display", "render_scale_3d", 0.85) == "85 %"
		and UserSettings.format_setting("display", "shadow_distance", 120.0) == "120 m"
		and UserSettings.format_setting("audio", "music_volume", 0.65) == "65 %"
		and UserSettings.format_setting("audio", "mute", 1.0) == "YES"
		and UserSettings.format_setting("display", "hardware_acceleration", 0.0) == "OFF"
		and UserSettings.format_setting("display", "hardware_acceleration", 1.0) == "ON"
		and UserSettings.format_setting("display", "vsync", 1.0) == "ON"
		and UserSettings.format_setting("display", "resolution", 0.0) == "1280 × 720"
		and UserSettings.format_setting("display", "resolution", 5.0) == "3840 × 2160 (4K UHD)"
		and UserSettings.format_setting("display", "colorblind_filter", 0.0) == "OFF"
		and UserSettings.format_setting("display", "colorblind_filter", 1.0) == "Deuteranopia"
		and UserSettings.format_setting("display", "colorblind_filter", 4.0) == "Achromatopsia"
		and UserSettings.format_setting("display", "fov", 72.0) == "72°"
		and UserSettings.format_setting("display", "fov", 90.0) == "90°"
		and UserSettings.format_setting("general", "language", 0.0) == "ENGLISH"
		and UserSettings.format_setting("general", "language", 1.0) == "FRANÇAIS"
		and UserSettings.format_setting("display", "inconnu", 1.0) == "",
		"formatage des réglages affichage/audio/langue incorrect (EN)")
	# Passage en français : formatage et locale suivent
	UserSettings.set_setting("general", "language", 1.0)
	_check(UserSettings.apply_language() == "fr" and TranslationServer.get_locale() == "fr",
		"apply_language : FR non appliqué")
	_check(UserSettings.format_setting("display", "window_mode", 0.0) == "FENÊTRÉ"
		and UserSettings.format_setting("display", "window_mode", 1.0) == "PLEIN ÉCRAN"
		and UserSettings.format_setting("audio", "mute", 1.0) == "OUI"
		and UserSettings.format_setting("audio", "mute", 0.0) == "NON"
		and UserSettings.format_setting("display", "hardware_acceleration", 1.0) == "ACTIVÉ"
		and UserSettings.format_setting("display", "hardware_acceleration", 0.0) == "DÉSACTIVÉ"
		and UserSettings.format_setting("display", "colorblind_filter", 2.0) == "Protanopie"
		and UserSettings.format_setting("general", "language", 1.0) == "FRANÇAIS",
		"formatage des réglages incorrect en FR")
	UserSettings.set_setting("general", "language", 0.0)
	_check(UserSettings.apply_language() == "en" and TranslationServer.get_locale() == "en",
		"apply_language : retour EN non appliqué")
	_check(UserSettings.format_setting("display", "window_mode", 0.0) == "WINDOWED"
		and UserSettings.format_setting("audio", "mute", 1.0) == "YES",
		"formatage des réglages incorrect après retour EN")

	# 3) Sauvegarde / relecture / réinitialisation / formatage
	UserSettings.set_control("mouse_sensitivity", 1.75)
	UserSettings.set_control("pad_look_sensitivity", 1.4)
	UserSettings.set_control("pad_look_deadzone", 0.08)
	UserSettings.set_control("pad_move_deadzone", 0.22)
	UserSettings.set_setting("display", "window_mode", 1.0)
	UserSettings.set_setting("display", "render_scale_3d", 0.85)
	UserSettings.set_setting("display", "msaa_3d", 2.0)
	UserSettings.set_setting("display", "anisotropic_filtering", 1.0)
	UserSettings.set_setting("display", "shadow_size", 3.0)
	UserSettings.set_setting("display", "shadow_quality", 4.0)
	UserSettings.set_setting("display", "shadow_distance", 140.0)
	UserSettings.set_setting("display", "texture_quality", 1.0)
	UserSettings.set_setting("display", "hardware_acceleration", 0.0)
	UserSettings.set_setting("display", "vsync", 0.0)
	UserSettings.set_setting("display", "resolution", 3.0)
	UserSettings.set_setting("display", "colorblind_filter", 2.0)
	UserSettings.set_setting("display", "fov", 90.0)
	UserSettings.set_setting("audio", "music_volume", 0.7)
	UserSettings.set_setting("audio", "sfx_volume", 0.55)
	UserSettings.set_setting("audio", "ui_volume", 0.8)
	UserSettings.set_setting("audio", "voice_volume", 0.9)
	UserSettings.set_setting("audio", "ambient_volume", 0.35)
	UserSettings.set_setting("audio", "mute", 1.0)
	UserSettings.set_setting("general", "language", 1.0)
	var err := UserSettings.save_settings()
	_check(err == OK and FileAccess.file_exists(TEST_PATH), "save_settings a échoué (%d)" % err)
	var cfg_saved := ConfigFile.new()
	_check(cfg_saved.load(TEST_PATH) == OK
		and cfg_saved.has_section("display") and cfg_saved.has_section("audio")
		and cfg_saved.has_section("general")
		and cfg_saved.get_value("display", "window_mode", -1) is int
		and cfg_saved.get_value("display", "msaa_3d", -1) is int
		and cfg_saved.get_value("display", "render_scale_3d", -1.0) is float
		and cfg_saved.get_value("audio", "music_volume", -1.0) is float
		and cfg_saved.get_value("audio", "mute", -1) is int
		and cfg_saved.get_value("general", "language", -1) is int,
		"sections/types de settings.cfg incorrects")
	UserSettings.reset_all()
	_check(_approx(UserSettings.mouse_sensitivity, 1.0) and _approx(UserSettings.pad_look_deadzone, 0.12)
		and UserSettings.window_mode == 0 and _approx(UserSettings.render_scale_3d, 1.0)
		and UserSettings.msaa_3d == 1 and UserSettings.shadow_size == 2
		and _approx(UserSettings.shadow_distance, 100.0) and UserSettings.texture_quality == 2
		and UserSettings.hardware_acceleration == 1 and UserSettings.vsync == 1
		and UserSettings.resolution == 0 and UserSettings.colorblind_filter == 0
		and _approx(UserSettings.fov, 72.0)
		and _approx(UserSettings.music_volume, 1.0) and UserSettings.mute == 0
		and UserSettings.language == 0,
		"reset_all ne restaure pas les défauts")
	UserSettings.load_settings()
	UserSettings.apply_language()
	_check(_approx(UserSettings.mouse_sensitivity, 1.75) and _approx(UserSettings.pad_look_sensitivity, 1.4)
		and _approx(UserSettings.pad_look_deadzone, 0.08) and _approx(UserSettings.pad_move_deadzone, 0.22),
		"relecture settings.cfg incorrecte (contrôles)")
	_check(UserSettings.window_mode == 1 and _approx(UserSettings.render_scale_3d, 0.85)
		and UserSettings.msaa_3d == 2 and UserSettings.anisotropic_filtering == 1
		and UserSettings.shadow_size == 3 and UserSettings.shadow_quality == 3 + 1
		and _approx(UserSettings.shadow_distance, 140.0) and UserSettings.texture_quality == 1
		and UserSettings.hardware_acceleration == 0 and UserSettings.vsync == 0
		and UserSettings.resolution == 3 and UserSettings.resolution_size() == Vector2i(1920, 1080)
		and UserSettings.colorblind_filter == 2 and _approx(UserSettings.fov, 90.0),
		"relecture settings.cfg incorrecte (affichage)")
	_check(_approx(UserSettings.music_volume, 0.7) and _approx(UserSettings.sfx_volume, 0.55)
		and _approx(UserSettings.ui_volume, 0.8) and _approx(UserSettings.voice_volume, 0.9)
		and _approx(UserSettings.ambient_volume, 0.35) and UserSettings.mute == 1,
		"relecture settings.cfg incorrecte (audio)")
	_check(UserSettings.language == 1 and TranslationServer.get_locale() == "fr",
		"relecture settings.cfg incorrecte (langue FR)")
	_check(UserSettings.choice_value("display", "shadow_size") == 4096, "choice_value taille ombres 4096")
	_check(UserSettings.format_control("mouse_sensitivity", 1.75) == "×1.75", "format multiplicateur")
	_check(UserSettings.format_control("pad_look_deadzone", 0.08) == "0.08", "format zone morte")

	# 4) Valeurs hors bornes ou de mauvais type dans le fichier
	var cfg := ConfigFile.new()
	cfg.set_value("controls", "mouse_sensitivity", 99.0)
	cfg.set_value("controls", "pad_look_sensitivity", -2.0)
	cfg.set_value("controls", "pad_look_deadzone", 0.0)
	cfg.set_value("controls", "pad_move_deadzone", "pas un nombre")
	cfg.set_value("display", "window_mode", 77)
	cfg.set_value("display", "render_scale_3d", 50.0)
	cfg.set_value("display", "msaa_3d", "pas un nombre")
	cfg.set_value("display", "shadow_distance", -10.0)
	cfg.set_value("display", "resolution", "pas un nombre")
	cfg.set_value("display", "colorblind_filter", "pas un nombre")
	cfg.set_value("display", "fov", "pas un nombre")
	cfg.set_value("audio", "music_volume", 9.0)
	cfg.set_value("audio", "mute", "non")
	cfg.set_value("general", "language", "fr")
	cfg.save(TEST_PATH)
	UserSettings.load_settings()
	UserSettings.apply_language()
	_check(_approx(UserSettings.mouse_sensitivity, 4.0) and _approx(UserSettings.pad_look_sensitivity, 0.3)
		and _approx(UserSettings.pad_look_deadzone, 0.02) and _approx(UserSettings.pad_move_deadzone, 0.14),
		"lecture de valeurs hors bornes/mal typées incorrecte (contrôles)")
	_check(UserSettings.window_mode == 1 and _approx(UserSettings.render_scale_3d, 1.0)
		and UserSettings.msaa_3d == UserSettings.MSAA_3D_DEFAULT
		and _approx(UserSettings.shadow_distance, 40.0)
		and _approx(UserSettings.music_volume, 1.0) and UserSettings.mute == 0
		and UserSettings.language == 0
		and UserSettings.hardware_acceleration == 1 and UserSettings.vsync == 1
		and UserSettings.resolution == 0 and UserSettings.colorblind_filter == 0
		and _approx(UserSettings.fov, 72.0),
		"lecture de valeurs hors bornes/mal typées incorrecte (affichage/audio/langue)")

	# 5) Fichier corrompu → défauts sans plantage
	var f := FileAccess.open(TEST_PATH, FileAccess.WRITE)
	f.store_string("ceci n'est pas un fichier de configuration [[[")
	f.close()
	UserSettings.load_settings()
	_check(_approx(UserSettings.mouse_sensitivity, 1.0) and _approx(UserSettings.pad_look_sensitivity, 1.0)
		and _approx(UserSettings.pad_look_deadzone, 0.12) and _approx(UserSettings.pad_move_deadzone, 0.14),
		"fichier corrompu : les défauts ne sont pas restaurés")
	_check(UserSettings.window_mode == 0 and UserSettings.msaa_3d == 1
		and _approx(UserSettings.render_scale_3d, 1.0) and UserSettings.mute == 0
		and _approx(UserSettings.music_volume, 1.0) and UserSettings.language == 0
		and UserSettings.resolution == 0 and UserSettings.hardware_acceleration == 1
		and UserSettings.colorblind_filter == 0 and _approx(UserSettings.fov, 72.0),
		"fichier corrompu : les défauts affichage/audio/langue ne sont pas restaurés")

	# 6) apply_display / apply_audio (viewport racine + bus AudioServer)
	UserSettings.reset_all()
	UserSettings.set_setting("display", "render_scale_3d", 0.75)
	UserSettings.set_setting("display", "msaa_3d", 2.0)
	UserSettings.set_setting("display", "anisotropic_filtering", 1.0)
	UserSettings.set_setting("display", "texture_quality", 0.0)
	UserSettings.set_setting("display", "shadow_size", 3.0)
	UserSettings.set_setting("display", "shadow_quality", 4.0)
	UserSettings.set_setting("display", "shadow_distance", 150.0)
	UserSettings.apply_display()
	_check(_approx(root.scaling_3d_scale, 0.75), "apply_display : scaling_3d_scale non appliqué")
	_check(root.msaa_3d == 2, "apply_display : msaa_3d non appliqué")
	_check(root.anisotropic_filtering_level == 1, "apply_display : anisotrope non appliqué")
	_check(_approx(root.texture_mipmap_bias, UserSettings.TEXTURE_QUALITY_BIAS[0], 1e-4),
		"apply_display : qualité textures non appliquée")
	_check(int(ProjectSettings.get_setting("rendering/lights_and_shadows/directional_shadow/size")) == 4096,
		"apply_display : taille des ombres non appliquée")
	_check(int(ProjectSettings.get_setting("rendering/lights_and_shadows/directional_shadow/soft_shadow_filter_quality")) == 4,
		"apply_display : qualité des ombres non appliquée")
	_check(int(ProjectSettings.get_setting("rendering/textures/default_filters/anisotropic_filtering_level")) == 1,
		"apply_display : anisotrope (project settings) non appliqué")
	var light := DirectionalLight3D.new()
	root.add_child(light)
	UserSettings.apply_display()
	_check(_approx(light.directional_shadow_max_distance, 150.0, 1e-3),
		"apply_display : distance des ombres non appliquée au DirectionalLight3D")
	# Accélération matérielle désactivée : repli léger (MSAA/anisotrope/ombres off, 3D ≤ 0.5)
	UserSettings.set_setting("display", "hardware_acceleration", 0.0)
	UserSettings.set_setting("display", "vsync", 0.0)
	UserSettings.apply_display()
	_check(_approx(root.scaling_3d_scale, 0.5) and root.msaa_3d == 0
		and root.anisotropic_filtering_level == 0 and _approx(root.texture_mipmap_bias, -1.0, 1e-4),
		"apply_display : mode sans accélération matérielle non appliqué au viewport")
	_check(int(ProjectSettings.get_setting("rendering/lights_and_shadows/directional_shadow/size")) == 512
		and int(ProjectSettings.get_setting("rendering/lights_and_shadows/directional_shadow/soft_shadow_filter_quality")) == 0
		and not light.shadow_enabled and _approx(light.directional_shadow_max_distance, 50.0, 1e-3),
		"apply_display : ombres non désactivées en mode sans accélération matérielle")
	_check(int(ProjectSettings.get_setting("display/window/vsync/vsync_mode")) == 0,
		"apply_display : vsync non reporté dans les ProjectSettings")
	# Réactivation : les réglages fins de l'utilisateur reviennent
	UserSettings.set_setting("display", "hardware_acceleration", 1.0)
	UserSettings.set_setting("display", "vsync", 1.0)
	UserSettings.apply_display()
	_check(_approx(root.scaling_3d_scale, 0.75) and root.msaa_3d == 2
		and root.anisotropic_filtering_level == 1 and light.shadow_enabled
		and _approx(light.directional_shadow_max_distance, 150.0, 1e-3)
		and int(ProjectSettings.get_setting("display/window/vsync/vsync_mode")) == 1,
		"apply_display : réactivation de l'accélération matérielle incorrecte")
	root.remove_child(light)
	light.free()
	# Filtre daltonien : autoload ColorFilter activé/désactivé par apply_display()
	UserSettings.set_setting("display", "colorblind_filter", 2.0)
	UserSettings.apply_display()
	var color_filter := root.get_node_or_null("ColorFilter")
	_check(color_filter != null and int(color_filter.call("current_filter")) == 2
		and bool(color_filter.call("is_active")),
		"apply_display : filtre daltonien (protanopie) non activé sur ColorFilter")
	UserSettings.set_setting("display", "colorblind_filter", 0.0)
	UserSettings.apply_display()
	_check(color_filter != null and int(color_filter.call("current_filter")) == 0
		and not bool(color_filter.call("is_active")),
		"apply_display : filtre daltonien non désactivé")
	UserSettings.set_setting("audio", "music_volume", 0.5)
	UserSettings.set_setting("audio", "sfx_volume", 0.8)
	UserSettings.set_setting("audio", "ui_volume", 0.6)
	UserSettings.set_setting("audio", "voice_volume", 0.9)
	UserSettings.set_setting("audio", "ambient_volume", 0.4)
	UserSettings.set_setting("audio", "mute", 1.0)
	UserSettings.apply_audio()
	var bus_expect := {"Music": 0.5, "SFX": 0.8, "UI": 0.6, "Voice": 0.9, "Ambient": 0.4}
	for bus_name in bus_expect:
		var bidx := AudioServer.get_bus_index(str(bus_name))
		_check(bidx >= 0 and _approx(AudioServer.get_bus_volume_db(bidx),
			linear_to_db(float(bus_expect[bus_name])), 0.01),
			"apply_audio : volume du bus %s non appliqué" % str(bus_name))
	_check(AudioServer.is_bus_mute(AudioServer.get_bus_index("Master")), "apply_audio : mute Master non appliqué")
	UserSettings.set_setting("audio", "mute", 0.0)
	UserSettings.apply_audio()
	_check(not AudioServer.is_bus_mute(AudioServer.get_bus_index("Master")), "apply_audio : démute Master non appliqué")

	# 7) Panneau Paramètres : onglets, curseurs, focus, modification → sauvegarde, reset, closed
	UserSettings.reset_all()
	UserSettings.apply_language()
	UserSettings.apply_display()
	UserSettings.apply_audio()
	UserSettings.save_settings()
	var panel := SettingsPanel.new()
	panel.name = "TestSettingsPanel"
	root.add_child(panel)
	for i in range(2):
		await process_frame
	_check(panel._tab_buttons.size() == 5, "SettingsPanel : onglets manquants (%d)" % panel._tab_buttons.size())
	_check(panel._sliders.size() == 4 and panel._value_labels.size() == 4,
		"SettingsPanel : curseurs manquants (%d)" % panel._sliders.size())
	panel.open()
	for i in range(2):
		await process_frame
	_check(panel.visible and root.gui_get_focus_owner() == panel._sliders.get("mouse_sensitivity"),
		"SettingsPanel : focus initial absent du premier curseur")
	var slider_row := (panel._sliders["mouse_sensitivity"] as Control).get_parent()
	var row_wrap := slider_row.get_parent() as PanelContainer if slider_row != null else null
	var row_sb := row_wrap.get_theme_stylebox("panel") as StyleBoxFlat if row_wrap != null else null
	_check(row_sb != null and row_sb.border_width_left >= 2 and row_sb.shadow_size > 0,
		"SettingsPanel : contour de focus de la ligne active peu visible")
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

	# Persistance affichée après changement d'onglet : les curseurs reconstruits
	# doivent montrer les valeurs sauvegardées, pas les valeurs par défaut.
	UserSettings.set_setting("display", "msaa_3d", 2.0)
	UserSettings.set_setting("display", "render_scale_3d", 0.8)
	UserSettings.save_settings()
	UserSettings.reset_display()
	UserSettings.load_settings() # recharge depuis settings.cfg (msaa=2, scale=0.8)
	# Onglet AFFICHAGE : sélection, focus, application en direct, sauvegarde
	(panel._tab_buttons["display"] as Button).pressed.emit()
	for i in range(2):
		await process_frame
	_check((panel._sliders["msaa_3d"] as OptionButton).selected == 2
		and _approx((panel._sliders["render_scale_3d"] as HSlider).value, 0.8),
		"SettingsPanel : onglet AFFICHAGE reconstruit sans recharger les valeurs sauvegardées")
	# Remet les valeurs de départ pour la suite du test
	UserSettings.set_setting("display", "msaa_3d", 1.0)
	UserSettings.set_setting("display", "render_scale_3d", 1.0)
	panel.refresh()
	for i in range(2):
		await process_frame
	_check(panel._active_section == "display" and panel._sliders.size() == UserSettings.DISPLAY.size(),
		"SettingsPanel : onglet AFFICHAGE non construit (%d)" % panel._sliders.size())
	_check(root.gui_get_focus_owner() == panel._sliders.get("window_mode"),
		"SettingsPanel : focus absent de la 1re ligne AFFICHAGE")
	_check(panel._subtitle.text == "DISPLAY — RENDERING & PERFORMANCE", "SettingsPanel : sous-titre AFFICHAGE (EN)")
	(panel._sliders["render_scale_3d"] as HSlider).value = 0.75
	await process_frame
	_check(_approx(UserSettings.render_scale_3d, 0.75) and _approx(root.scaling_3d_scale, 0.75),
		"SettingsPanel : échelle 3D non appliquée en direct")
	var msaa_opt := panel._sliders["msaa_3d"] as OptionButton
	msaa_opt.select(2)
	msaa_opt.item_selected.emit(2)
	await process_frame
	_check(UserSettings.msaa_3d == 2 and root.msaa_3d == 2, "SettingsPanel : MSAA non appliqué en direct (dropdown)")
	_check((panel._value_labels["msaa_3d"] as Label).text == "4×", "SettingsPanel : libellé MSAA")
	(panel._sliders["shadow_distance"] as HSlider).value = 140.0
	await process_frame
	_check(_approx(UserSettings.shadow_distance, 140.0), "SettingsPanel : distance ombres non appliquée")
	_check((panel._sliders["fov"] as HSlider) != null, "SettingsPanel : curseur FOV absent de l'onglet AFFICHAGE")
	(panel._sliders["fov"] as HSlider).value = 90.0
	await process_frame
	_check(_approx(UserSettings.fov, 90.0), "SettingsPanel : FOV non appliquée en direct")
	var tex_opt := panel._sliders["texture_quality"] as OptionButton
	tex_opt.select(0)
	tex_opt.item_selected.emit(0)
	await process_frame
	_check(UserSettings.texture_quality == 0 and _approx(root.texture_mipmap_bias, -1.0, 1e-4),
		"SettingsPanel : qualité textures non appliquée en direct (dropdown)")
	var cfg_disp := ConfigFile.new()
	cfg_disp.load(TEST_PATH)
	_check(_approx(float(cfg_disp.get_value("display", "render_scale_3d", 0.0)), 0.75)
		and int(cfg_disp.get_value("display", "msaa_3d", 0)) == 2
		and _approx(float(cfg_disp.get_value("display", "shadow_distance", 0.0)), 140.0)
		and _approx(float(cfg_disp.get_value("display", "fov", 0.0)), 90.0),
		"SettingsPanel : modification AFFICHAGE non enregistrée dans settings.cfg")

	# Onglet AUDIO : volumes par bus, mute, application en direct, sauvegarde
	(panel._tab_buttons["audio"] as Button).pressed.emit()
	for i in range(2):
		await process_frame
	_check(panel._active_section == "audio" and panel._sliders.size() == UserSettings.AUDIO.size(),
		"SettingsPanel : onglet AUDIO non construit (%d)" % panel._sliders.size())
	_check(root.gui_get_focus_owner() == panel._sliders.get("music_volume"),
		"SettingsPanel : focus absent de la 1re ligne AUDIO")
	_check(panel._subtitle.text == "AUDIO — BUS VOLUMES", "SettingsPanel : sous-titre AUDIO (EN)")
	(panel._sliders["music_volume"] as HSlider).value = 0.7
	await process_frame
	var music_idx := AudioServer.get_bus_index("Music")
	_check(_approx(UserSettings.music_volume, 0.7) and music_idx >= 0
		and _approx(AudioServer.get_bus_volume_db(music_idx), linear_to_db(0.7), 0.01),
		"SettingsPanel : volume Music non appliqué en direct")
	var mute_opt := panel._sliders["mute"] as OptionButton
	mute_opt.select(1)
	mute_opt.item_selected.emit(1)
	await process_frame
	_check(UserSettings.mute == 1 and AudioServer.is_bus_mute(AudioServer.get_bus_index("Master")),
		"SettingsPanel : mute non appliqué en direct (dropdown)")
	_check((panel._value_labels["mute"] as Label).text == "YES", "SettingsPanel : libellé mute (EN)")
	var cfg_aud := ConfigFile.new()
	cfg_aud.load(TEST_PATH)
	_check(_approx(float(cfg_aud.get_value("audio", "music_volume", 0.0)), 0.7)
		and int(cfg_aud.get_value("audio", "mute", 0)) == 1,
		"SettingsPanel : modification AUDIO non enregistrée dans settings.cfg")

	# Onglet LANGUE : sélection, bascule FR en direct (traductions + sauvegarde), retour EN
	(panel._tab_buttons["general"] as Button).pressed.emit()
	for i in range(2):
		await process_frame
	_check(panel._active_section == "general" and panel._sliders.size() == UserSettings.GENERAL.size(),
		"SettingsPanel : onglet LANGUE non construit (%d)" % panel._sliders.size())
	_check(root.gui_get_focus_owner() == panel._sliders.get("language"),
		"SettingsPanel : focus absent de la 1re ligne LANGUE")
	_check(panel._subtitle.text == "LANGUAGE — INTERFACE", "SettingsPanel : sous-titre LANGUE (EN)")
	_check((panel._title_label as Label).text == "SETTINGS", "SettingsPanel : titre (EN)")
	var lang_opt := panel._sliders["language"] as OptionButton
	_check(lang_opt != null and lang_opt.item_count == 2
		and lang_opt.get_item_text(0) == "ENGLISH" and lang_opt.get_item_text(1) == "FRANÇAIS"
		and lang_opt.selected == 0 and not panel._value_labels.has("language"),
		"SettingsPanel : liste déroulante de langue incorrecte (OptionButton 2 choix, pas de curseur)")
	lang_opt.select(1)
	lang_opt.item_selected.emit(1)
	await process_frame
	_check(UserSettings.language == 1 and TranslationServer.get_locale() == "fr",
		"SettingsPanel : bascule FR non appliquée (dropdown)")
	_check((panel._subtitle.text) == "LANGUE — INTERFACE"
		and (panel._title_label as Label).text == "PARAMÈTRES"
		and (panel._row_labels["language"] as Label).text == "Langue"
		and lang_opt.selected == 1 and lang_opt.get_item_text(1) == "FRANÇAIS"
		and (panel._tab_buttons["controls"] as Button).text == "CONTRÔLES"
		and (panel._reset_button as Button).text == "RÉINITIALISER"
		and (panel._back_button as Button).text == "RETOUR",
		"SettingsPanel : libellés non retraduits en FR")
	var cfg_lang := ConfigFile.new()
	cfg_lang.load(TEST_PATH)
	_check(int(cfg_lang.get_value("general", "language", -1)) == 1,
		"SettingsPanel : langue FR non enregistrée dans settings.cfg")
	lang_opt.select(0)
	lang_opt.item_selected.emit(0)
	await process_frame
	_check(UserSettings.language == 0 and TranslationServer.get_locale() == "en"
		and (panel._title_label as Label).text == "SETTINGS"
		and lang_opt.selected == 0 and lang_opt.get_item_text(0) == "ENGLISH"
		and (panel._tab_buttons["controls"] as Button).text == "CONTROLS",
		"SettingsPanel : retour EN non retraduit")
	# refresh sur le dropdown (valeur modifiée hors panneau)
	UserSettings.set_setting("general", "language", 1.0)
	panel.refresh()
	_check(lang_opt.selected == 1, "SettingsPanel : refresh ne sélectionne pas le dropdown")

	# Réinitialisation globale (toutes sections, mémoire/curseurs/fichier)
	UserSettings.set_setting("general", "language", 1.0)
	UserSettings.apply_language()
	panel._reset_button.pressed.emit()
	await process_frame
	var cfg3 := ConfigFile.new()
	cfg3.load(TEST_PATH)
	var reset_ok := _approx(UserSettings.mouse_sensitivity, 1.0) and _approx(UserSettings.pad_move_deadzone, 0.14) \
		and _approx(float(cfg3.get_value("controls", "pad_look_deadzone", -1.0)), 0.12) \
		and UserSettings.msaa_3d == 1 and root.msaa_3d == 1 \
		and _approx(UserSettings.render_scale_3d, 1.0) and _approx(root.scaling_3d_scale, 1.0) \
		and _approx(UserSettings.music_volume, 1.0) and _approx(AudioServer.get_bus_volume_db(music_idx), 0.0, 0.01) \
		and UserSettings.mute == 0 and not AudioServer.is_bus_mute(AudioServer.get_bus_index("Master")) \
		and _approx(float(cfg3.get_value("display", "render_scale_3d", 0.0)), 1.0) \
		and int(cfg3.get_value("display", "msaa_3d", -1)) == 1 \
		and _approx(float(cfg3.get_value("audio", "music_volume", 0.0)), 1.0) \
		and int(cfg3.get_value("audio", "mute", -1)) == 0 \
		and int(cfg3.get_value("display", "resolution", -1)) == 0 \
		and int(cfg3.get_value("display", "colorblind_filter", -1)) == 0 \
		and _approx(float(cfg3.get_value("display", "fov", 0.0)), 72.0) \
		and UserSettings.language == 0 and TranslationServer.get_locale() == "en" \
		and int(cfg3.get_value("general", "language", -1)) == 0
	_check(reset_ok, "SettingsPanel : réinitialisation incomplète (mémoire/curseurs/fichier/application/langue)")
	(panel._tab_buttons["controls"] as Button).pressed.emit()
	for i in range(2):
		await process_frame
	_check(panel._active_section == "controls" and panel._sliders.size() == 4
		and _approx((panel._sliders["mouse_sensitivity"] as HSlider).value, 1.0)
		and _approx((panel._sliders["pad_move_deadzone"] as HSlider).value, 0.14)
		and (panel._value_labels["mouse_sensitivity"] as Label).text == "×1.00",
		"SettingsPanel : retour à l'onglet CONTRÔLES incorrect")
	var closed_count := [0]
	panel.closed.connect(func() -> void: closed_count[0] += 1)
	panel._back_button.pressed.emit()
	await process_frame
	_check(closed_count[0] == 1, "SettingsPanel : signal closed non émis par RETOUR")
	root.remove_child(panel)
	panel.free()
	await process_frame

	# 8) Player : les réglages sont bien lus (souris, manette, zones mortes)
	UserSettings.set_control("mouse_sensitivity", 2.0)
	UserSettings.set_control("pad_look_sensitivity", 1.5)
	UserSettings.set_control("pad_look_deadzone", 0.20)
	UserSettings.set_control("pad_move_deadzone", 0.25)
	UserSettings.set_setting("display", "fov", 90.0)
	var player := Player.new()
	player.name = "TestSettingsPlayer"
	player.loadout_override = {"primary": "ak47", "secondary": "awp"}
	root.add_child(player)
	player.setup_arena(Vector3.ZERO, 0.0, [])
	for i in range(2):
		await process_frame
	# Loadout de profil appliqué au démarrage (principale + sniper en secondaire)
	_check(str(player.weapon.get("id", "")) == "ak47"
		and str(player.slots.get("primary", "")) == "ak47"
		and str(player.slots.get("secondary", "")) == "awp",
		"Player : loadout du profil non appliqué au démarrage")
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
	# FOV : caméra initialisée sur le réglage et mise à jour en direct
	_check(_approx(player.camera.fov, 90.0, 0.01), "Player : FOV initiale non appliquée à la caméra")
	UserSettings.set_setting("display", "fov", 80.0)
	for i in range(45):
		await physics_frame
	_check(_approx(player.camera.fov, 80.0, 0.6), "Player : FOV non mise à jour en direct (%.2f)" % player.camera.fov)
	# Compensation FOV du viewmodel : échelle x/y = tan(fov/2)/tan(36°), z inchangé
	var comp_80 := tan(deg_to_rad(40.0)) / tan(deg_to_rad(36.0))
	_check(_approx(player.gun_root.scale.x, comp_80, 0.02)
		and _approx(player.gun_root.scale.y, comp_80, 0.02)
		and _approx(player.gun_root.scale.z, 1.0, 1e-4),
		"Player : viewmodel non compensé pour la FOV (scale=%.3f attendu %.3f)" % [player.gun_root.scale.x, comp_80])
	_check(_approx(player.gun_root.position.x, player.GUN_ROOT_HIP.x * comp_80, 0.03),
		"Player : position x du viewmodel non ajustée à la FOV")
	UserSettings.set_setting("display", "fov", 72.0)
	_silence_audio(player)
	player.queue_free()
	for i in range(2):
		await process_frame

	# Nettoyage
	_remove_test_file()
	UserSettings.settings_path = UserSettings.DEFAULT_PATH
	UserSettings.reset_all()
	UserSettings.apply_language()
	UserSettings.apply_display()
	UserSettings.apply_audio()
	await process_frame
	await create_timer(0.2).timeout
	_finish()


func _finish() -> void:
	if _fails.is_empty():
		print("[TEST SETTINGS] OK — UserSettings (contrôles, affichage, audio, cfg), SettingsPanel (onglets, curseurs, reset) et Player (souris/manette) validés")
		quit(0)
	else:
		for f in _fails:
			printerr("[TEST SETTINGS] ÉCHEC : ", f)
		quit(1)
