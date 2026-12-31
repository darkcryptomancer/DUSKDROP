class_name ProfileStore
extends RefCounted
## Profils joueur persistants — plusieurs profils sauvegardés « en dur » :
##   - index  : user://profiles.json (profil actif + ordre/noms des profils) ;
##   - profils: user://profiles/<id>.json (un fichier versionné par profil).
## Chaque profil conserve son propre état (crédits, XP, niveau, inventaire,
## loadouts, camos, skins d'arme, stats, réglages) ; changer de profil ne touche
## jamais aux autres. Le profil actif est mémorisé et rechargé au boot par
## l'autoload Game (`ProfileStore.ensure_loaded()`).
## Migration : un ancien user://profile.json (mono-profil) est importé comme
## premier profil ; les documents sans version / d'ancienne version sont migrés
## vers PROFILE_VERSION en complétant les champs manquants.

const INDEX_VERSION := 1
const PROFILE_VERSION := 2
const DEFAULT_INDEX_PATH := "user://profiles.json"
const DEFAULT_DIR := "user://profiles"
const LEGACY_PROFILE_PATH := "user://profile.json"
const DEFAULT_NAME := "Player"
const MAX_NAME_LENGTH := 32
## Loadouts façon Warzone : 5 emplacements (armes, équipement, plaques, perk).
const LOADOUT_SLOT_COUNT := 5
const PERKS := [
	{"id": "none", "label": "PERK_NONE", "desc": "PERK_NONE_DESC", "unlock_level": 1},
	{"id": "vitality", "label": "PERK_VITALITY", "desc": "PERK_VITALITY_DESC", "unlock_level": 1},
	{"id": "ammo", "label": "PERK_AMMO", "desc": "PERK_AMMO_DESC", "unlock_level": 2},
	{"id": "stealth", "label": "PERK_STEALTH", "desc": "PERK_STEALTH_DESC", "unlock_level": 3},
]
## Niveau joueur requis par arme (référence `js/core/profile.js`) ; les armes
## non listées retombent sur une progression par prix.
const WEAPON_UNLOCK_LEVELS := {
	"usp": 1, "glock": 1, "mp5": 1, "ak47": 1, "shotgun": 1,
	"pistol_g19": 2, "uzi": 2, "ar_m4a1": 2, "sg_870": 2,
	"pistol_m1911": 3, "smg_mp9": 3, "ar_aks74u": 3, "sn_700": 3,
	"pistol_p226": 4, "smg_mat49": 4, "ar_m16a1": 4, "sg_1897": 4,
	"deagle": 5, "smg_ump45": 5, "ar_m16a4": 5, "sg_ithaca": 5,
	"rev_python": 6, "ar_mk18": 6, "bp_aug_a1": 6, "sn_m24": 6, "sg_sawedoff": 6,
	"rev_anaconda": 7, "ar_xm177": 7, "bp_aug_a3": 7, "sn_awm": 7, "sg_shortstock": 7,
	"rev_m629": 8, "ar_g3a3": 8, "bp_tavor": 8, "sn_svd": 8, "awp": 8,
	"rev_detective": 9, "ar_fal": 9, "sn_m82": 9,
	"rev_peacemaker": 10,
}

static var index_path := DEFAULT_INDEX_PATH
static var profiles_dir := DEFAULT_DIR
static var legacy_profile_path := LEGACY_PROFILE_PATH
static var active_id := ""
static var _docs: Dictionary = {}
static var _order: Array[String] = []
static var _loaded := false


## État initial d'un nouveau profil (champs du profil web repris côté Godot).
static func default_data() -> Dictionary:
	return {
		"credits": 0,
		"xp": 0,
		"level": 1,
		"inventory": {},
		"loadouts": default_loadouts(),
		"activeLoadout": 0,
		"camos": {},
		"weapon_skins": {},
		"stats": {"kills": 0, "deaths": 0, "wins": 0},
		"settings": {},
	}


## Loadout par défaut n° `index` (modèle web `defaultLoadouts`).
static func default_loadout(index: int = 0) -> Dictionary:
	var i := clampi(index, 0, LOADOUT_SLOT_COUNT - 1)
	return {
		"name": "Loadout %d" % (i + 1),
		"primary": "ak47" if i == 0 else null,
		"secondary": "usp",
		"lethal": "he",
		"tactical": "flash",
		"plates": 2,
		"perk": "none",
	}


