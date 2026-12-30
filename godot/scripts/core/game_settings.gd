class_name GameSettings
extends RefCounted
## Constantes de gameplay — portage de js/core/config/gameplay.js,
## js/core/config/weapons.js et js/world/map/arenas.js (terrain d'entraînement Sable).
## Cible du portage : Battle Royale solo (30 bots) et Duo (15 binômes).

# ---------------------------------------------------------------------------
# GAME_CONFIG (js/core/config/gameplay.js)
# ---------------------------------------------------------------------------
const GAME := {
	"max_rounds": 9,
	"rounds_to_win": 5,
	"buy_time": 20.0,
	"round_time": 150.0,
	"bomb_timer": 35.0,
	"plant_time": 3.0,
	"defuse_time": 4.5,
	"plate_time": 1.0,
	"post_round_time": 4.0,
	"start_money": 800,
	"br_start_money": 3000,
	"loadout_drop_cost": 2500,
	"buyback_cost": 2000,
	"max_money": 16000,
	"win_reward": 3250,
	"loss_reward_base": 1900,
	"loss_reward_step": 500,
	"plant_reward": 300,
	"defuse_reward": 300,
	"team_size": 4,
	"br_bot_count": 30,
	"duo_teams": 15,
	"br_calm_time": 30.0,
	"kill_cam_time": 4.0,
	"player_eye_height": 1.65,
	"player_crouch_eye_height": 1.12,
	"player_radius": 0.42,
	"player_height": 1.82,
	"gravity": 22.0,
	"jump_velocity": 7.6,
	"fall_safe_speed": 12.0,
	"fall_lethal_speed": 25.0,
	"fall_damage_per_speed": 5.5,
	"run_speed": 7.3,
	"tactical_walk_speed": 3.6,
	"sprint_speed": 9.6,
	"tactical_sprint_speed": 11.8,
	"slide_duration": 0.9,
	"slide_speed_mult": 1.28,
	"slide_min_speed": 3.0,
	"slide_cooldown": 1.6,
	"slide_bot_cooldown": 6.5,
	"slide_camera_roll": 0.05,
	"tac_sprint_duration": 5.0,
	"tac_sprint_recharge": 0.6,
	"tac_sprint_min": 1.0,
	"tac_sprint_player_restart": 1.2,
	"tac_sprint_bot_restart": 2.5,
	"tac_sprint_bot_speed_mult": 1.34,
	"crouch_speed": 3.1,
	"ladder_speed": 3.4,
	"health_regen_delay": 5.0,
	"health_regen_rate": 10.0,
}

# Largage en parachute (DROP_CONFIG de gameplay.js) — Battle Royale / Duo
const DROP_CONFIG := {
	"start_altitude": 190.0,
	"plane_speed": 42.0,
	"plane_half_span": 245.0,
	"plane_max_offset": 110.0,
	"auto_deploy_altitude": 38.0,
	"freefall_min_speed": 21.0,
	"freefall_max_speed": 58.0,
	"freefall_glide_speed": 19.0,
	"freefall_dive_glide": 7.0,
	"freefall_strafe": 9.0,
	"chute_fall_speed": 7.5,
	"chute_forward_speed": 13.0,
	"chute_strafe": 6.0,
	"manual_deploy_min_altitude": 4.0,
	"bot_descent_speed": 8.0,
}

# Zone de gaz qui se referme (ZONE_CONFIG de gameplay.js)
const ZONE_CONFIG := {
	"start_radius": 400.0,
	"bounds": {"min_x": -235.0, "max_x": 235.0, "min_z": -235.0, "max_z": 235.0},
	"phases": [
		{"wait": 50.0, "shrink": 32.0, "radius": 200.0, "dps": 2.0},
		{"wait": 38.0, "shrink": 28.0, "radius": 120.0, "dps": 4.0},
		{"wait": 30.0, "shrink": 24.0, "radius": 60.0, "dps": 7.0},
		{"wait": 24.0, "shrink": 18.0, "radius": 24.0, "dps": 12.0},
		{"wait": 18.0, "shrink": 14.0, "radius": 6.0, "dps": 20.0},
	],
}

const PLAYER_MAX_HEALTH := 100.0
const VIEW_FOV := 72.0

# Manette — constantes de visée / déplacement (js/core/gamepad.js, StrikeArenaGame.js)
const GP_LOOK_SENS := 2.2
const GP_LOOK_DEADZONE := 0.12
const GP_LOOK_EXPONENT := 1.5
const GP_MOVE_DEADZONE := 0.14
const GP_MOVE_EXPONENT := 1.15
const GP_SPRINT_THRESHOLD := 0.72
const GP_WALK_MAX := 0.48

# ---------------------------------------------------------------------------
# Arme de départ : M4A1 (GUN_BASES.rifle + surcharges du catalogue ar_m4a1)
# Modèle : q-guns50-assaultrifle-1.glb (pack Quaternius Guns50, CC0)
# ---------------------------------------------------------------------------
const WEAPON_M4A1 := {
	"id": "ar_m4a1",
	"name": "M4A1",
	"category": "rifle",
	"model": "res://assets/models/weapons/q-guns50-assaultrifle-1.glb",
	"shot_sound": "res://assets/sfx/M4A1_shot.ogg",
	"reload_sound": "res://assets/sfx/reload_rifle.ogg",
	"price": 3100,
	"damage": 33.0,
	"headshot_mult": 3.2,
	"fire_rate": 0.088,
	"mag_size": 30,
	"reserve_ammo": 90,
	"reload_time": 2.1,
	"range": 170.0,
	"ammo_type": "5.56 / 7.62",
	"ammo_color": Color("#c98a4a"),
	"auto": true,
	"move_speed_mult": 0.93,
	"recoil_pitch": 0.026,
	"recoil_yaw": 0.015,
	"base_spread": 0.005,
	"move_spread": 0.044,
	"ads_fov": 45.0,
}

# ---------------------------------------------------------------------------
# Terrain d'entraînement Sable : générateur compact de js/world/map/arenas.js
# (ARENA_CONFIGS.sable) — base FPS avant la grande carte Battle Royale 520 × 520 m.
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
	"scoreboard": [KEY_TAB],
	"tactical_map": [KEY_M],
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
	"reload": [JOY_BUTTON_X],
	"interact": [JOY_BUTTON_Y],
	"tactical_sprint": [JOY_BUTTON_LEFT_STICK],
	"scoreboard": [JOY_BUTTON_BACK],
	"tactical_map": [JOY_BUTTON_RIGHT_STICK],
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
