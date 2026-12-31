class_name UserSettings
extends RefCounted
## Réglages utilisateur persistants (user://settings.cfg, section [controls]).
## Écran : SettingsPanel (pause de l'arène d'entraînement ; le menu principal
## réutilisera le même panneau). Seuls les contrôles sont réglables pour l'instant :
## sensibilité souris, sensibilité manette et zones mortes des deux sticks.
## Les valeurs sont toujours bornées (min/max) à la lecture comme à l'écriture.

const DEFAULT_PATH := "user://settings.cfg"
const SECTION_CONTROLS := "controls"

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

## Table des réglages exposés à l'UI, dans l'ordre d'affichage.
## format : "mult" (×1.00) ou "raw" (0.12).
const CONTROLS := [
	{
		"key": "mouse_sensitivity",
		"label": "SENSIBILITÉ SOURIS",
		"min": MOUSE_SENS_MIN,
		"max": MOUSE_SENS_MAX,
		"step": MOUSE_SENS_STEP,
		"default": MOUSE_SENS_DEFAULT,
		"format": "mult",
	},
	{
		"key": "pad_look_sensitivity",
		"label": "SENSIBILITÉ MANETTE",
		"min": PAD_LOOK_SENS_MIN,
		"max": PAD_LOOK_SENS_MAX,
		"step": PAD_LOOK_SENS_STEP,
		"default": PAD_LOOK_SENS_DEFAULT,
		"format": "mult",
	},
	{
		"key": "pad_look_deadzone",
		"label": "ZONE MORTE STICK DROIT",
		"min": PAD_LOOK_DEADZONE_MIN,
		"max": PAD_LOOK_DEADZONE_MAX,
		"step": PAD_LOOK_DEADZONE_STEP,
		"default": PAD_LOOK_DEADZONE_DEFAULT,
		"format": "raw",
	},
	{
		"key": "pad_move_deadzone",
		"label": "ZONE MORTE STICK GAUCHE",
		"min": PAD_MOVE_DEADZONE_MIN,
		"max": PAD_MOVE_DEADZONE_MAX,
		"step": PAD_MOVE_DEADZONE_STEP,
		"default": PAD_MOVE_DEADZONE_DEFAULT,
		"format": "raw",
	},
]

static var mouse_sensitivity: float = MOUSE_SENS_DEFAULT
static var pad_look_sensitivity: float = PAD_LOOK_SENS_DEFAULT
static var pad_look_deadzone: float = PAD_LOOK_DEADZONE_DEFAULT
static var pad_move_deadzone: float = PAD_MOVE_DEADZONE_DEFAULT
static var settings_path := DEFAULT_PATH
static var _loaded := false


## Charge les réglages depuis `path` (par défaut le fichier actif). Fichier absent,
## illisible ou corrompu → valeurs par défaut ; valeurs hors bornes → bornées.
static func load_settings(path: String = "") -> void:
	if path != "":
		settings_path = path
	_loaded = true
	var cfg := ConfigFile.new()
	var err := cfg.load(settings_path)
	for def in CONTROLS:
		var key := str(def["key"])
		var value := float(def["default"])
		if err == OK:
			var raw: Variant = cfg.get_value(SECTION_CONTROLS, key, def["default"])
			if raw is float or raw is int:
				value = float(raw)
		_set_control_raw(key, value)


## Charge une seule fois depuis le fichier actif (au démarrage ou à l'ouverture d'un écran).
static func ensure_loaded() -> void:
	if not _loaded:
		load_settings()


## Écrit les réglages actuels dans le fichier actif (ou `path` si fourni).
static func save_settings(path: String = "") -> Error:
	if path != "":
		settings_path = path
	var cfg := ConfigFile.new()
	for def in CONTROLS:
		var key := str(def["key"])
		cfg.set_value(SECTION_CONTROLS, key, get_control(key))
	return cfg.save(settings_path)


## Remet les contrôles à leurs valeurs par défaut (sans écrire le fichier).
static func reset_controls() -> void:
	for def in CONTROLS:
		_set_control_raw(str(def["key"]), float(def["default"]))


## Définition (libellé, bornes, pas, défaut, format) d'un réglage.
static func control_def(key: String) -> Dictionary:
	for def in CONTROLS:
		if str(def["key"]) == key:
			return def
	return {}


static func get_control(key: String) -> float:
	match key:
		"mouse_sensitivity":
			return mouse_sensitivity
		"pad_look_sensitivity":
			return pad_look_sensitivity
		"pad_look_deadzone":
			return pad_look_deadzone
		"pad_move_deadzone":
			return pad_move_deadzone
	return 0.0


## Applique une valeur bornée et renvoie la valeur effectivement retenue.
static func set_control(key: String, value: float) -> float:
	if control_def(key).is_empty():
		return 0.0
	_set_control_raw(key, value)
	return get_control(key)


static func format_control(key: String, value: float) -> String:
	var def := control_def(key)
	if str(def.get("format", "raw")) == "mult":
		return "×%.2f" % value
	return "%.2f" % value


static func _set_control_raw(key: String, value: float) -> void:
	var def := control_def(key)
	if def.is_empty():
		return
	if is_nan(value) or is_inf(value):
		value = float(def["default"])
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
