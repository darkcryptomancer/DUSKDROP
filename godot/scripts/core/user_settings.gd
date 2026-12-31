class_name UserSettings
extends RefCounted
## Réglages utilisateur persistants (user://settings.cfg) :
##   [controls] — sensibilité souris, sensibilité manette, zones mortes des sticks ;
##   [display]  — fenêtré/plein écran, échelle de rendu 3D, MSAA 3D, anisotrope,
##                taille/qualité/distance des ombres directionnelles, textures ;
##   [audio]    — volumes par bus (Music, SFX, UI, Voice, Ambient) et coupure générale ;
##   [general]  — langue de l'interface (EN par défaut, FR en second) ;
##   [keybinds] — reconfiguration clavier / souris / manette (KeybindSettings).
## Écran : SettingsPanel (pause de l'arène d'entraînement ; le menu principal
## réutilisera le même panneau). Les valeurs sont toujours bornées à la lecture
## comme à l'écriture. `apply_display()` / `apply_audio()` / `apply_language()`
## appliquent les réglages au viewport racine, aux lumières directionnelles, aux
## bus AudioServer et à TranslationServer.

const DEFAULT_PATH := "user://settings.cfg"
const SECTION_CONTROLS := "controls"
const SECTION_DISPLAY := "display"
const SECTION_AUDIO := "audio"
const SECTION_GENERAL := "general"
const SECTIONS := [SECTION_CONTROLS, SECTION_DISPLAY, SECTION_AUDIO, SECTION_GENERAL]

const MOUSE_SENS_DEFAULT := 1.0
const MOUSE_SENS_MIN := 0.2
const MOUSE_SENS_MAX := 4.0
const MOUSE_SENS_STEP := 0.05

const PAD_LOOK_SENS_DEFAULT := 1.0
const PAD_LOOK_SENS_MIN := 0.3
const PAD_LOOK_SENS_MAX := 3.0
const PAD_LOOK_SENS_STEP := 0.05

const PAD_LOOK_DEADZONE_DEFAULT := 0.12
const PAD_LOOK_DEADZONE_MIN := 0.02
const PAD_LOOK_DEADZONE_MAX := 0.40
const PAD_LOOK_DEADZONE_STEP := 0.01

const PAD_MOVE_DEADZONE_DEFAULT := 0.14
const PAD_MOVE_DEADZONE_MIN := 0.02
const PAD_MOVE_DEADZONE_MAX := 0.40
const PAD_MOVE_DEADZONE_STEP := 0.01

# Affichage / rendu (renderer gl_compatibility).
const WINDOWED := 0
const FULLSCREEN := 1
const RENDER_SCALE_3D_MIN := 0.5
const RENDER_SCALE_3D_MAX := 1.0
const RENDER_SCALE_3D_STEP := 0.05
const RENDER_SCALE_3D_DEFAULT := 1.0
const MSAA_3D_DEFAULT := 1
const ANISOTROPIC_FILTERING_DEFAULT := 3
const SHADOW_SIZE_DEFAULT := 2
const SHADOW_QUALITY_DEFAULT := 2
const SHADOW_DISTANCE_MIN := 40.0
const SHADOW_DISTANCE_MAX := 200.0
const SHADOW_DISTANCE_STEP := 10.0
const SHADOW_DISTANCE_DEFAULT := 100.0
const TEXTURE_QUALITY_DEFAULT := 2
## Indices 0..2 (BASSE/MOYENNE/HAUTE) → biais de mipmap du viewport (négatif = plus flou).
const TEXTURE_QUALITY_BIAS := [-1.0, -0.5, 0.0]
const SHADOW_SIZES := [512, 1024, 2048, 4096]

# Audio.
const VOLUME_DEFAULT := 1.0
const VOLUME_MIN := 0.0
const VOLUME_MAX := 1.0
const VOLUME_STEP := 0.05
const MUTE_DEFAULT := 0

# Langue : l'anglais (EN) est la langue par défaut du jeu, le français (FR) est
# sélectionnable dans les Paramètres.
const LANGUAGE_EN := 0
const LANGUAGE_FR := 1
const LANGUAGE_DEFAULT := LANGUAGE_EN
const LOCALES := ["en", "fr"]