static func default_loadouts() -> Array:
	var out: Array = []
	for i in range(LOADOUT_SLOT_COUNT):
		out.append(default_loadout(i))
	return out


## Isole les chemins pour les tests (ou un futur stockage alternatif).
static func configure(index_file: String = DEFAULT_INDEX_PATH,
		dir_path: String = DEFAULT_DIR, legacy_file: String = LEGACY_PROFILE_PATH) -> void:
	index_path = index_file
	profiles_dir = dir_path
	legacy_profile_path = legacy_file
	_loaded = false
	active_id = ""
	_docs.clear()
	_order.clear()


## Charge les profils une seule fois (au boot par l'autoload Game).
static func ensure_loaded() -> void:
	if not _loaded:
		load_profiles()


## (Re)charge l'index et tous les profils depuis le disque. Répare un index
## absent/corrompu à partir des fichiers de profils, importe l'ancien
## user://profile.json s'il n'existe aucun profil, et crée un profil par défaut
## s'il n'y a encore rien.
static func load_profiles() -> void:
	_loaded = true
	_docs.clear()
	_order.clear()
	active_id = ""
	_ensure_dir()

	var index_doc: Variant = _read_json(index_path)
	var index_order: Array[String] = []
	var index_active := ""
	if index_doc is Dictionary:
		var idx: Dictionary = index_doc
		index_active = str(idx.get("active_id", ""))
		var entries: Variant = idx.get("profiles", [])
		if entries is Array:
			for e in (entries as Array):
				if e is Dictionary:
					var eid := str((e as Dictionary).get("id", ""))
					if eid != "" and not index_order.has(eid):
						index_order.append(eid)

	# 1) Scan des fichiers de profils (source de vérité du contenu).
	var disk_docs: Dictionary = {}
	for file_id in _list_profile_ids():
		var path := _profile_path(file_id)
		var raw: Variant = _read_json(path)
		if not (raw is Dictionary):
			continue
		var doc := _normalize_profile(raw as Dictionary, file_id)
		disk_docs[file_id] = doc
		if _needs_migration(raw as Dictionary):
			_write_json(path, doc)

	# 2) Aucun profil : import éventuel de l'ancien profile.json mono-profil.
	if disk_docs.is_empty():
		var legacy_raw: Variant = _read_json(legacy_profile_path)
		if legacy_raw is Dictionary:
			var legacy_id := _next_id_from(disk_docs.keys())
			var migrated := _normalize_legacy(legacy_raw as Dictionary, legacy_id)
			disk_docs[legacy_id] = migrated
			_write_json(_profile_path(legacy_id), migrated)

	# 3) Toujours aucun profil : profil par défaut.
	if disk_docs.is_empty():
		var first_id := _next_id_from([])
		var fresh := _new_document(first_id, DEFAULT_NAME)
		disk_docs[first_id] = fresh
		_write_json(_profile_path(first_id), fresh)

	# 4) Ordre : index d'abord (ids existants), puis profils récupérés.
	for id in index_order:
		if disk_docs.has(id) and not _order.has(id):
			_order.append(id)
	var extra: Array[String] = []
	for id in disk_docs.keys():
		if not _order.has(id):
			extra.append(str(id))
	extra.sort_custom(func(a: String, b: String) -> bool: return _id_number(a) < _id_number(b))
	for id in extra:
		_order.append(id)

	_docs = disk_docs
	if index_active != "" and _docs.has(index_active):
		active_id = index_active
	else:
		active_id = _order[0]
	_write_index()


## Nombre de profils enregistrés.
static func count() -> int:
	ensure_loaded()
	return _order.size()


static func profile_ids() -> Array[String]:
	ensure_loaded()
	return _order.duplicate()


## Liste [{ "id", "name" }] dans l'ordre de l'index.
static func profile_list() -> Array:
	ensure_loaded()
	var out: Array = []
	for id in _order:
		out.append({"id": id, "name": profile_name(id)})
	return out


static func profile_name(id: String) -> String:
	ensure_loaded()
	if _docs.has(id):
		return str((_docs[id] as Dictionary).get("name", ""))
	return ""


static func has_profile(id: String) -> bool:
	ensure_loaded()
	return _docs.has(id)


static func active_name() -> String:
	ensure_loaded()
	return profile_name(active_id)


