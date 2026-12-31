class_name ExplosivesData
extends RefCounted
## Registre des équipements létaux / tactiques (grenades et explosifs du pack
## Guns & Explosives, convertis en GLB dans assets/models/props/explosives/).
## Source unique pour le lobby (loadout), la boutique d'entraînement, le HUD
## et l'arène (lancer / pose / effets).

const MODEL_DIR := "res://assets/models/props/explosives/"

const LETHAL_IDS: Array[String] = [
	"he", "frag", "m24", "molotov", "nuclear", "mine", "claymore", "c4", "pipe_bomb",
]
const TACTICAL_IDS: Array[String] = ["flash", "smoke", "flare"]

const DEFS := {
	"he": {
		"slot": "lethal", "kind": "throw", "icon": "◉",
		"model": "res://assets/models/props/grenade.glb",
		"label_key": "LOADOUT_LETHAL_HE", "desc_key": "LOADOUT_LETHAL_HE_DESC",
		"short_key": "LOADOUT_LETHAL_HE_SHORT",
		"fuse": 2.1, "radius": 5.5, "cooldown": 0.85, "size": 0.17,
	},
	"frag": {
		"slot": "lethal", "kind": "throw", "icon": "✦",
		"model": MODEL_DIR + "frag_grenade.glb",
		"label_key": "LOADOUT_LETHAL_FRAG", "desc_key": "LOADOUT_LETHAL_FRAG_DESC",
		"short_key": "LOADOUT_LETHAL_FRAG_SHORT",
		"fuse": 2.0, "radius": 6.2, "cooldown": 0.9, "size": 0.18,
	},
	"m24": {
		"slot": "lethal", "kind": "throw", "icon": "◉",
		"model": MODEL_DIR + "m24_grenade.glb",
		"label_key": "LOADOUT_LETHAL_M24", "desc_key": "LOADOUT_LETHAL_M24_DESC",
		"short_key": "LOADOUT_LETHAL_M24_SHORT",
		"fuse": 2.6, "radius": 4.8, "cooldown": 0.85, "size": 0.30,
	},
	"molotov": {
		"slot": "lethal", "kind": "throw", "icon": "♨",
		"model": MODEL_DIR + "molotov.glb",
		"label_key": "LOADOUT_LETHAL_MOLOTOV", "desc_key": "LOADOUT_LETHAL_MOLOTOV_DESC",
		"short_key": "LOADOUT_LETHAL_MOLOTOV_SHORT",
		"fuse": 1.5, "radius": 2.9, "cooldown": 1.0, "size": 0.27,
		"fire_radius": 3.4, "fire_duration": 6.0,
	},
	"nuclear": {
		"slot": "lethal", "kind": "throw", "icon": "☢",
		"model": MODEL_DIR + "nuclear_bomb.glb",
		"label_key": "LOADOUT_LETHAL_NUCLEAR", "desc_key": "LOADOUT_LETHAL_NUCLEAR_DESC",
		"short_key": "LOADOUT_LETHAL_NUCLEAR_SHORT",
		"fuse": 4.2, "radius": 14.0, "cooldown": 3.0, "size": 1.25,
	},
	"mine": {
		"slot": "lethal", "kind": "place_proximity", "icon": "◈",
		"model": MODEL_DIR + "at_mine.glb",
		"label_key": "LOADOUT_LETHAL_MINE", "desc_key": "LOADOUT_LETHAL_MINE_DESC",
		"short_key": "LOADOUT_LETHAL_MINE_SHORT",
		"arm": 0.8, "trigger_radius": 1.1, "radius": 6.0, "cooldown": 1.0,
		"size": 0.42, "rest_y": 0.04,
	},
	"claymore": {
		"slot": "lethal", "kind": "place_proximity", "icon": "▲",
		"model": MODEL_DIR + "claymore.glb",
		"label_key": "LOADOUT_LETHAL_CLAYMORE", "desc_key": "LOADOUT_LETHAL_CLAYMORE_DESC",
		"short_key": "LOADOUT_LETHAL_CLAYMORE_SHORT",
		"arm": 1.0, "trigger_radius": 1.3, "radius": 7.0, "cooldown": 1.0,
		"size": 0.34, "rest_y": 0.12,
	},
	"c4": {
		"slot": "lethal", "kind": "place_timed", "icon": "■",
		"model": MODEL_DIR + "c4.glb",
		"label_key": "LOADOUT_LETHAL_C4", "desc_key": "LOADOUT_LETHAL_C4_DESC",
		"short_key": "LOADOUT_LETHAL_C4_SHORT",
		"fuse": 4.0, "radius": 8.0, "cooldown": 1.2, "size": 0.28, "rest_y": 0.035,
	},
	"pipe_bomb": {
		"slot": "lethal", "kind": "place_timed", "icon": "◆",
		"model": MODEL_DIR + "pipe_bomb.glb",
		"label_key": "LOADOUT_LETHAL_PIPE", "desc_key": "LOADOUT_LETHAL_PIPE_DESC",
		"short_key": "LOADOUT_LETHAL_PIPE_SHORT",
		"fuse": 2.6, "radius": 6.0, "cooldown": 1.0, "size": 0.30, "rest_y": 0.028,
	},
	"flash": {
		"slot": "tactical", "kind": "flash", "icon": "☀",
		"model": MODEL_DIR + "flashbang.glb",
		"label_key": "LOADOUT_TACTICAL_FLASH", "desc_key": "LOADOUT_TACTICAL_FLASH_DESC",
		"short_key": "LOADOUT_TACTICAL_FLASH_SHORT",
		"fuse": 1.8, "radius": 8.0, "cooldown": 2.0, "size": 0.14,
	},
	"smoke": {
		"slot": "tactical", "kind": "smoke", "icon": "☁",
		"model": MODEL_DIR + "smoke_grenade.glb",
		"label_key": "LOADOUT_TACTICAL_SMOKE", "desc_key": "LOADOUT_TACTICAL_SMOKE_DESC",
		"short_key": "LOADOUT_TACTICAL_SMOKE_SHORT",
		"fuse": 1.4, "radius": 4.5, "cooldown": 2.5, "size": 0.16,
		"smoke_duration": 8.0,
	},
	"flare": {
		"slot": "tactical", "kind": "flare", "icon": "☄",
		"model": MODEL_DIR + "flare_gun.glb",
		"label_key": "LOADOUT_TACTICAL_FLARE", "desc_key": "LOADOUT_TACTICAL_FLARE_DESC",
		"short_key": "LOADOUT_TACTICAL_FLARE_SHORT",
		"cooldown": 2.5, "size": 0.24,
	},
}


static func all_ids() -> Array[String]:
	var out: Array[String] = []
	out.append_array(LETHAL_IDS)
	out.append_array(TACTICAL_IDS)
	return out


static func def(id: String) -> Dictionary:
	var d: Variant = DEFS.get(id, {})
	return d if d is Dictionary else {}


static func is_valid_lethal(id: String) -> bool:
	return LETHAL_IDS.has(id)


static func is_valid_tactical(id: String) -> bool:
	return TACTICAL_IDS.has(id)


static func model_path(id: String) -> String:
	return str(def(id).get("model", ""))


static func label_key(id: String) -> String:
	var d := def(id)
	return str(d.get("label_key", "LOADOUT_NONE")) if not d.is_empty() else "LOADOUT_NONE"


static func desc_key(id: String) -> String:
	var d := def(id)
	if d.is_empty():
		return "LOADOUT_LETHAL_NONE_DESC"
	return str(d.get("desc_key", "LOADOUT_LETHAL_NONE_DESC"))


static func short_key(id: String) -> String:
	var d := def(id)
	return str(d.get("short_key", "LOADOUT_NONE")) if not d.is_empty() else "LOADOUT_NONE"