## Table des réglages de contrôles exposés à l'UI, dans l'ordre d'affichage.
## format : "mult" (×1.00) ou "raw" (0.12). Les libellés sont des clés de traduction.
const CONTROLS := [
	{
		"key": "mouse_sensitivity",
		"label": "SET_MOUSE_SENS",
		"min": MOUSE_SENS_MIN,
		"max": MOUSE_SENS_MAX,
		"step": MOUSE_SENS_STEP,
		"default": MOUSE_SENS_DEFAULT,
		"format": "mult",
	},
	{
		"key": "pad_look_sensitivity",
		"label": "SET_PAD_LOOK_SENS",
		"min": PAD_LOOK_SENS_MIN,
		"max": PAD_LOOK_SENS_MAX,
		"step": PAD_LOOK_SENS_STEP,
		"default": PAD_LOOK_SENS_DEFAULT,
		"format": "mult",
	},
	{
		"key": "pad_look_deadzone",
		"label": "SET_PAD_LOOK_DZ",
		"min": PAD_LOOK_DEADZONE_MIN,
		"max": PAD_LOOK_DEADZONE_MAX,
		"step": PAD_LOOK_DEADZONE_STEP,
		"default": PAD_LOOK_DEADZONE_DEFAULT,
		"format": "raw",
	},
	{
		"key": "pad_move_deadzone",
		"label": "SET_PAD_MOVE_DZ",
		"min": PAD_MOVE_DEADZONE_MIN,
		"max": PAD_MOVE_DEADZONE_MAX,
		"step": PAD_MOVE_DEADZONE_STEP,
		"default": PAD_MOVE_DEADZONE_DEFAULT,
		"format": "raw",
	},
]

## Affichage / rendu. kind : "float" (min/max/step/format) ou "choice" (index dans
## `choices`, valeur réelle dans `values`).
const DISPLAY := [
	{
		"key": "window_mode",
		"label": "SET_WINDOW_MODE",
		"kind": "choice",
		"choices": ["OPT_WINDOWED", "OPT_FULLSCREEN"],
		"values": [WINDOWED, FULLSCREEN],
		"default": WINDOWED,
	},
	{
		"key": "render_scale_3d",
		"label": "SET_RENDER_SCALE_3D",
		"kind": "float",
		"min": RENDER_SCALE_3D_MIN,
		"max": RENDER_SCALE_3D_MAX,
		"step": RENDER_SCALE_3D_STEP,
		"default": RENDER_SCALE_3D_DEFAULT,
		"format": "percent",
	},
	{
		"key": "msaa_3d",
		"label": "SET_MSAA_3D",
		"kind": "choice",
		"choices": ["OPT_OFF", "2×", "4×", "8×"],
		"values": [0, 1, 2, 3],
		"default": MSAA_3D_DEFAULT,
	},
	{
		"key": "anisotropic_filtering",
		"label": "SET_ANISOTROPIC",
		"kind": "choice",
		"choices": ["OPT_OFF", "2×", "4×", "8×", "16×"],
		"values": [0, 1, 2, 3, 4],
		"default": ANISOTROPIC_FILTERING_DEFAULT,
	},
	{
		"key": "shadow_size",
		"label": "SET_SHADOW_SIZE",
		"kind": "choice",
		"choices": ["512", "1024", "2048", "4096"],
		"values": SHADOW_SIZES,
		"default": SHADOW_SIZE_DEFAULT,
	},
	{
		"key": "shadow_quality",
		"label": "SET_SHADOW_QUALITY",
		"kind": "choice",
		"choices": ["OPT_HARD", "OPT_VERY_LOW", "OPT_LOW", "OPT_MEDIUM", "OPT_HIGH", "OPT_ULTRA"],
		"values": [0, 1, 2, 3, 4, 5],
		"default": SHADOW_QUALITY_DEFAULT,
	},
	{
		"key": "shadow_distance",
		"label": "SET_SHADOW_DISTANCE",
		"kind": "float",
		"min": SHADOW_DISTANCE_MIN,
		"max": SHADOW_DISTANCE_MAX,
		"step": SHADOW_DISTANCE_STEP,
		"default": SHADOW_DISTANCE_DEFAULT,
		"format": "meters",
	},
	{
		"key": "texture_quality",
		"label": "SET_TEXTURE_QUALITY",
		"kind": "choice",
		"choices": ["OPT_TEXTURE_LOW", "OPT_TEXTURE_MEDIUM", "OPT_TEXTURE_HIGH"],
		"values": [0, 1, 2],
		"default": TEXTURE_QUALITY_DEFAULT,
	},
]

