class_name GameData
extends RefCounted
## Chargeur central des données JSON de godot/data/ (item 1 de TODO-PLAN.md).
## Lit et valide au premier accès, garde en cache statique (jamais de relecture
## par frame). GameSettings, le joueur, l'arène et les menus passent par ici.
## Les fichiers .json doivent être exportés (voir data/README.md).

const DATA_DIR := "res://data/"
const WEAPONS_FILE := "weapons.json"
const AUDIO_FILE := "audio.json"
const GAMEPLAY_FILE := "gameplay.json"
const MAPS_FILE := "maps.json"
const WEAPONS_MODEL_DIR := "res://assets/models/weapons/"

## Bus audio attendus dans default_bus_layout.tres.
const REQUIRED_BUSES: Array[String] = ["Music", "SFX", "UI", "Voice", "Ambient"]
## Clés numériques entières (JSON ne distingue pas int et float).
const INT_STAT_KEYS: Array[String] = ["slot", "price", "mag_size", "reserve_ammo", "pellets"]
const INT_GAME_KEYS: Array[String] = [
	"br_start_money", "loadout_drop_cost", "buyback_cost", "max_money",
	"br_bot_count", "duo_teams",
]

static var _audio_entries: Dictionary = {}
static var _audio_loaded := false
static var _weapons_cache: Dictionary = {}
static var _weapon_ids: Array[String] = []
static var _starting_loadout: Dictionary = {}
static var _silenced_audio: Dictionary = {}
static var _weapons_loaded := false
static var _gameplay_cache: Dictionary = {}
static var _gameplay_loaded := false
static var _maps_cache: Dictionary = {}
static var _maps_loaded := false


## Vide les caches (tests uniquement).
static func reset_cache() -> void:
	_audio_entries.clear()
	_audio_loaded = false
	_weapons_cache.clear()
	_weapon_ids.clear()
	_starting_loadout.clear()
	_silenced_audio.clear()
	_weapons_loaded = false
	_gameplay_cache.clear()
	_gameplay_loaded = false
	_maps_cache.clear()
	_maps_loaded = false


## Lit et parse un fichier de godot/data/. Retourne null (avec push_error) si
## le fichier manque ou n'est pas du JSON valide.
static func read_json(file_name: String) -> Variant:
	var path := DATA_DIR + file_name
	if not FileAccess.file_exists(path):
		push_error("GameData: fichier introuvable %s" % path)
		return null
	var text := FileAccess.get_file_as_string(path)
	if text.is_empty():
		push_error("GameData: fichier vide %s" % path)
		return null
	var json := JSON.new()
	var err := json.parse(text)
	if err != OK:
		push_error("GameData: JSON invalide %s ligne %d : %s" % [
			path, json.get_error_line(), json.get_error_message()])
		return null
	return json.data


# ---------------------------------------------------------------------------
# Registre audio (audio.json)
# ---------------------------------------------------------------------------
static func _load_audio() -> void:
	if _audio_loaded:
		return
	_audio_loaded = true
	var raw: Variant = read_json(AUDIO_FILE)
	if not (raw is Dictionary):
		return
	var sounds: Variant = (raw as Dictionary).get("sounds", {})
	if not (sounds is Dictionary):
		push_error("GameData: %s → « sounds » doit être un objet" % AUDIO_FILE)
		return
	for id_v in sounds:
		var id := str(id_v)
		var entry_v: Variant = sounds[id_v]
		if not (entry_v is Dictionary):
			push_error("GameData: %s → son '%s' invalide" % [AUDIO_FILE, id])
			continue
		var entry: Dictionary = entry_v
		var path := str(entry.get("path", ""))
		if not path.begins_with("res://"):
			push_error("GameData: %s → son '%s' sans chemin res:// valide" % [AUDIO_FILE, id])
			continue
		_audio_entries[id] = {
			"path": path,
			"bus": str(entry.get("bus", "SFX")),
			"category": str(entry.get("category", "")),
			"loop": bool(entry.get("loop", false)),
		}


## Registre complet : id → { path, bus, category, loop }.
static func audio_entries() -> Dictionary:
	_load_audio()
	return _audio_entries


static func has_audio(id: String) -> bool:
	_load_audio()
	return _audio_entries.has(id)


static func audio_entry(id: String) -> Dictionary:
	_load_audio()
	if not _audio_entries.has(id):
		push_error("GameData: son inconnu '%s' (absent de %s)" % [id, AUDIO_FILE])
		return {}
	return _audio_entries[id]


## Chemin res:// d'un son ("" si l'identifiant est inconnu).
static func audio_path(id: String) -> String:
	if id == "":
		return ""
	_load_audio()
	if not _audio_entries.has(id):
		push_error("GameData: son inconnu '%s' (absent de %s)" % [id, AUDIO_FILE])
		return ""
	return str((_audio_entries[id] as Dictionary)["path"])


