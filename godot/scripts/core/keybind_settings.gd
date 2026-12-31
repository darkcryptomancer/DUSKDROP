class_name KeybindSettings
extends RefCounted
## Reconfiguration clavier / souris / manette (item 7) — persistée dans
## user://settings.cfg, section [keybinds].
## Chaque action remappable possède un emplacement « kb » (touche ou bouton de
## souris, InputEventKey avec physical_keycode / InputEventMouseButton) et/ou
## un emplacement « pad » (InputEventJoypadButton / InputEventJoypadMotion,
## device = -1 toutes manettes). La capture remplace l'emplacement de la famille
## de l'événement reçu, détecte les conflits avec les autres actions et réécrit
## l'InputMap via erase_events() / add_event(). L'action "reset" restaure les
## liaisons par défaut de GameSettings. Les actions ui_* restent fixes.
## API principale :
##   load_from_cfg(cfg) / write_to_cfg(cfg) / apply_all() / reset_defaults()
##   try_bind(action, family, event) -> { ok, error?, conflict?, desc? }
##   binding_text(action) / event_label(desc) / action_def(action)

const SECTION := "keybinds"

const ACTIONS := [
	{"action": "move_forward", "label": "BIND_MOVE_FORWARD", "kb": true, "pad": false},
	{"action": "move_back", "label": "BIND_MOVE_BACK", "kb": true, "pad": false},
	{"action": "move_left", "label": "BIND_MOVE_LEFT", "kb": true, "pad": false},
	{"action": "move_right", "label": "BIND_MOVE_RIGHT", "kb": true, "pad": false},
	{"action": "sprint", "label": "BIND_SPRINT", "kb": true, "pad": false},
	{"action": "tactical_sprint", "label": "BIND_TACTICAL_SPRINT", "kb": false, "pad": true},
	{"action": "tactical_walk", "label": "BIND_TACTICAL_WALK", "kb": true, "pad": false},
	{"action": "crouch", "label": "BIND_CROUCH", "kb": true, "pad": false},
	{"action": "crouch_pad", "label": "BIND_CROUCH_PAD", "kb": false, "pad": true},
	{"action": "jump", "label": "BIND_JUMP", "kb": true, "pad": true},
	{"action": "shoot", "label": "BIND_SHOOT", "kb": true, "pad": true},
	{"action": "aim", "label": "BIND_AIM", "kb": true, "pad": true},
	{"action": "reload", "label": "BIND_RELOAD", "kb": true, "pad": true},
	{"action": "interact", "label": "BIND_INTERACT", "kb": true, "pad": true},
	{"action": "throw_grenade", "label": "BIND_THROW_GRENADE", "kb": true, "pad": true},
	{"action": "throw_tactical", "label": "BIND_THROW_TACTICAL", "kb": true, "pad": true},
	{"action": "weapon_1", "label": "BIND_WEAPON_1", "kb": true, "pad": true},
	{"action": "weapon_2", "label": "BIND_WEAPON_2", "kb": true, "pad": true},
	{"action": "weapon_next", "label": "BIND_WEAPON_NEXT", "kb": false, "pad": true},
	{"action": "weapon_prev", "label": "BIND_WEAPON_PREV", "kb": false, "pad": true},
	{"action": "scoreboard", "label": "BIND_SCOREBOARD", "kb": true, "pad": true},
	{"action": "tactical_map", "label": "BIND_TACTICAL_MAP", "kb": true, "pad": true},
	{"action": "pause", "label": "BIND_PAUSE", "kb": true, "pad": true},
]

## Surcharges chargées depuis settings.cfg : action → Array de descripteurs d'événements.
static var _overrides: Dictionary = {}


static func action_def(action: String) -> Dictionary:
	for def_v in ACTIONS:
		var def: Dictionary = def_v
		if str(def["action"]) == action:
			return def
	return {}


static func has_custom(action: String) -> bool:
	return _overrides.has(action)


## Efface les surcharges en mémoire (sans toucher à l'InputMap).
static func clear_overrides() -> void:
	_overrides.clear()