## Crée un nouveau profil (sans changer le profil actif s'il est valide) et
## renvoie son id, ou "" en cas d'échec d'écriture.
static func create_profile(profile_name_in: String = "") -> String:
	ensure_loaded()
	var new_id := _next_id_from(_docs.keys())
	var clean_name := _clean_name(profile_name_in)
	if clean_name == "":
		clean_name = "%s %d" % [DEFAULT_NAME, _docs.size() + 1]
	var doc := _new_document(new_id, clean_name)
	var err := _write_json(_profile_path(new_id), doc)
	if err != OK:
		return ""
	_docs[new_id] = doc
	_order.append(new_id)
	if active_id == "" or not _docs.has(active_id):
		active_id = new_id
	_write_index()
	return new_id


## Change le profil actif (mémorisé dans l'index). Ne modifie pas les données.
static func switch_profile(id: String) -> bool:
	ensure_loaded()
	if not _docs.has(id):
		return false
	active_id = id
	_write_index()
	return true


## Renomme un profil (le fichier et l'index sont mis à jour).
static func rename_profile(id: String, new_name: String) -> bool:
	ensure_loaded()
	if not _docs.has(id):
		return false
	var clean_name := _clean_name(new_name)
	if clean_name == "":
		return false
	var doc: Dictionary = _docs[id]
	doc["name"] = clean_name
	doc["updated_at"] = _now()
	if _write_json(_profile_path(id), doc) != OK:
		return false
	_write_index()
	return true


## Supprime un profil sans toucher aux autres. Si c'était le profil actif, le
## suivant devient actif ; si c'était le dernier, un profil par défaut est créé.
static func delete_profile(id: String) -> bool:
	ensure_loaded()
	if not _docs.has(id):
		return false
	var was_active := id == active_id
	_docs.erase(id)
	_order.erase(id)
	_remove_file(_profile_path(id))
	if was_active:
		if _order.is_empty():
			var first_id := _next_id_from(_docs.keys())
			var fresh := _new_document(first_id, DEFAULT_NAME)
			_docs[first_id] = fresh
			_order.append(first_id)
			_write_json(_profile_path(first_id), fresh)
			active_id = first_id
		else:
			active_id = _order[0]
	_write_index()
	return true


# ---------------------------------------------------------------------------
# Données du profil actif
# ---------------------------------------------------------------------------
static func get_value(key: String, default_value: Variant = null) -> Variant:
	ensure_loaded()
	if not _docs.has(active_id):
		return default_value
	var data: Dictionary = (_docs[active_id] as Dictionary)["data"]
	return data.get(key, default_value)


static func set_value(key: String, value: Variant) -> void:
	ensure_loaded()
	if not _docs.has(active_id):
		return
	var data: Dictionary = (_docs[active_id] as Dictionary)["data"]
	data[key] = value


# ---------------------------------------------------------------------------
# Loadouts (5 emplacements façon Warzone, portage de `js/core/profile.js`)
# ---------------------------------------------------------------------------
static func active_loadout_index() -> int:
	ensure_loaded()
	var v: Variant = get_value("activeLoadout", 0)
	if v is int or v is float:
		return clampi(int(v), 0, LOADOUT_SLOT_COUNT - 1)
	return 0


## Liste des 5 loadouts du profil actif (crée les entrées manquantes au besoin).
static func _ensure_loadouts() -> Array:
	ensure_loaded()
	if not _docs.has(active_id):
		return default_loadouts()
	var data: Dictionary = (_docs[active_id] as Dictionary)["data"]
	var raw: Variant = data.get("loadouts", [])
	var list := _normalize_loadouts(raw if raw is Array else [])
	data["loadouts"] = list
	return list


static func get_loadout(index: int = -1) -> Dictionary:
	var i := active_loadout_index() if index < 0 else clampi(index, 0, LOADOUT_SLOT_COUNT - 1)
	var list := _ensure_loadouts()
	return list[i] as Dictionary


static func get_active_loadout() -> Dictionary:
	return get_loadout(active_loadout_index())


static func set_active_loadout(index: int) -> int:
	ensure_loaded()
	var i := clampi(index, 0, LOADOUT_SLOT_COUNT - 1)
	set_value("activeLoadout", i)
	save_active()
	return i


## Identifiant d'arme équipé sur un rôle ("primary"/"secondary"), "" si aucun.
static func loadout_weapon(loadout: Dictionary, role: String) -> String:
	var raw: Variant = loadout.get(role, null)
	if raw is String and str(raw) != "":
		return str(raw)
	return ""


