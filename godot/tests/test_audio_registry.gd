extends SceneTree
## Audit du registre audio et des affectations de SFX (item 10, check C6) :
##   godot --headless --path godot -s res://tests/test_audio_registry.gd
## Vérifie : audio.json sans doublon, chaque clé charge un AudioStream réel,
## aucun fichier .ogg orphelin ni .wav/.mp3 résiduel, bus audio présents,
## chaque arme résout tir + rechargement + silencieux + modèle, échantillons
## mécaniques dédiés (pompe/culasse) et sons d'objets/impacts/mouvements.

var _fails: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _check(cond: bool, msg: String) -> void:
	if not cond:
		_fails.append(msg)


func _collect_files(dir_path: String, out: Array[String]) -> void:
	var dir := DirAccess.open(dir_path)
	if dir == null:
		return
	dir.list_dir_begin()
	var entry := dir.get_next()
	while entry != "":
		if not entry.begins_with("."):
			var full := dir_path.path_join(entry)
			if dir.current_is_dir():
				_collect_files(full, out)
			elif not entry.ends_with(".import") and not entry.ends_with(".uid"):
				out.append(full)
		entry = dir.get_next()
	dir.list_dir_end()


func _run() -> void:
	GameData.reset_cache()

	# 1) Doublons textuels dans audio.json.
	var audio_text := FileAccess.get_file_as_string("res://data/audio.json")
	var re := RegEx.new()
	re.compile("^    \"([a-z0-9_]+)\": \\{ \"path\"")
	var seen_keys := {}
	var line_count := 0
	for line in audio_text.split("\n"):
		var m := re.search(line)
		if m == null:
			continue
		line_count += 1
		var key := m.get_string(1)
		_check(not seen_keys.has(key), "audio.json : identifiant en double '%s'" % key)
		seen_keys[key] = true

	# 2) Bus audio déclarés et présents dans default_bus_layout.tres.
	var raw: Variant = GameData.read_json("audio.json")
	var declared_buses: Array = []
	if raw is Dictionary:
		var buses_v: Variant = (raw as Dictionary).get("buses", [])
		if buses_v is Array:
			declared_buses = buses_v
	_check(declared_buses.has("Master"), "audio.json : bus Master non déclaré")
	for bus_name in GameData.REQUIRED_BUSES:
		_check(declared_buses.has(bus_name), "audio.json : bus '%s' non déclaré" % bus_name)
		_check(AudioServer.get_bus_index(bus_name) >= 0,
			"bus audio '%s' absent de default_bus_layout.tres" % bus_name)

	# 3) Registre : chaque clé charge un AudioStream, chemin cohérent, bus valide.
	var entries: Dictionary = GameData.audio_entries()
	_check(entries.size() == line_count, "audio.json : %d entrées lues pour %d lignes" % [entries.size(), line_count])
	var registered_paths := {}
	var category_counts := {}
	for id_v in entries:
		var id := str(id_v)
		var e: Dictionary = entries[id_v]
		var path := str(e.get("path", ""))
		registered_paths[path] = id
		var cat := str(e.get("category", ""))
		category_counts[cat] = int(category_counts.get(cat, 0)) + 1
		_check(path.begins_with("res://assets/sfx/") or path.begins_with("res://assets/music/"),
			"audio '%s' : chemin hors assets (%s)" % [id, path])
		_check(ResourceLoader.exists(path), "audio '%s' : fichier introuvable (%s)" % [id, path])
		var stream := GameData.load_audio(id)
		_check(stream != null, "audio '%s' : échec de chargement AudioStream" % id)
		if stream != null:
			_check(stream.get_length() > 0.0, "audio '%s' : AudioStream de durée nulle" % id)
		_check(str(e.get("bus", "")) in GameData.REQUIRED_BUSES, "audio '%s' : bus invalide" % id)

	# 4) Boucles et bus des musiques / ambiances / UI / voix.
	for mid in ["menu_theme", "military_training_ground_ambient", "tactical_loop"]:
		_check(entries.has(mid), "musique '%s' absente du registre" % mid)
		if entries.has(mid):
			_check(str(entries[mid]["bus"]) == "Music", "musique '%s' : bus Music attendu" % mid)
			_check(bool(entries[mid]["loop"]), "musique '%s' : boucle attendue" % mid)
			var s := GameData.load_audio(mid)
			_check(s is AudioStreamOggVorbis and (s as AudioStreamOggVorbis).loop, "musique '%s' : boucle OGG non activée" % mid)
	for aid in ["ambient", "airplane_prop", "wind_loop_in_parachute"]:
		_check(entries.has(aid) and str(entries[aid]["bus"]) == "Ambient", "ambiance '%s' : bus Ambient attendu" % aid)
	_check(entries.has("joyful_crowd_cheering") and str(entries["joyful_crowd_cheering"]["bus"]) == "UI",
		"son UI joyful_crowd_cheering : bus UI attendu")
	_check(int(category_counts.get("voice", 0)) == 78, "voix : 78 entrées attendues (%d)" % int(category_counts.get("voice", 0)))

	# 5) Fichiers orphelins : tout .ogg de assets/sfx et assets/music doit être déclaré.
	var audio_files: Array[String] = []
	_collect_files("res://assets/sfx", audio_files)
	_collect_files("res://assets/music", audio_files)
	for f in audio_files:
		var ext := f.get_extension().to_lower()
		if ext == "ogg":
			_check(registered_paths.has(f), "fichier orphelin non déclaré dans audio.json : %s" % f)
		elif ext in ["wav", "mp3", "flac"]:
			_fails.append("format audio non migré en .ogg : %s" % f)
	# Aucun .wav/.mp3 ne doit subsister sous res://assets.
	var all_assets: Array[String] = []
	_collect_files("res://assets", all_assets)
	for f in all_assets:
		var ext2 := f.get_extension().to_lower()
		_check(ext2 != "wav" and ext2 != "mp3", "format audio obsolète sous res://assets : %s" % f)

	# 6) Sons requis (objets, impacts, déplacements, mécanique d'armes).
	var required_ids := [
		# objets / interaction / ramassage
		"open_wood_door", "open_crate", "open_military_chest", "armor_plate", "inserting_metal_armor",
		# explosifs / mêlée
		"explosion", "flashbang", "grenade_throw", "rocket_launch", "knife_slash",
		# impacts
		"bullet_headshot", "bot_bullet_hit", "bullet_hit_on_body", "bullet_loud_metal_impact",
		"window_glass_broken",
		# déplacements
		"player_jump", "fast_tactical_slide", "up_to_metal_ladder", "parachute_opened",
		"parachute_landing", "step_sand_1", "step_sand_2", "step_sand_3",
		"step_stone_1", "step_stone_2", "step_stone_3",
		# mécanique d'armes (rechargement / pompe / culasse / silencieux)
		"reload_rifle", "reload_pistol", "shotgun_pump", "bolt_cock",
		"assault_silenced", "smg_silenced", "sniper_silenced", "pistol_silenced", "shotgun_silenced",
	]
	for rid in required_ids:
		_check(entries.has(rid), "son requis absent du registre : %s" % rid)

	# 7) Armes : chaque arme résout tir, rechargement, silencieux et modèle.
	var ws: Dictionary = GameData.weapons()
	var silenced_ids: Dictionary = GameData.silenced_audio_ids()
	for cat in ["rifle", "smg", "sniper", "pistol", "shotgun"]:
		_check(silenced_ids.has(cat), "silencieux : famille '%s' sans son dédié" % cat)
		if silenced_ids.has(cat):
			_check(entries.has(str(silenced_ids[cat])), "silencieux '%s' : son '%s' absent du registre" % [cat, str(silenced_ids[cat])])
	var shotgun_count := 0
	var sniper_count := 0
	for wid_v in ws:
		var wid := str(wid_v)
		var w: Dictionary = ws[wid_v]
		var shot_audio := str(w.get("shot_audio", ""))
		var reload_audio := str(w.get("reload_audio", ""))
		_check(entries.has(shot_audio), "arme '%s' : shot_audio '%s' absent du registre" % [wid, shot_audio])
		_check(entries.has(reload_audio), "arme '%s' : reload_audio '%s' absent du registre" % [wid, reload_audio])
		if entries.has(shot_audio):
			_check(str(w.get("shot_sound", "")) == str(entries[shot_audio]["path"]),
				"arme '%s' : shot_sound ne correspond pas à audio.json" % wid)
		if entries.has(reload_audio):
			_check(str(w.get("reload_sound", "")) == str(entries[reload_audio]["path"]),
				"arme '%s' : reload_sound ne correspond pas à audio.json" % wid)
		_check(ResourceLoader.exists(str(w.get("model", ""))), "arme '%s' : modèle .glb introuvable" % wid)
		var sil_path := GameSettings.silenced_sound_for(w)
		_check(sil_path != "" and ResourceLoader.exists(sil_path),
			"arme '%s' : son silencieux introuvable" % wid)
		_check(shot_audio != "shotgun_pump" and shot_audio != "bolt_cock",
			"arme '%s' : le son mécanique dédié ne doit pas être un son de tir" % wid)
		var family := str(w.get("family", ""))
		if family == "shotgun":
			shotgun_count += 1
			_check(sil_path.ends_with("shotgun_silenced.ogg"), "arme '%s' : silencieux pompe attendu" % wid)
		elif family == "sniper":
			sniper_count += 1
			_check(sil_path.ends_with("sniper_silenced.ogg"), "arme '%s' : silencieux sniper attendu" % wid)
		if family == "revolver":
			_check(reload_audio == "revolver_reload", "arme '%s' : revolver classé reload_pistol attendu" % wid)
	_check(shotgun_count == 6, "6 fusils à pompe attendus pour shotgun_pump (%d)" % shotgun_count)
	_check(sniper_count == 6, "6 snipers attendus pour bolt_cock (%d)" % sniper_count)
	# Nouveaux sons génériques : 9 mm (pistolets/revolvers) et rechargement pompe (shotguns).
	var handgun_9mm_count := 0
	var pistol_shot_count := 0
	var revolver_shot_count := 0
	var shotgun_reload_count := 0
	for wid_9 in ws:
		var w9: Dictionary = ws[wid_9]
		var fam9 := str(w9.get("family", ""))
		if fam9 == "pistol" or fam9 == "revolver":
			handgun_9mm_count += 1
			if fam9 == "revolver":
				revolver_shot_count += 1
				_check(str(w9.get("shot_audio", "")) == "revolver_shot"
					and str(w9.get("shot_sound", "")).ends_with("revolver_shot.ogg"),
					"arme '%s' : tir revolver_shot.ogg attendu" % str(wid_9))
				_check(str(w9.get("reload_audio", "")) == "revolver_reload"
					and str(w9.get("reload_sound", "")).ends_with("revolver_reload.ogg"),
					"arme '%s' : rechargement revolver_reload.ogg attendu" % str(wid_9))
			else:
				pistol_shot_count += 1
				_check(str(w9.get("shot_audio", "")) == "pistol_shot"
					and str(w9.get("shot_sound", "")).ends_with("pistol_shot.ogg"),
					"arme '%s' : tir pistol_shot.ogg attendu" % str(wid_9))
				_check(str(w9.get("reload_audio", "")) == "9mm_reload"
					and str(w9.get("reload_sound", "")).ends_with("9mm_reload.ogg"),
					"arme '%s' : rechargement 9mm_reload.ogg attendu" % str(wid_9))
		elif fam9 == "shotgun":
			if str(w9.get("reload_mode", "")) == "break":
				_check(str(w9.get("reload_audio", "")) == "shotgun_pump"
					and str(w9.get("reload_sound", "")).ends_with("shotgun_pump.ogg"),
					"arme '%s' : rechargement bascule shotgun_pump.ogg attendu" % str(wid_9))
			else:
				shotgun_reload_count += 1
				_check(str(w9.get("reload_audio", "")) == "pump_shotgun_reload"
					and str(w9.get("reload_sound", "")).ends_with("pump_shotgun_reload.ogg"),
					"arme '%s' : rechargement pompe pump_shotgun_reload.ogg attendu" % str(wid_9))
	_check(handgun_9mm_count == 12, "12 armes 9 mm (pistolets/revolvers) attendues (%d)" % handgun_9mm_count)
	_check(pistol_shot_count == 7, "7 pistolets attendus pour pistol_shot (%d)" % pistol_shot_count)
	_check(revolver_shot_count == 5, "5 revolvers attendus pour revolver_shot (%d)" % revolver_shot_count)
	_check(shotgun_reload_count == 4, "4 fusils à pompe attendus pour pump_shotgun_reload (%d)" % shotgun_reload_count)
	for wid_break in ["sg_ithaca", "sg_sawedoff"]:
		var wb: Dictionary = ws.get(wid_break, {})
		_check(str(wb.get("reload_mode", "")) == "break"
			and str(wb.get("reload_audio", "")) == "shotgun_pump"
			and str(wb.get("weapon_class", "")) == "Fusil à bascule",
			"arme '%s' : fusil à bascule (reload_mode=break + shotgun_pump + classe Fusil à bascule) attendu" % wid_break)
	_check(str(ws["uzi"].get("shot_audio", "")) == "9mm_shot"
		and str(ws["uzi"].get("shot_sound", "")).ends_with("9mm_shot.ogg")
		and str(ws["uzi"].get("reload_audio", "")) == "9mm_reload"
		and str(ws["uzi"].get("reload_sound", "")).ends_with("9mm_reload.ogg"),
		"MP9 (uzi) : tir et rechargement 9 mm attendus")
	# Surcharges reload_audio propres à l'arme (MP5 / MP5K / M4A1 / M16).
	for wid_mp in ["mp5", "smg_mat49"]:
		var wmp: Dictionary = ws.get(wid_mp, {})
		_check(str(wmp.get("reload_audio", "")) == "reload_mp5"
			and str(wmp.get("reload_sound", "")).ends_with("reload_mp5.ogg"),
			"arme '%s' : rechargement reload_mp5.ogg attendu" % wid_mp)
		_check(str(wmp.get("shot_audio", "")) == "mp5_shot"
			and str(wmp.get("shot_sound", "")).ends_with("mp5_shot.ogg"),
			"arme '%s' : tir mp5_shot.ogg attendu" % wid_mp)
	for wid_m4 in ["ar_m4a1", "ar_m16a1", "ar_m16a4"]:
		var wm4: Dictionary = ws.get(wid_m4, {})
		_check(str(wm4.get("reload_audio", "")) == "reload_m4a1_m16"
			and str(wm4.get("reload_sound", "")).ends_with("reload_m4a1_m16.ogg"),
			"arme '%s' : rechargement reload_m4a1_m16.ogg attendu" % wid_m4)

	if _fails.is_empty():
		print("[TEST AUDIO] OK — %d sons déclarés, %d fichiers .ogg vérifiés, %d armes auditées" % [
			entries.size(), audio_files.size(), ws.size()])
		quit(0)
	else:
		for f in _fails:
			printerr("[TEST AUDIO] ÉCHEC : ", f)
		quit(1)