# ---------------------------------------------------------------------------
# Persistance [keybinds] dans user://settings.cfg
# ---------------------------------------------------------------------------
static func load_from_cfg(cfg: ConfigFile) -> void:
	_overrides.clear()
	for def_v in ACTIONS:
		var action := str((def_v as Dictionary)["action"])
		var raw: Variant = cfg.get_value(SECTION, action, [])
		if raw is Array:
			var descs := _normalize_descriptors(raw as Array)
			if not descs.is_empty():
				_overrides[action] = descs


static func write_to_cfg(cfg: ConfigFile) -> void:
	for def_v in ACTIONS:
		var action := str((def_v as Dictionary)["action"])
		if _overrides.has(action):
			cfg.set_value(SECTION, action, (_overrides[action] as Array).duplicate(true))


# ---------------------------------------------------------------------------
# Application à l'InputMap
# ---------------------------------------------------------------------------
## Applique toutes les liaisons (surcharges ou défauts) aux actions remappables.
## Les actions ui_* ne sont jamais modifiées.
static func apply_all() -> void:
	for def_v in ACTIONS:
		var action := str((def_v as Dictionary)["action"])
		_apply_action(action, descriptors_to_events(current_descriptors(action)))


## Restaure les liaisons par défaut (InputMap + surcharges effacées).
static func reset_defaults() -> void:
	_overrides.clear()
	apply_all()


## Réinitialise une seule action à ses valeurs par défaut.
static func reset_action(action: String) -> void:
	if action_def(action).is_empty():
		return
	_overrides.erase(action)
	_apply_action(action, descriptors_to_events(events_to_descriptors(defaults_for(action))))


## Tente de lier `event` à l'action dans l'emplacement `family` ("kb" ou "pad").
## Renvoie { "ok": true, "action", "desc" } ou
## { "ok": false, "error": "unknown"|"unsupported"|"invalid"|"conflict", "conflict": action }.
static func try_bind(action: String, family: String, event: InputEvent) -> Dictionary:
	var def := action_def(action)
	if def.is_empty():
		return {"ok": false, "error": "unknown"}
	if family != "kb" and family != "pad":
		return {"ok": false, "error": "invalid"}
	var supported := bool(def.get("kb" if family == "kb" else "pad", false))
	if not supported:
		return {"ok": false, "error": "unsupported"}
	var desc := descriptor_from_event(event)
	if desc.is_empty() or _family_of_desc(desc) != family:
		return {"ok": false, "error": "invalid"}
	# Détection de conflits avec les autres actions (remappables).
	for other_v in ACTIONS:
		var other := str((other_v as Dictionary)["action"])
		if other == action:
			continue
		for od_v in current_descriptors(other):
			if _same_binding(desc, od_v as Dictionary):
				return {"ok": false, "error": "conflict", "conflict": other}
	# Remplace uniquement l'emplacement de la famille capturée, conserve l'autre.
	var new_list: Array = []
	for d_v in current_descriptors(action):
		var d: Dictionary = d_v
		if _family_of_desc(d) != family:
			new_list.append(d)
	new_list.append(desc)
	_overrides[action] = new_list
	_apply_action(action, descriptors_to_events(new_list))
	return {"ok": true, "action": action, "desc": desc}


# ---------------------------------------------------------------------------
# Défauts / événements / descripteurs
# ---------------------------------------------------------------------------
static func defaults_for(action: String) -> Array:
	var out: Array = []
	if GameSettings.KEY_BINDINGS.has(action):
		for key in GameSettings.KEY_BINDINGS[action]:
			var ev := InputEventKey.new()
			ev.physical_keycode = int(key)
			ev.pressed = true
			out.append(ev)
	if GameSettings.MOUSE_BINDINGS.has(action):
		var mev := InputEventMouseButton.new()
		mev.button_index = int(GameSettings.MOUSE_BINDINGS[action])
		mev.pressed = true
		out.append(mev)
	if GameSettings.PAD_BUTTON_BINDINGS.has(action):
		for btn in GameSettings.PAD_BUTTON_BINDINGS[action]:
			var jev := InputEventJoypadButton.new()
			jev.device = -1
			jev.button_index = int(btn)
			jev.pressed = true
			out.append(jev)
	if GameSettings.PAD_AXIS_BINDINGS.has(action):
		var aev := InputEventJoypadMotion.new()
		aev.device = -1
		aev.axis = int(GameSettings.PAD_AXIS_BINDINGS[action])
		aev.axis_value = 1.0
		out.append(aev)
	return out