static func weapon_unlock_level(weapon_id: String) -> int:
	if WEAPON_UNLOCK_LEVELS.has(weapon_id):
		return int(WEAPON_UNLOCK_LEVELS[weapon_id])
	var ws: Dictionary = GameSettings.weapons()
	if not ws.has(weapon_id):
		return 1
	var p := float((ws[weapon_id] as Dictionary).get("price", 0.0))
	if p <= 500.0:
		return 2
	if p <= 1500.0:
		return 3
	if p <= 2500.0:
		return 4
	if p <= 3500.0:
		return 5
	if p <= 4500.0:
		return 6
	return 7


static func weapon_unlocked(weapon_id: String) -> bool:
	if not GameSettings.weapons().has(weapon_id):
		return false
	return int(get_value("level", 1)) >= weapon_unlock_level(weapon_id)


static func perk_def(perk_id: String) -> Dictionary:
	for p_v in PERKS:
		var p: Dictionary = p_v
		if str(p.get("id", "")) == perk_id:
			return p
	return PERKS[0] as Dictionary


static func has_perk(perk_id: String) -> bool:
	for p_v in PERKS:
		if str((p_v as Dictionary).get("id", "")) == perk_id:
			return true
	return false


static func perk_unlocked(perk_id: String) -> bool:
	if not has_perk(perk_id):
		return false
	return int(get_value("level", 1)) >= int(perk_def(perk_id).get("unlock_level", 1))


## Une arme peut-elle occuper ce rôle ? Les fusils snipers (slot 1) sont
## autorisés en secondaire en plus des armes de slot 2.
static func can_equip_loadout_role(weapon_id: String, role: String) -> bool:
	var ws: Dictionary = GameSettings.weapons()
	if not ws.has(weapon_id):
		return false
	var w: Dictionary = ws[weapon_id]
	var slot := int(w.get("slot", 0))
	if role == "primary":
		return slot == 1
	if role == "secondary":
		return slot == 2 or (slot == 1 and str(w.get("category", "")) == "sniper")
	return false


static func set_loadout_weapon(slot_index: int, role: String, weapon_id: String) -> bool:
	if role != "primary" and role != "secondary":
		return false
	var list := _ensure_loadouts()
	var lo: Dictionary = list[clampi(slot_index, 0, LOADOUT_SLOT_COUNT - 1)]
	if weapon_id != "":
		if not can_equip_loadout_role(weapon_id, role):
			return false
		if not weapon_unlocked(weapon_id):
			return false
	lo[role] = weapon_id if weapon_id != "" else null
	save_active()
	return true


## Met à jour équipement létal/tactique, plaques, perk ou nom d'un loadout.
static func update_loadout(slot_index: int, patch: Dictionary) -> Dictionary:
	var list := _ensure_loadouts()
	var lo: Dictionary = list[clampi(slot_index, 0, LOADOUT_SLOT_COUNT - 1)]
	if patch.has("lethal"):
		var lv: Variant = patch["lethal"]
		if lv == null or str(lv) == "":
			lo["lethal"] = null
		elif ExplosivesData.is_valid_lethal(str(lv)):
			lo["lethal"] = str(lv)
	if patch.has("tactical"):
		var tv: Variant = patch["tactical"]
		if tv == null or str(tv) == "":
			lo["tactical"] = null
		elif ExplosivesData.is_valid_tactical(str(tv)):
			lo["tactical"] = str(tv)
	if patch.has("plates"):
		var pv: Variant = patch["plates"]
		lo["plates"] = clampi(int(pv) if (pv is int or pv is float) else 0, 0, 3)
	if patch.has("perk"):
		var pid := str(patch["perk"])
		if pid == "":
			pid = "none"
		if perk_unlocked(pid):
			lo["perk"] = pid
	if patch.has("name"):
		var nm := str(patch["name"]).strip_edges().left(20)
		if nm != "":
			lo["name"] = nm
	save_active()
	return lo


## Écrit le profil actif sur disque (et l'index) et renvoie le code d'erreur.
static func save_active() -> Error:
	ensure_loaded()
	if not _docs.has(active_id):
		return ERR_DOES_NOT_EXIST
	var doc: Dictionary = _docs[active_id]
	doc["updated_at"] = _now()
	var err := _write_json(_profile_path(active_id), doc)
	if err == OK:
		_write_index()
	return err