## Bus audio d'un son ("SFX" par défaut si inconnu).
static func audio_bus(id: String) -> String:
	_load_audio()
	if not _audio_entries.has(id):
		return "SFX"
	return str((_audio_entries[id] as Dictionary)["bus"])


## Charge un son par identifiant et applique la boucle déclarée dans audio.json.
static func load_audio(id: String) -> AudioStream:
	_load_audio()
	if not _audio_entries.has(id):
		push_error("GameData: son inconnu '%s' (absent de %s)" % [id, AUDIO_FILE])
		return null
	var entry: Dictionary = _audio_entries[id]
	var path := str(entry["path"])
	if not ResourceLoader.exists(path):
		push_error("GameData: fichier audio introuvable %s (son '%s')" % [path, id])
		return null
	var stream := load(path) as AudioStream
	if stream == null:
		push_error("GameData: %s n'est pas un AudioStream" % path)
		return null
	if bool(entry["loop"]):
		if stream is AudioStreamOggVorbis:
			(stream as AudioStreamOggVorbis).loop = true
		elif stream is AudioStreamMP3:
			(stream as AudioStreamMP3).loop = true
	return stream


## Affecte un bus à un lecteur seulement si le bus existe (évite une erreur
## console si default_bus_layout.tres n'a pas été chargé).
static func apply_bus(player: AudioStreamPlayer, bus_name: String) -> void:
	if player != null and AudioServer.get_bus_index(bus_name) >= 0:
		player.bus = StringName(bus_name)


# ---------------------------------------------------------------------------
# Armes (weapons.json + audio.json)
# ---------------------------------------------------------------------------
## Charge weapons.json : stats de BASE de chaque arme, sans composants.
## Les futurs composants (attachments.json, TODO items 21/26) ne devront pas
## modifier ce cache : les stats effectives seront dérivées (base + modifiers)
## par une fonction dédiée, voir data/README.md « Évolution future : composants
## et stats dérivées ».
static func _load_weapons() -> void:
	if _weapons_loaded:
		return
	_weapons_loaded = true
	_load_audio()
	var raw: Variant = read_json(WEAPONS_FILE)
	if not (raw is Dictionary):
		return
	var root: Dictionary = raw
	var bases_v: Variant = root.get("bases", {})
	if not (bases_v is Dictionary):
		push_error("GameData: %s → « bases » doit être un objet" % WEAPONS_FILE)
		return
	var bases: Dictionary = bases_v
	var list_v: Variant = root.get("weapons", [])
	if not (list_v is Array):
		push_error("GameData: %s → « weapons » doit être un tableau" % WEAPONS_FILE)
		return
	var loadout_v: Variant = root.get("starting_loadout", {})
	if loadout_v is Dictionary:
		_starting_loadout = (loadout_v as Dictionary).duplicate(true)
	var silenced_v: Variant = root.get("silenced_audio", {})
	if silenced_v is Dictionary:
		_silenced_audio = (silenced_v as Dictionary).duplicate(true)

	for entry_v in (list_v as Array):
		if not (entry_v is Dictionary):
			push_error("GameData: %s → entrée d'arme invalide" % WEAPONS_FILE)
			continue
		var entry: Dictionary = entry_v
		var wid := str(entry.get("id", ""))
		var base_id := str(entry.get("base", ""))
		if wid == "":
			push_error("GameData: %s → arme sans id" % WEAPONS_FILE)
			continue
		if not bases.has(base_id):
			push_error("GameData: arme '%s' → base '%s' introuvable" % [wid, base_id])
			continue
		if _weapons_cache.has(wid):
			push_error("GameData: arme '%s' en double dans %s" % [wid, WEAPONS_FILE])
			continue
		var w: Dictionary = (bases[base_id] as Dictionary).duplicate(true)
		# Base : couleur hexadécimale → Color, identifiant audio → chemin résolu.
		if w.has("ammo_color"):
			w["ammo_color"] = Color(str(w["ammo_color"]))
		var reload_audio := str(w.get("reload_audio", ""))
		w["reload_audio"] = reload_audio
		if reload_audio != "" and not _audio_entries.has(reload_audio):
			push_error("GameData: arme '%s' → son de rechargement '%s' introuvable" % [wid, reload_audio])
		w["reload_sound"] = audio_path(reload_audio)
		# Surcharges propres à l'arme.
		var stats_v: Variant = entry.get("stats", {})
		if stats_v is Dictionary:
			for k in (stats_v as Dictionary):
				w[k] = (stats_v as Dictionary)[k]
		# Surcharge éventuelle du son de rechargement propre à l'arme.
		var override_reload := str(entry.get("reload_audio", ""))
		if override_reload != "":
			reload_audio = override_reload
			w["reload_audio"] = reload_audio
			if not _audio_entries.has(reload_audio):
				push_error("GameData: arme '%s' -> son de rechargement '%s' introuvable" % [wid, reload_audio])
			w["reload_sound"] = audio_path(reload_audio)
		w["id"] = wid
		w["name"] = str(entry.get("name", wid))
		w["family"] = base_id
		w["desc"] = str(entry.get("desc", ""))
		w["desc_en"] = str(entry.get("desc_en", w["desc"]))
		var model_raw := str(entry.get("model", ""))
		w["model"] = model_raw if model_raw.begins_with("res://") else WEAPONS_MODEL_DIR + model_raw
		var shot_audio := str(entry.get("shot_audio", ""))
		if shot_audio != "" and not _audio_entries.has(shot_audio):
			push_error("GameData: arme '%s' → son de tir '%s' introuvable" % [wid, shot_audio])
		w["shot_audio"] = shot_audio
		w["shot_sound"] = audio_path(shot_audio)
		for key in INT_STAT_KEYS:
			if w.has(key):
				w[key] = int(w[key])
		_weapons_cache[wid] = w
		_weapon_ids.append(wid)