## Audio : volumes linéaires 0..1 par bus + coupure générale.
const AUDIO := [
	{
		"key": "music_volume",
		"label": "SET_MUSIC_VOLUME",
		"kind": "float",
		"min": VOLUME_MIN,
		"max": VOLUME_MAX,
		"step": VOLUME_STEP,
		"default": VOLUME_DEFAULT,
		"format": "percent",
		"bus": "Music",
	},
	{
		"key": "sfx_volume",
		"label": "SET_SFX_VOLUME",
		"kind": "float",
		"min": VOLUME_MIN,
		"max": VOLUME_MAX,
		"step": VOLUME_STEP,
		"default": VOLUME_DEFAULT,
		"format": "percent",
		"bus": "SFX",
	},
	{
		"key": "ui_volume",
		"label": "SET_UI_VOLUME",
		"kind": "float",
		"min": VOLUME_MIN,
		"max": VOLUME_MAX,
		"step": VOLUME_STEP,
		"default": VOLUME_DEFAULT,
		"format": "percent",
		"bus": "UI",
	},
	{
		"key": "voice_volume",
		"label": "SET_VOICE_VOLUME",
		"kind": "float",
		"min": VOLUME_MIN,
		"max": VOLUME_MAX,
		"step": VOLUME_STEP,
		"default": VOLUME_DEFAULT,
		"format": "percent",
		"bus": "Voice",
	},
	{
		"key": "ambient_volume",
		"label": "SET_AMBIENT_VOLUME",
		"kind": "float",
		"min": VOLUME_MIN,
		"max": VOLUME_MAX,
		"step": VOLUME_STEP,
		"default": VOLUME_DEFAULT,
		"format": "percent",
		"bus": "Ambient",
	},
	{
		"key": "mute",
		"label": "SET_MUTE",
		"kind": "choice",
		"choices": ["OPT_NO", "OPT_YES"],
		"values": [0, 1],
		"default": MUTE_DEFAULT,
	},
]

## Général : langue de l'interface (EN par défaut, FR en second).
const GENERAL := [
	{
		"key": "language",
		"label": "SET_LANGUAGE",
		"kind": "choice",
		"choices": ["ENGLISH", "FRANÇAIS"],
		"values": [LANGUAGE_EN, LANGUAGE_FR],
		"default": LANGUAGE_DEFAULT,
	},
]

# Contrôles
static var mouse_sensitivity: float = MOUSE_SENS_DEFAULT
static var pad_look_sensitivity: float = PAD_LOOK_SENS_DEFAULT
static var pad_look_deadzone: float = PAD_LOOK_DEADZONE_DEFAULT
static var pad_move_deadzone: float = PAD_MOVE_DEADZONE_DEFAULT

# Affichage
static var window_mode: int = WINDOWED
static var render_scale_3d: float = RENDER_SCALE_3D_DEFAULT
static var msaa_3d: int = MSAA_3D_DEFAULT
static var anisotropic_filtering: int = ANISOTROPIC_FILTERING_DEFAULT
static var shadow_size: int = SHADOW_SIZE_DEFAULT
static var shadow_quality: int = SHADOW_QUALITY_DEFAULT
static var shadow_distance: float = SHADOW_DISTANCE_DEFAULT
static var texture_quality: int = TEXTURE_QUALITY_DEFAULT