## Recharge tout depuis le disque (utilisé par les tests de persistance).
## (Nom distinct de `reload()` qui est un nom réservé de Script/Godot.)
static func reload_profiles() -> void:
	load_profiles()


# ---------------------------------------------------------------------------
# Interne : normalisation, migration, fichiers
# ---------------------------------------------------------------------------
static func _now() -> int:
	return int(Time.get_unix_time_from_system())


static func _clean_name(raw: String) -> String:
	var n := raw.strip_edges()
	if n.length() > MAX_NAME_LENGTH:
		n = n.left(MAX_NAME_LENGTH).strip_edges()
	return n


static func _new_document(id: String, name: String) -> Dictionary:
	var ts := _now()
	return {
		"version": PROFILE_VERSION,
		"id": id,
		"name": name,
		"created_at": ts,
		"updated_at": ts,
		"data": default_data(),
	}


static func _needs_migration(raw: Dictionary) -> bool:
	return int(raw.get("version", 0)) != PROFILE_VERSION \
		or not (raw.get("data") is Dictionary) \
		or str(raw.get("name", "")) == ""


## Normalise un document de profil et applique les migrations de version.
static func _normalize_profile(raw: Dictionary, fallback_id: String) -> Dictionary:
	var doc: Dictionary = raw.duplicate(true)
	var id := str(doc.get("id", ""))
	if id == "":
		id = fallback_id
	if id != fallback_id:
		id = fallback_id
	var name := _clean_name(str(doc.get("name", "")))
	if name == "":
		name = DEFAULT_NAME
	var version := int(doc.get("version", 0))
	# Migration v0 → v1 : document sans version / sans bloc "data" (ou champs
	# hérités du profil web mono-fichier) → data normalisée.
	var raw_data: Variant = doc.get("data", null)
	if version < 1 and not (raw_data is Dictionary):
		raw_data = doc
	doc["version"] = PROFILE_VERSION
	doc["id"] = id
	doc["name"] = name
	doc["created_at"] = int(doc.get("created_at", _now()))
	doc["updated_at"] = int(doc.get("updated_at", doc["created_at"]))
	doc["data"] = _normalize_data(raw_data)
	return doc


## Import d'un ancien user://profile.json (mono-profil) comme premier profil.
static func _normalize_legacy(raw: Dictionary, id: String) -> Dictionary:
	var version := 0
	var name := _clean_name(str(raw.get("profile_name", raw.get("name", ""))))
	if name == "" and raw.has("pseudo"):
		name = _clean_name(str(raw.get("pseudo", "")))
	if name == "":
		name = DEFAULT_NAME
	var raw_data: Variant = raw.get("data", raw)
	if not (raw_data is Dictionary):
		raw_data = {}
	var doc := {
		"version": PROFILE_VERSION,
		"id": id,
		"name": name,
		"created_at": int(raw.get("created_at", _now())),
		"updated_at": _now(),
		"data": _normalize_data(raw_data),
	}
	# Compatibilité : un document legacy avec déjà un numéro de version passe
	# par la même normalisation que les profils multi-fichiers.
	if int(raw.get("version", 0)) > version and raw.get("data") is Dictionary:
		var migrated := _normalize_profile(raw, id)
		migrated["version"] = PROFILE_VERSION
		return migrated
	return doc


## Complète les champs manquants / types invalides d'un bloc data.
static func _normalize_data(raw: Variant) -> Dictionary:
	var d := default_data()
	if not (raw is Dictionary):
		return d
	var src: Dictionary = raw
	d["credits"] = maxi(0, int(src.get("credits", d["credits"])))
	d["xp"] = maxi(0, int(src.get("xp", d["xp"])))
	d["level"] = maxi(1, int(src.get("level", d["level"])))
	for k in ["inventory", "camos", "weapon_skins", "stats", "settings"]:
		var v: Variant = src.get(k, null)
		if v is Dictionary:
			d[k] = (v as Dictionary).duplicate(true)
	var loadouts: Variant = src.get("loadouts", null)
	if loadouts is Array:
		d["loadouts"] = _normalize_loadouts(loadouts as Array)
	var active_lo: Variant = src.get("activeLoadout", 0)
	if active_lo is int or active_lo is float:
		d["activeLoadout"] = clampi(int(active_lo), 0, LOADOUT_SLOT_COUNT - 1)
	# Conserve les champs futurs inconnus (forward-compatible).
	for k in src.keys():
		var ks := str(k)
		if not d.has(ks) and not ["version", "id", "name", "created_at", "updated_at", "data"].has(ks):
			d[ks] = src[k]
	return d