## Descripteurs courants d'une action (surcharge sinon défauts).
static func current_descriptors(action: String) -> Array:
	if _overrides.has(action):
		return (_overrides[action] as Array).duplicate(true)
	return events_to_descriptors(defaults_for(action))


## Convertit un événement capturé en descripteur sérialisable ({} si non géré).
static func descriptor_from_event(event: InputEvent) -> Dictionary:
	if event is InputEventKey:
		var k := event as InputEventKey
		if not k.pressed or k.echo:
			return {}
		var code := int(k.physical_keycode)
		if code == 0:
			code = int(k.keycode)
		if code == 0:
			return {}
		return {"type": "key", "physical_keycode": code}
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if not mb.pressed:
			return {}
		return {"type": "mouse", "button": int(mb.button_index)}
	if event is InputEventJoypadButton:
		var jb := event as InputEventJoypadButton
		if not jb.pressed:
			return {}
		return {"type": "pad_button", "button": int(jb.button_index)}
	if event is InputEventJoypadMotion:
		var jm := event as InputEventJoypadMotion
		if absf(jm.axis_value) < 0.5:
			return {}
		return {"type": "pad_axis", "axis": int(jm.axis), "value": 1 if jm.axis_value > 0.0 else -1}
	return {}


static func events_to_descriptors(events: Array) -> Array:
	var out: Array = []
	for ev_v in events:
		if ev_v is InputEvent:
			var d := descriptor_from_event(ev_v as InputEvent)
			if not d.is_empty():
				out.append(d)
	return out


static func descriptors_to_events(descs: Array) -> Array:
	var out: Array = []
	for d_v in descs:
		if not (d_v is Dictionary):
			continue
		var d: Dictionary = d_v
		match str(d.get("type", "")):
			"key":
				var ev := InputEventKey.new()
				ev.physical_keycode = int(d.get("physical_keycode", 0))
				ev.pressed = true
				out.append(ev)
			"mouse":
				var mev := InputEventMouseButton.new()
				mev.button_index = int(d.get("button", 0))
				mev.pressed = true
				out.append(mev)
			"pad_button":
				var jev := InputEventJoypadButton.new()
				jev.device = -1
				jev.button_index = int(d.get("button", 0))
				jev.pressed = true
				out.append(jev)
			"pad_axis":
				var aev := InputEventJoypadMotion.new()
				aev.device = -1
				aev.axis = int(d.get("axis", 0))
				aev.axis_value = 1.0 if int(d.get("value", 1)) >= 0 else -1.0
				out.append(aev)
	return out


static func _normalize_descriptors(raw: Array) -> Array:
	var out: Array = []
	for item_v in raw:
		if not (item_v is Dictionary):
			continue
		var item: Dictionary = item_v
		var t := str(item.get("type", ""))
		match t:
			"key":
				var code := int(item.get("physical_keycode", 0))
				if code != 0:
					out.append({"type": "key", "physical_keycode": code})
			"mouse":
				out.append({"type": "mouse", "button": int(item.get("button", 0))})
			"pad_button":
				out.append({"type": "pad_button", "button": int(item.get("button", 0))})
			"pad_axis":
				out.append({
					"type": "pad_axis",
					"axis": int(item.get("axis", 0)),
					"value": 1 if int(item.get("value", 1)) >= 0 else -1,
				})
	return out


static func _apply_action(action: String, events: Array) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	InputMap.action_erase_events(action)
	for ev_v in events:
		if ev_v is InputEvent:
			InputMap.action_add_event(action, ev_v as InputEvent)


static func _family_of_desc(d: Dictionary) -> String:
	var t := str(d.get("type", ""))
	if t == "key" or t == "mouse":
		return "kb"
	if t == "pad_button" or t == "pad_axis":
		return "pad"
	return ""