# Audio
static var music_volume: float = VOLUME_DEFAULT
static var sfx_volume: float = VOLUME_DEFAULT
static var ui_volume: float = VOLUME_DEFAULT
static var voice_volume: float = VOLUME_DEFAULT
static var ambient_volume: float = VOLUME_DEFAULT
static var mute: int = MUTE_DEFAULT

# Général
static var language: int = LANGUAGE_DEFAULT

static var settings_path := DEFAULT_PATH
static var _loaded := false
static var _applied_window_mode := -1


## Charge les réglages depuis `path` (par défaut le fichier actif). Fichier absent,
## illisible ou corrompu → valeurs par défaut ; valeurs hors bornes → bornées.
static func load_settings(path: String = "") -> void:
	if path != "":
		settings_path = path
	_loaded = true
	var cfg := ConfigFile.new()
	var err := cfg.load(settings_path)
	_load_section(cfg, err, SECTION_CONTROLS)
	_load_section(cfg, err, SECTION_DISPLAY)
	_load_section(cfg, err, SECTION_AUDIO)
	_load_section(cfg, err, SECTION_GENERAL)
	# Section [keybinds] : surcharges de reconfiguration clavier/manette (item 7).
	KeybindSettings.load_from_cfg(cfg)


## Charge une seule fois depuis le fichier actif (au démarrage ou à l'ouverture d'un écran).
static func ensure_loaded() -> void:
	if not _loaded:
		load_settings()


## Écrit les réglages actuels (toutes les sections) dans le fichier actif (ou `path`).
static func save_settings(path: String = "") -> Error:
	if path != "":
		settings_path = path
	var cfg := ConfigFile.new()
	for section in SECTIONS:
		for def_v in section_defs(section):
			var def: Dictionary = def_v
			var key := str(def["key"])
			var value := get_setting(section, key)
			if str(def.get("kind", "float")) == "choice":
				cfg.set_value(section, key, roundi(value))
			else:
				cfg.set_value(section, key, float(value))
	KeybindSettings.write_to_cfg(cfg)
	return cfg.save(settings_path)


## Remet les contrôles à leurs valeurs par défaut (sans écrire le fichier).
static func reset_controls() -> void:
	for def in CONTROLS:
		_set_control_raw(str(def["key"]), float(def["default"]))


## Remet l'affichage à ses valeurs par défaut (sans écrire le fichier).
static func reset_display() -> void:
	for def_v in DISPLAY:
		var def: Dictionary = def_v
		_set_raw(SECTION_DISPLAY, str(def["key"]), float(def["default"]))


## Remet l'audio à ses valeurs par défaut (sans écrire le fichier).
static func reset_audio() -> void:
	for def_v in AUDIO:
		var def: Dictionary = def_v
		_set_raw(SECTION_AUDIO, str(def["key"]), float(def["default"]))


## Remet la langue (et les réglages généraux) à l'anglais par défaut.
static func reset_general() -> void:
	for def_v in GENERAL:
		var def: Dictionary = def_v
		_set_raw(SECTION_GENERAL, str(def["key"]), float(def["default"]))


## Remet tous les réglages (contrôles, affichage, audio, général) aux valeurs par défaut.
static func reset_all() -> void:
	reset_controls()
	reset_display()
	reset_audio()
	reset_general()
	KeybindSettings.clear_overrides()


## Définitions d'une section ("controls", "display", "audio" ou "general").
static func section_defs(section: String) -> Array:
	match section:
		SECTION_CONTROLS:
			return CONTROLS
		SECTION_DISPLAY:
			return DISPLAY
		SECTION_AUDIO:
			return AUDIO
		SECTION_GENERAL:
			return GENERAL
	return []


## Définition (libellé, bornes, pas, défaut, format/choix) d'un réglage.
static func setting_def(section: String, key: String) -> Dictionary:
	for def_v in section_defs(section):
		var def: Dictionary = def_v
		if str(def["key"]) == key:
			return def
	return {}


static func is_choice(section: String, key: String) -> bool:
	return str(setting_def(section, key).get("kind", "float")) == "choice"