## Dictionnaire des armes jouables : id → dictionnaire complet (typé).
## Description localisée d'une arme : `desc` (français) ou `desc_en` (anglais)
## selon la langue active (anglais par défaut).
static func localized_weapon_desc(w: Dictionary) -> String:
	if TranslationServer.get_locale().begins_with("fr"):
		return str(w.get("desc", ""))
	var en := str(w.get("desc_en", ""))
	return en if en != "" else str(w.get("desc", ""))


static func weapons() -> Dictionary:
	_load_weapons()
	return _weapons_cache


## Identifiants des armes dans l'ordre du catalogue (weapons.json).
static func weapon_ids() -> Array[String]:
	_load_weapons()
	return _weapon_ids


## Loadout de départ : { "primary": id, "secondary": id }.
static func starting_loadout() -> Dictionary:
	_load_weapons()
	return _starting_loadout


## Correspondance famille → identifiant audio du tir silencieux.
static func silenced_audio_ids() -> Dictionary:
	_load_weapons()
	return _silenced_audio


## Chemins résolus des sons de tir silencieux (pour le pré-décodage).
static func silenced_audio_paths() -> Array[String]:
	_load_weapons()
	var out: Array[String] = []
	for cat in _silenced_audio:
		var p := audio_path(str(_silenced_audio[cat]))
		if p != "":
			out.append(p)
	return out


## Chemin du son silencieux correspondant à l'arme ("" si non disponible).
static func silenced_sound_for(w: Dictionary) -> String:
	_load_weapons()
	var cat := str(w.get("category", ""))
	if bool(w.get("has_scope", false)):
		cat = "sniper"
	if not _silenced_audio.has(cat):
		return ""
	return audio_path(str(_silenced_audio[cat]))


# ---------------------------------------------------------------------------
# Gameplay (gameplay.json)
# ---------------------------------------------------------------------------
static func _load_gameplay() -> void:
	if _gameplay_loaded:
		return
	_gameplay_loaded = true
	var raw: Variant = read_json(GAMEPLAY_FILE)
	if not (raw is Dictionary):
		return
	var root: Dictionary = raw
	var game: Dictionary = {}
	var game_v: Variant = root.get("game", {})
	if game_v is Dictionary:
		game = game_v
	for key in INT_GAME_KEYS:
		if game.has(key):
			game[key] = int(game[key])
	var drop: Dictionary = {}
	var drop_v: Variant = root.get("drop", {})
	if drop_v is Dictionary:
		drop = drop_v
	var zone: Dictionary = {}
	var zone_v: Variant = root.get("zone", {})
	if zone_v is Dictionary:
		zone = zone_v
	_gameplay_cache = {
		"game": game,
		"drop": drop,
		"zone": zone,
		"player_max_health": float(root.get("player_max_health", 100.0)),
		"view_fov": float(root.get("view_fov", 72.0)),
	}


## Données de gameplay : { game, drop, zone, player_max_health, view_fov }.
static func gameplay() -> Dictionary:
	_load_gameplay()
	return _gameplay_cache


# ---------------------------------------------------------------------------
# Cartes jouables (maps.json) — budgets, POI, zone, trajectoires d'avion (item 46)
# ---------------------------------------------------------------------------
static func _load_maps() -> void:
	if _maps_loaded:
		return
	_maps_loaded = true
	var raw: Variant = read_json(MAPS_FILE)
	if not (raw is Dictionary):
		return
	var maps_v: Variant = (raw as Dictionary).get("maps", {})
	if maps_v is Dictionary:
		_maps_cache = maps_v


## Toutes les cartes déclarées dans maps.json (id -> configuration).
static func maps() -> Dictionary:
	_load_maps()
	return _maps_cache


## Configuration d'une carte ({} si inconnue).
static func map_config(id: String) -> Dictionary:
	_load_maps()
	var entry_v: Variant = _maps_cache.get(id, {})
	if entry_v is Dictionary:
		return entry_v
	return {}