## Normalise la liste des loadouts : 5 entrées complètes, rôles valides,
## équipement/plaques/perk bornés ; les entrées manquantes prennent les défauts.
static func _normalize_loadouts(raw: Array) -> Array:
	var defaults := default_loadouts()
	var out: Array = []
	for i in range(LOADOUT_SLOT_COUNT):
		var base: Dictionary = (defaults[i] as Dictionary).duplicate(true)
		if i < raw.size() and raw[i] is Dictionary:
			var src: Dictionary = raw[i]
			if src.has("name"):
				var nm := str(src["name"]).strip_edges().left(20)
				if nm != "":
					base["name"] = nm
			for role in ["primary", "secondary"]:
				if src.has(role):
					var rv: Variant = src[role]
					if rv == null:
						base[role] = null
					elif rv is String and can_equip_loadout_role(str(rv), role):
						base[role] = str(rv)
			if src.has("lethal"):
				var lv: Variant = src["lethal"]
				if lv == null or str(lv) == "":
					base["lethal"] = null
				elif ExplosivesData.is_valid_lethal(str(lv)):
					base["lethal"] = str(lv)
			if src.has("tactical"):
				var tv: Variant = src["tactical"]
				if tv == null or str(tv) == "":
					base["tactical"] = null
				elif ExplosivesData.is_valid_tactical(str(tv)):
					base["tactical"] = str(tv)
			if src.has("plates"):
				var pv: Variant = src["plates"]
				base["plates"] = clampi(int(pv) if (pv is int or pv is float) else 0, 0, 3)
			if src.has("perk"):
				var pk := str(src["perk"])
				if has_perk(pk):
					base["perk"] = pk
		out.append(base)
	return out


static func _id_number(id: String) -> int:
	if id.begins_with("p"):
		var rest := id.substr(1)
		if rest.is_valid_int():
			return int(rest)
	return 0


static func _next_id_from(existing) -> String:
	var max_n := 0
	for id_v in existing:
		max_n = maxi(max_n, _id_number(str(id_v)))
	var n := max_n + 1
	while _docs.has("p%d" % n) or _file_exists(_profile_path("p%d" % n)):
		n += 1
	return "p%d" % n


static func _profile_path(id: String) -> String:
	return profiles_dir.path_join("%s.json" % id)


static func _ensure_dir() -> void:
	var abs_dir := ProjectSettings.globalize_path(profiles_dir)
	if not DirAccess.dir_exists_absolute(abs_dir):
		DirAccess.make_dir_recursive_absolute(abs_dir)


static func _file_exists(path: String) -> bool:
	return FileAccess.file_exists(path)


static func _remove_file(path: String) -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


static func _list_profile_ids() -> Array[String]:
	var ids: Array[String] = []
	var abs_dir := ProjectSettings.globalize_path(profiles_dir)
	if not DirAccess.dir_exists_absolute(abs_dir):
		return ids
	var dir := DirAccess.open(abs_dir)
	if dir == null:
		return ids
	dir.list_dir_begin()
	var fname := dir.get_next()
	while fname != "":
		if not dir.current_is_dir() and fname.ends_with(".json"):
			ids.append(fname.trim_suffix(".json"))
		fname = dir.get_next()
	dir.list_dir_end()
	ids.sort_custom(func(a: String, b: String) -> bool: return _id_number(a) < _id_number(b))
	return ids


static func _read_json(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		return null
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return null
	var text := f.get_as_text()
	f.close()
	var json := JSON.new()
	if json.parse(text) != OK:
		return null
	var parsed: Variant = json.data
	if parsed is Dictionary:
		return parsed
	return null


static func _write_json(path: String, data: Dictionary) -> Error:
	_ensure_dir()
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return FileAccess.get_open_error()
	f.store_string(JSON.stringify(data, "\t"))
	f.close()
	return OK


static func _write_index() -> Error:
	var entries: Array = []
	for id in _order:
		if _docs.has(id):
			entries.append({"id": id, "name": profile_name(id)})
	var doc := {
		"version": INDEX_VERSION,
		"active_id": active_id,
		"profiles": entries,
	}
	return _write_json(index_path, doc)