## Valeur réelle d'un réglage à choix (ex. taille d'ombre 2048 pour l'index 2).
static func choice_value(section: String, key: String) -> int:
	var def := setting_def(section, key)
	if def.is_empty() or str(def.get("kind", "float")) != "choice":
		return 0
	var values: Array = def.get("values", [])
	if values.is_empty():
		return roundi(get_setting(section, key))
	var idx := clampi(roundi(get_setting(section, key)), 0, values.size() - 1)
	return int(values[idx])


## Définition (libellé, bornes, pas, défaut, format) d'un réglage de contrôles.
static func control_def(key: String) -> Dictionary:
	return setting_def(SECTION_CONTROLS, key)


static func get_control(key: String) -> float:
	return get_setting(SECTION_CONTROLS, key)


## Applique une valeur bornée et renvoie la valeur effectivement retenue.
static func set_control(key: String, value: float) -> float:
	if control_def(key).is_empty():
		return 0.0
	_set_control_raw(key, value)
	return get_control(key)


## Valeur courante d'un réglage (toutes sections ; choix = index arrondi).
static func get_setting(section: String, key: String) -> float:
	match section:
		SECTION_CONTROLS:
			match key:
				"mouse_sensitivity":
					return mouse_sensitivity
				"pad_look_sensitivity":
					return pad_look_sensitivity
				"pad_look_deadzone":
					return pad_look_deadzone
				"pad_move_deadzone":
					return pad_move_deadzone
		SECTION_DISPLAY:
			match key:
				"window_mode":
					return float(window_mode)
				"render_scale_3d":
					return render_scale_3d
				"msaa_3d":
					return float(msaa_3d)
				"anisotropic_filtering":
					return float(anisotropic_filtering)
				"shadow_size":
					return float(shadow_size)
				"shadow_quality":
					return float(shadow_quality)
				"shadow_distance":
					return shadow_distance
				"texture_quality":
					return float(texture_quality)
		SECTION_AUDIO:
			match key:
				"music_volume":
					return music_volume
				"sfx_volume":
					return sfx_volume
				"ui_volume":
					return ui_volume
				"voice_volume":
					return voice_volume
				"ambient_volume":
					return ambient_volume
				"mute":
					return float(mute)
		SECTION_GENERAL:
			match key:
				"language":
					return float(language)
	return 0.0


## Applique une valeur bornée et renvoie la valeur effectivement retenue.
static func set_setting(section: String, key: String, value: float) -> float:
	if setting_def(section, key).is_empty():
		return 0.0
	_set_raw(section, key, value)
	return get_setting(section, key)


static func format_control(key: String, value: float) -> String:
	var def := control_def(key)
	if str(def.get("format", "raw")) == "mult":
		return "×%.2f" % value
	return "%.2f" % value


static func format_setting(section: String, key: String, value: float) -> String:
	var def := setting_def(section, key)
	if def.is_empty():
		return ""
	if str(def.get("kind", "float")) == "choice":
		var choices: Array = def.get("choices", [])
		if choices.is_empty():
			return str(roundi(value))
		var idx := clampi(roundi(value), 0, choices.size() - 1)
		return str(TranslationServer.translate(str(choices[idx])))
	match str(def.get("format", "raw")):
		"mult":
			return "×%.2f" % value
		"percent":
			return "%d %%" % roundi(value * 100.0)
		"meters":
			return "%d m" % roundi(value)
	return "%.2f" % value