static func _same_binding(a: Dictionary, b: Dictionary) -> bool:
	var ta := str(a.get("type", ""))
	if ta != str(b.get("type", "")):
		return false
	match ta:
		"key":
			return int(a.get("physical_keycode", 0)) == int(b.get("physical_keycode", 0))
		"mouse":
			return int(a.get("button", 0)) == int(b.get("button", 0))
		"pad_button":
			return int(a.get("button", 0)) == int(b.get("button", 0))
		"pad_axis":
			return int(a.get("axis", 0)) == int(b.get("axis", 0)) \
				and signi(int(a.get("value", 1))) == signi(int(b.get("value", 1)))
	return false


# ---------------------------------------------------------------------------
# Affichage lisible
# ---------------------------------------------------------------------------
static func binding_text(action: String) -> String:
	var parts: Array[String] = []
	for d_v in current_descriptors(action):
		var lbl := event_label(d_v as Dictionary)
		if lbl != "":
			parts.append(lbl)
	if parts.is_empty():
		return "—"
	return "  ·  ".join(parts)


static func event_label(desc: Dictionary) -> String:
	var t := str(desc.get("type", ""))
	match t:
		"key":
			var code := int(desc.get("physical_keycode", 0))
			var s := OS.get_keycode_string(code)
			return s if s != "" else ("Key %d" % code)
		"mouse":
			match int(desc.get("button", 0)):
				MOUSE_BUTTON_LEFT:
					return _tr("BIND_MOUSE_LEFT")
				MOUSE_BUTTON_RIGHT:
					return _tr("BIND_MOUSE_RIGHT")
				MOUSE_BUTTON_MIDDLE:
					return _tr("BIND_MOUSE_MIDDLE")
				_:
					return _tr("BIND_MOUSE_OTHER") % int(desc.get("button", 0))
		"pad_button":
			return _pad_button_label(int(desc.get("button", 0)))
		"pad_axis":
			return _pad_axis_label(int(desc.get("axis", 0)), int(desc.get("value", 1)))
	return ""


static func _tr(key: String) -> String:
	return str(TranslationServer.translate(key))


static func _pad_button_label(button: int) -> String:
	match button:
		JOY_BUTTON_A: return "A"
		JOY_BUTTON_B: return "B"
		JOY_BUTTON_X: return "X"
		JOY_BUTTON_Y: return "Y"
		JOY_BUTTON_BACK: return _tr("BIND_PAD_BACK")
		JOY_BUTTON_START: return _tr("BIND_PAD_START")
		JOY_BUTTON_LEFT_STICK: return "L3"
		JOY_BUTTON_RIGHT_STICK: return "R3"
		JOY_BUTTON_LEFT_SHOULDER: return "LB"
		JOY_BUTTON_RIGHT_SHOULDER: return "RB"
		JOY_BUTTON_DPAD_UP: return _tr("BIND_PAD_UP")
		JOY_BUTTON_DPAD_DOWN: return _tr("BIND_PAD_DOWN")
		JOY_BUTTON_DPAD_LEFT: return _tr("BIND_PAD_LEFT")
		JOY_BUTTON_DPAD_RIGHT: return _tr("BIND_PAD_RIGHT")
	return _tr("BIND_PAD_BUTTON") % button


static func _pad_axis_label(axis: int, value: int) -> String:
	match axis:
		JOY_AXIS_TRIGGER_RIGHT: return "RT"
		JOY_AXIS_TRIGGER_LEFT: return "LT"
		JOY_AXIS_LEFT_X: return _tr("BIND_PAD_LX_NEG" if value < 0 else "BIND_PAD_LX_POS")
		JOY_AXIS_LEFT_Y: return _tr("BIND_PAD_LY_NEG" if value < 0 else "BIND_PAD_LY_POS")
		JOY_AXIS_RIGHT_X: return _tr("BIND_PAD_RX_NEG" if value < 0 else "BIND_PAD_RX_POS")
		JOY_AXIS_RIGHT_Y: return _tr("BIND_PAD_RY_NEG" if value < 0 else "BIND_PAD_RY_POS")
	return _tr("BIND_PAD_AXIS") % axis
