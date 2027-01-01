class_name GameSettings
extends RefCounted
## Données de gameplay (godot/data/gameplay.json, weapons.json, audio.json)
## chargées par GameData, + entrées, arène d'entraînement Sable et constantes manette.
## Cible du portage : Battle Royale solo (60 bots) et Duo (25 binômes).

# ---------------------------------------------------------------------------
# Données de gameplay — chargées depuis godot/data/gameplay.json (GameData)
# Cible : Battle Royale solo (60 bots) et Duo (25 binômes). Les constantes
# 4v4 abandonnées (rounds, économie de manche, bombe, team_size) sont retirées.
# ---------------------------------------------------------------------------
static var GAME: Dictionary = GameData.gameplay().get("game", {})
static var DROP_CONFIG: Dictionary = GameData.gameplay().get("drop", {})
static var ZONE_CONFIG: Dictionary = GameData.gameplay().get("zone", {})
static var PLAYER_MAX_HEALTH: float = float(GameData.gameplay().get("player_max_health", 100.0))
static var VIEW_FOV: float = float(GameData.gameplay().get("view_fov", 72.0))
## Carte demandée par le lobby pour le prochain chargement (loading.tscn) :
## "training" (terrain d'entraînement, défaut) ou "sable" (Sable II, item 46).
static var pending_map_id := "training"

# Manette — constantes de visée / déplacement (js/core/gamepad.js, DuskdropGame.js)
const GP_LOOK_SENS := 2.2
const GP_LOOK_DEADZONE := 0.12
const GP_LOOK_EXPONENT := 1.5
const GP_MOVE_DEADZONE := 0.14
const GP_MOVE_EXPONENT := 1.15
const GP_SPRINT_THRESHOLD := 0.72
const GP_WALK_MAX := 0.48

# ---------------------------------------------------------------------------
# Armes — chargées depuis godot/data/weapons.json + godot/data/audio.json.
# API inchangée : GameSettings.weapons() renvoie les dictionnaires complets
# (statistiques, modèle res://, chemins de sons résolus, Color).
# ---------------------------------------------------------------------------
static func weapons() -> Dictionary:
	return GameData.weapons()


static func weapon_ids() -> Array[String]:
	return GameData.weapon_ids()


## Chemin du son silencieux correspondant à l'arme ("" si non disponible).
static func silenced_sound_for(w: Dictionary) -> String:
	return GameData.silenced_sound_for(w)


# ---------------------------------------------------------------------------
# Terrain d'entraînement Sable II (Operation Sand II en anglais) : générateur
# compact de js/world/map/arenas.js (ARENA_CONFIGS.sable) — base FPS avant la
# grande carte Battle Royale (1 000–1 200 m, item 46).
# ---------------------------------------------------------------------------
const SABLE_ARENA := {
	"id": "sable",
	"name": "Sable II — Terrain d'entraînement",
	"size": 96.0,
	"ring_width": 6.0,
	"seed": 11,
	"ground": "sandGround",
	"road_mat": "asphalt",
	"wall_mat": "wallSandstone",
	"wall_h": 6.0,
	"lanes_x": [-30.0, -10.0, 10.0, 30.0],
	"lanes_z": [-30.0, -10.0, 10.0, 30.0],
	"street_w": 3.6,
	"door_w": 2.2,
	"walls": ["wallSandstone", "wallPlaster", "wallAccent"],
	"heights": [4.0, 4.6, 5.2],
	"site_a": [3, 2],
	"site_b": [1, 2],
	"site_names": ["Site A — Souk", "Site B — Atelier"],
	"site_wall": "wallAccent",
	"site_h": 4.4,
	"site_door_w": 2.8,
	"site_radius": 4.8,
	"crate_mat": "crate",
	"doors": {
		"1,1": "ns",
		"2,1": "ew",
		"2,3": "ew",
		"1,3": "ns",
		"2,2": "ns",
		"0,2": "e",
		"4,2": "w",
		"0,0": "ne",
		"4,4": "sw",
		"2,0": "n",
		"2,4": "s",
	},
	"buy_stations": [[-20.0, 46.8, 0.0], [20.0, -46.8, 3.141592653589793]],
}

# Correspondance touche physique (indépendante de la disposition clavier :
# les touches AZERTY Z/Q/S/D correspondent aux codes physiques W/A/S/D).
const KEY_BINDINGS := {
	"move_forward": [KEY_W, KEY_UP],
	"move_back": [KEY_S, KEY_DOWN],
	"move_left": [KEY_A, KEY_LEFT],
	"move_right": [KEY_D, KEY_RIGHT],
	"sprint": [KEY_SHIFT],
	"jump": [KEY_SPACE],
	"crouch": [KEY_C, KEY_CTRL],
	"tactical_walk": [KEY_ALT],
	"reload": [KEY_R],
	"interact": [KEY_F],
	"throw_grenade": [KEY_G],
	"throw_tactical": [KEY_H],
	"scoreboard": [KEY_TAB],
	"tactical_map": [KEY_M],
	"weapon_1": [KEY_1],
	"weapon_2": [KEY_2],
	"pause": [KEY_ESCAPE],
}

const MOUSE_BINDINGS := {
	"shoot": MOUSE_BUTTON_LEFT,
	"aim": MOUSE_BUTTON_RIGHT,
}