## Applique les réglages d'affichage au viewport racine, aux ombres directionnelles
## et (hors headless) au mode de fenêtre. Compatible gl_compatibility.
static func apply_display() -> void:
	var tree := Engine.get_main_loop() as SceneTree
	var vp: Viewport = null
	if tree != null:
		vp = tree.root
	if vp != null:
		vp.scaling_3d_scale = render_scale_3d
		vp.msaa_3d = msaa_3d
		vp.anisotropic_filtering_level = anisotropic_filtering
		vp.texture_mipmap_bias = float(TEXTURE_QUALITY_BIAS[clampi(texture_quality, 0, 2)])
	ProjectSettings.set_setting("rendering/textures/default_filters/anisotropic_filtering_level", anisotropic_filtering)
	ProjectSettings.set_setting("rendering/textures/default_filters/texture_mipmap_bias",
		float(TEXTURE_QUALITY_BIAS[clampi(texture_quality, 0, 2)]))
	var shadow_px := int(SHADOW_SIZES[clampi(shadow_size, 0, SHADOW_SIZES.size() - 1)])
	ProjectSettings.set_setting("rendering/lights_and_shadows/directional_shadow/size", shadow_px)
	ProjectSettings.set_setting("rendering/lights_and_shadows/directional_shadow/soft_shadow_filter_quality", shadow_quality)
	if tree != null:
		for node in tree.root.find_children("*", "DirectionalLight3D", true, false):
			var light := node as DirectionalLight3D
			if light != null:
				light.directional_shadow_max_distance = shadow_distance
	if DisplayServer.get_name() != "headless":
		RenderingServer.directional_shadow_atlas_set_size(shadow_px, true)
		if _applied_window_mode != window_mode:
			_applied_window_mode = window_mode
			if window_mode == FULLSCREEN:
				DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
			else:
				DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)


## Applique les volumes par bus et la coupure générale via AudioServer.
static func apply_audio() -> void:
	for def_v in AUDIO:
		var def: Dictionary = def_v
		if not def.has("bus"):
			continue
		var idx := AudioServer.get_bus_index(str(def["bus"]))
		if idx < 0:
			continue
		var vol := get_setting(SECTION_AUDIO, str(def["key"]))
		AudioServer.set_bus_volume_db(idx, linear_to_db(maxf(vol, 0.0001)))
	var master := AudioServer.get_bus_index("Master")
	if master >= 0:
		AudioServer.set_bus_mute(master, mute != 0)


## Code locale actif ("en" par défaut, "fr" si le français est choisi).
static func language_locale() -> String:
	return str(LOCALES[clampi(language, 0, LOCALES.size() - 1)])


## Applique la langue choisie à TranslationServer (EN par défaut au boot).
static func apply_language() -> String:
	var loc := language_locale()
	TranslationServer.set_locale(loc)
	return loc


static func _load_section(cfg: ConfigFile, err: Error, section: String) -> void:
	for def_v in section_defs(section):
		var def: Dictionary = def_v
		var key := str(def["key"])
		var value := float(def["default"])
		if err == OK:
			var raw: Variant = cfg.get_value(section, key, def["default"])
			if raw is float or raw is int:
				value = float(raw)
		_set_raw(section, key, value)


static func _set_control_raw(key: String, value: float) -> void:
	_set_raw(SECTION_CONTROLS, key, value)


static func _set_raw(section: String, key: String, value: float) -> void:
	var def := setting_def(section, key)
	if def.is_empty():
		return
	if is_nan(value) or is_inf(value):
		value = float(def["default"])
	if str(def.get("kind", "float")) == "choice":
		var choices: Array = def.get("choices", [])
		var max_idx := maxi(choices.size() - 1, 0)
		var idx := clampi(roundi(value), 0, max_idx)
		match key:
			"window_mode":
				window_mode = idx
			"msaa_3d":
				msaa_3d = idx
			"anisotropic_filtering":
				anisotropic_filtering = idx
			"shadow_size":
				shadow_size = idx
			"shadow_quality":
				shadow_quality = idx
			"texture_quality":
				texture_quality = idx
			"mute":
				mute = idx
			"language":
				language = idx
		return
	value = clampf(value, float(def["min"]), float(def["max"]))
	match key:
		"mouse_sensitivity":
			mouse_sensitivity = value
		"pad_look_sensitivity":
			pad_look_sensitivity = value
		"pad_look_deadzone":
			pad_look_deadzone = value
		"pad_move_deadzone":
			pad_move_deadzone = value
		"render_scale_3d":
			render_scale_3d = value
		"shadow_distance":
			shadow_distance = value
		"music_volume":
			music_volume = value
		"sfx_volume":
			sfx_volume = value
		"ui_volume":
			ui_volume = value
		"voice_volume":
			voice_volume = value
		"ambient_volume":
			ambient_volume = value