# Manette — mapping standard Xbox / PlayStation / générique (js/core/gamepad.js).
# "crouch_pad" est un basculement (B), distinct du maintien clavier "crouch".
const PAD_BUTTON_BINDINGS := {
	"jump": [JOY_BUTTON_A],
	"crouch_pad": [JOY_BUTTON_B],
	"reload": [JOY_BUTTON_DPAD_DOWN],
	"interact": [JOY_BUTTON_X],
	"tactical_sprint": [JOY_BUTTON_LEFT_STICK],
	"scoreboard": [JOY_BUTTON_BACK],
	"tactical_map": [JOY_BUTTON_RIGHT_STICK],
	"weapon_1": [JOY_BUTTON_DPAD_UP],
	"weapon_2": [JOY_BUTTON_DPAD_RIGHT],
	"throw_grenade": [JOY_BUTTON_RIGHT_SHOULDER],
	"throw_tactical": [JOY_BUTTON_DPAD_LEFT],
	"weapon_next": [JOY_BUTTON_Y],
	"weapon_prev": [JOY_BUTTON_LEFT_SHOULDER],
	"pause": [JOY_BUTTON_START],
}

# Gâchettes analogiques lues comme actions (RT = tirer, LT = viser).
const PAD_AXIS_BINDINGS := {
	"shoot": JOY_AXIS_TRIGGER_RIGHT,
	"aim": JOY_AXIS_TRIGGER_LEFT,
}

# Seuils de déclenchement des gâchettes (0,28 / 0,2 côté web).
const PAD_ACTION_DEADZONES := {
	"shoot": 0.28,
	"aim": 0.2,
}


static func register_inputs() -> void:
	for action in KEY_BINDINGS:
		_bind_keys(action, KEY_BINDINGS[action])
	for action in MOUSE_BINDINGS:
		_bind_mouse(action, MOUSE_BINDINGS[action])
	for action in PAD_BUTTON_BINDINGS:
		_bind_pad_buttons(action, PAD_BUTTON_BINDINGS[action])
	for action in PAD_AXIS_BINDINGS:
		_bind_pad_axis(action, PAD_AXIS_BINDINGS[action])
	for action in PAD_ACTION_DEADZONES:
		InputMap.action_set_deadzone(action, PAD_ACTION_DEADZONES[action])
	# Gâchettes LT / RT : changement d'onglet dans le lobby (menus).
	_bind_pad_axis("menu_tab_prev", JOY_AXIS_TRIGGER_LEFT, 1.0)
	_bind_pad_axis("menu_tab_next", JOY_AXIS_TRIGGER_RIGHT, 1.0)
	InputMap.action_set_deadzone("menu_tab_prev", 0.2)
	InputMap.action_set_deadzone("menu_tab_next", 0.2)
	_bind_ui_pad()


# Navigation de tous les menus à la manette : Godot ne mappe ni A/B sur
# ui_accept/ui_cancel, ni les directions sur les manettes autres que la n° 0.
# On ajoute donc des liaisons « toutes manettes » (device = -1).
static func _bind_ui_pad() -> void:
	_bind_pad_buttons("ui_accept", [JOY_BUTTON_A])
	_bind_pad_buttons("ui_cancel", [JOY_BUTTON_B])
	_bind_pad_buttons("ui_up", [JOY_BUTTON_DPAD_UP])
	_bind_pad_buttons("ui_down", [JOY_BUTTON_DPAD_DOWN])
	_bind_pad_buttons("ui_left", [JOY_BUTTON_DPAD_LEFT])
	_bind_pad_buttons("ui_right", [JOY_BUTTON_DPAD_RIGHT])
	_bind_pad_axis("ui_up", JOY_AXIS_LEFT_Y, -1.0)
	_bind_pad_axis("ui_down", JOY_AXIS_LEFT_Y, 1.0)
	_bind_pad_axis("ui_left", JOY_AXIS_LEFT_X, -1.0)
	_bind_pad_axis("ui_right", JOY_AXIS_LEFT_X, 1.0)


static func _bind_keys(action: String, keys: Array) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	if not InputMap.action_get_events(action).is_empty():
		return
	for key in keys:
		var ev := InputEventKey.new()
		ev.physical_keycode = key
		InputMap.action_add_event(action, ev)


static func _bind_mouse(action: String, button: int) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	if not InputMap.action_get_events(action).is_empty():
		return
	var ev := InputEventMouseButton.new()
	ev.button_index = button
	InputMap.action_add_event(action, ev)


static func _bind_pad_buttons(action: String, buttons: Array) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var existing := InputMap.action_get_events(action)
	for button in buttons:
		var found := false
		for ev in existing:
			if ev is InputEventJoypadButton:
				var jb := ev as InputEventJoypadButton
				if int(jb.button_index) == int(button) and jb.device == -1:
					found = true
					break
		if found:
			continue
		var jev := InputEventJoypadButton.new()
		jev.device = -1 # toutes les manettes
		jev.button_index = int(button)
		jev.pressed = true
		InputMap.action_add_event(action, jev)


static func _bind_pad_axis(action: String, axis: int, axis_value: float = 1.0) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var existing := InputMap.action_get_events(action)
	for ev in existing:
		if ev is InputEventJoypadMotion:
			var jm := ev as InputEventJoypadMotion
			if jm.axis == axis and jm.device == -1 \
					and ((jm.axis_value >= 0.0) == (axis_value >= 0.0)):
				return
	var jev := InputEventJoypadMotion.new()
	jev.device = -1 # toutes les manettes
	jev.axis = axis
	jev.axis_value = axis_value
	InputMap.action_add_event(action, jev)
