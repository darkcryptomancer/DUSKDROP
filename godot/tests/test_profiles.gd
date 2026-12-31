extends SceneTree
## Test headless des profils joueur multiples (ProfileStore) :
##   godot --headless --path godot -s res://tests/test_profiles.gd
## Vérifie : création/sélection/renommage/suppression de plusieurs profils dans
## un dossier isolé, état indépendant par profil (crédits/XP/inventaire/loadouts/
## camos/réglages), persistance après rechargement, profil actif mémorisé, profil
## par défaut, migration d'un ancien user://profile.json et des documents v0,
## récupération après index/fichier corrompu.

const BASE := "user://test_profiles"
const INDEX := "user://test_profiles/profiles.json"
const DIR := "user://test_profiles/profiles"
const LEGACY := "user://test_profiles/profile.json"

var _fails: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _check(cond: bool, msg: String) -> void:
	if not cond:
		_fails.append(msg)


func _remove_file(path: String) -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func _remove_tree(path: String) -> void:
	var abs_path := ProjectSettings.globalize_path(path)
	if not DirAccess.dir_exists_absolute(abs_path):
		return
	var dir := DirAccess.open(abs_path)
	if dir != null:
		dir.list_dir_begin()
		var fname := dir.get_next()
		while fname != "":
			if fname != "." and fname != "..":
				var child := path.path_join(fname)
				if DirAccess.dir_exists_absolute(ProjectSettings.globalize_path(child)):
					_remove_tree(child)
				else:
					DirAccess.remove_absolute(ProjectSettings.globalize_path(child))
			fname = dir.get_next()
		dir.list_dir_end()
	DirAccess.remove_absolute(abs_path)


func _reset_test_env() -> void:
	_remove_tree(BASE)
	ProfileStore.configure(INDEX, DIR, LEGACY)


func _write_text(path: String, text: String) -> void:
	var abs_path := ProjectSettings.globalize_path(path)
	DirAccess.make_dir_recursive_absolute(abs_path.get_base_dir())
	var f := FileAccess.open(path, FileAccess.WRITE)
	f.store_string(text)
	f.close()


func _read_json(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		return null
	var f := FileAccess.open(path, FileAccess.READ)
	var text := f.get_as_text()
	f.close()
	return JSON.parse_string(text)


func _run() -> void:
	# 1) Environnement vierge → profil par défaut créé et actif
	_reset_test_env()
	ProfileStore.load_profiles()
	_check(ProfileStore.count() == 1, "profil par défaut : count=%d (attendu 1)" % ProfileStore.count())
	_check(ProfileStore.active_id == "p1", "profil par défaut : id actif attendu p1")
	_check(ProfileStore.active_name() == ProfileStore.DEFAULT_NAME, "profil par défaut : nom attendu Player")
	_check(FileAccess.file_exists(INDEX), "index user://profiles.json non créé")
	_check(FileAccess.file_exists(DIR.path_join("p1.json")), "fichier du profil p1 non créé")
	_check(int(ProfileStore.get_value("credits", -1)) == 0
		and int(ProfileStore.get_value("xp", -1)) == 0
		and int(ProfileStore.get_value("level", -1)) == 1
		and ProfileStore.get_value("inventory") is Dictionary
		and ProfileStore.get_value("loadouts") is Array
		and ProfileStore.get_value("camos") is Dictionary
		and ProfileStore.get_value("settings") is Dictionary,
		"données par défaut du profil incomplètes")
	_check(ProfileStore.profile_list().size() == 1 and ProfileStore.has_profile("p1"),
		"profile_list/has_profile incorrects")

	# 2) Création de plusieurs profils (ids uniques, actif inchangé)
	var id_a := ProfileStore.create_profile("Alpha")
	var id_b := ProfileStore.create_profile("Bravo")
	_check(id_a != "" and id_b != "" and id_a != id_b and id_a != "p1",
		"ids de profils créés invalides : '%s', '%s'" % [id_a, id_b])
	_check(ProfileStore.count() == 3, "count après 2 créations = %d (attendu 3)" % ProfileStore.count())
	_check(ProfileStore.active_id == "p1", "create_profile ne doit pas changer le profil actif existant")
	_check(FileAccess.file_exists(DIR.path_join(id_a + ".json"))
		and FileAccess.file_exists(DIR.path_join(id_b + ".json")),
		"fichiers des profils créés absents")
	_check(ProfileStore.create_profile("  ") != "", "création avec nom vide (nom par défaut) refusée")
	_check(ProfileStore.count() == 4, "count après création nom vide = %d" % ProfileStore.count())
	var id_c: String = str(ProfileStore.profile_list()[3]["id"])
	_check(ProfileStore.profile_name(id_c) == "Player 4", "nom par défaut de création : %s" % ProfileStore.profile_name(id_c))

	# 3) Sélection + état indépendant par profil + sauvegarde
	_check(ProfileStore.switch_profile(id_a) and ProfileStore.active_id == id_a,
		"switch_profile vers Alpha a échoué")
	_check(ProfileStore.active_name() == "Alpha", "active_name après switch incorrect")
	_check(not ProfileStore.switch_profile("inexistant"), "switch vers profil inexistant accepté")
	ProfileStore.set_value("credits", 500)
	ProfileStore.set_value("xp", 120)
	ProfileStore.set_value("level", 3)
	ProfileStore.set_value("inventory", {"skin_sable": true})
	ProfileStore.set_value("loadouts", [{"primary": "ar_m4a1", "secondary": "usp"}])
	ProfileStore.set_value("camos", {"ar_m4a1": "camo_desert"})
	ProfileStore.set_value("settings", {"mouse_sensitivity": 1.5})
	_check(ProfileStore.save_active() == OK, "save_active (Alpha) a échoué")
	_check(ProfileStore.switch_profile(id_b), "switch vers Bravo a échoué")
	_check(int(ProfileStore.get_value("credits", -1)) == 0
		and int(ProfileStore.get_value("level", -1)) == 1
		and (ProfileStore.get_value("inventory") as Dictionary).is_empty(),
		"les données d'Alpha fuient dans Bravo")
	ProfileStore.set_value("credits", 42)
	_check(ProfileStore.save_active() == OK, "save_active (Bravo) a échoué")

	# 4) Renommage
	_check(ProfileStore.rename_profile(id_b, "Charlie"), "rename_profile a échoué")
	_check(ProfileStore.profile_name(id_b) == "Charlie", "nom après renommage incorrect")
	_check(not ProfileStore.rename_profile(id_b, "   "), "renommage avec nom vide accepté")
	_check(not ProfileStore.rename_profile("inexistant", "X"), "renommage d'un profil inexistant accepté")
	_check(ProfileStore.rename_profile(id_b, "Charlie"), "renommage idempotent refusé")

	# 5) Persistance après rechargement complet depuis le disque
	ProfileStore.reload_profiles()
	_check(ProfileStore.active_id == id_b, "profil actif non mémorisé après rechargement")
	_check(ProfileStore.active_name() == "Charlie", "nom du profil actif non rechargé")
	_check(int(ProfileStore.get_value("credits", -1)) == 42, "crédits de Bravo non rechargés")
	_check(ProfileStore.count() == 4, "count après rechargement = %d (attendu 4)" % ProfileStore.count())
	_check(ProfileStore.switch_profile(id_a), "switch Alpha après rechargement impossible")
	_check(int(ProfileStore.get_value("credits", -1)) == 500
		and int(ProfileStore.get_value("xp", -1)) == 120
		and int(ProfileStore.get_value("level", -1)) == 3
		and bool((ProfileStore.get_value("inventory") as Dictionary).get("skin_sable", false))
		and str((ProfileStore.get_value("loadouts") as Array)[0]["primary"]) == "ar_m4a1"
		and str((ProfileStore.get_value("camos") as Dictionary).get("ar_m4a1", "")) == "camo_desert"
		and absf(float((ProfileStore.get_value("settings") as Dictionary).get("mouse_sensitivity", 0.0)) - 1.5) < 1e-5,
		" état d'Alpha non persisté/rechargé")
	ProfileStore.reload_profiles()
	_check(ProfileStore.active_id == id_a and ProfileStore.active_name() == "Alpha",
		"profil actif Alpha non mémorisé après rechargement")

	# 6) Suppression sans écraser les autres profils ; suppression de l'actif
	_check(ProfileStore.switch_profile(id_b), "switch Charlie pour suppression")
	_check(ProfileStore.delete_profile(id_a), "suppression d'Alpha (non actif) a échoué")
	_check(not ProfileStore.has_profile(id_a), "Alpha toujours présent après suppression")
	_check(not FileAccess.file_exists(DIR.path_join(id_a + ".json")), "fichier d'Alpha non supprimé")
	_check(ProfileStore.active_id == id_b and ProfileStore.count() == 3,
		"la suppression d'un profil non actif a altéré l'actif/le nombre de profils")
	_check(int(ProfileStore.get_value("credits", -1)) == 42, "données de Charlie altérées par la suppression d'Alpha")
	var remaining := ProfileStore.profile_ids()
	_check(remaining.has(id_b) and remaining.has(id_c) and remaining.has("p1"),
		"profils restants incohérents après suppression")
	# Suppression du profil actif → bascule sur le suivant
	var before_count := ProfileStore.count()
	_check(ProfileStore.delete_profile(id_b), "suppression du profil actif Charlie a échoué")
	_check(ProfileStore.count() == before_count - 1 and ProfileStore.active_id != id_b
		and ProfileStore.has_profile(ProfileStore.active_id),
		"après suppression de l'actif : nouvel actif invalide")
	# Suppression de tous les profils → recrée un profil par défaut actif
	while ProfileStore.count() > 1:
		ProfileStore.delete_profile(ProfileStore.active_id)
	var last_id := ProfileStore.active_id
	_check(ProfileStore.delete_profile(last_id), "suppression du dernier profil a échoué")
	_check(ProfileStore.count() == 1 and ProfileStore.has_profile(ProfileStore.active_id)
		and ProfileStore.active_id != last_id
		and ProfileStore.active_name() == ProfileStore.DEFAULT_NAME,
		"suppression du dernier profil : profil par défaut non recréé")
	ProfileStore.reload_profiles()
	_check(ProfileStore.count() == 1 and ProfileStore.active_id != "" and ProfileStore.has_profile(ProfileStore.active_id),
		"profil par défaut non persistant après suppression du dernier")

	# 7) Import de l'ancien user://profile.json (mono-profil, sans "data")
	_reset_test_env()
	_write_text(LEGACY, JSON.stringify({
		"name": "Legacy",
		"credits": 1234,
		"xp": 55,
		"loadouts": [{"primary": "awp"}],
		"settings": {"mouse_sensitivity": 2.0},
	}))
	ProfileStore.load_profiles()
	_check(ProfileStore.count() == 1, "import legacy : count=%d (attendu 1)" % ProfileStore.count())
	_check(ProfileStore.active_name() == "Legacy", "import legacy : nom attendu Legacy")
	_check(int(ProfileStore.get_value("credits", -1)) == 1234
		and int(ProfileStore.get_value("xp", -1)) == 55
		and int(ProfileStore.get_value("level", -1)) == 1
		and str((ProfileStore.get_value("loadouts") as Array)[0]["primary"]) == "awp"
		and absf(float((ProfileStore.get_value("settings") as Dictionary).get("mouse_sensitivity", 0.0)) - 2.0) < 1e-5,
		"import legacy : données migrées incorrectes")
	_check(FileAccess.file_exists(LEGACY), "import legacy : fichier source supprimé (doit être conservé)")
	_check(FileAccess.file_exists(DIR.path_join(ProfileStore.active_id + ".json")),
		"import legacy : profil multi-fichier non créé")
	var legacy_doc: Variant = _read_json(DIR.path_join(ProfileStore.active_id + ".json"))
	_check(legacy_doc is Dictionary and int((legacy_doc as Dictionary).get("version", 0)) == ProfileStore.PROFILE_VERSION,
		"import legacy : version du profil non migrée")
	# Un second démarrage ne réimporte pas l'ancien fichier (pas de doublon)
	ProfileStore.reload_profiles()
	_check(ProfileStore.count() == 1, "import legacy : doublon créé au second chargement")

	# 8) Migration d'un document de profil v0 présent dans profiles/
	_reset_test_env()
	_write_text(DIR.path_join("p1.json"), JSON.stringify({
		"version": 0,
		"id": "p1",
		"name": "Old",
		"data": {"credits": 77, "xp": 10},
	}))
	ProfileStore.load_profiles()
	_check(ProfileStore.count() == 1 and ProfileStore.active_name() == "Old",
		"migration v0 : profil non chargé")
	_check(int(ProfileStore.get_value("credits", -1)) == 77
		and int(ProfileStore.get_value("xp", -1)) == 10
		and int(ProfileStore.get_value("level", -1)) == 1
		and ProfileStore.get_value("inventory") is Dictionary
		and ProfileStore.get_value("camos") is Dictionary
		and ProfileStore.get_value("settings") is Dictionary,
		"migration v0 : champs manquants non complétés")
	var migrated_doc: Variant = _read_json(DIR.path_join("p1.json"))
	_check(migrated_doc is Dictionary
		and int((migrated_doc as Dictionary).get("version", 0)) == ProfileStore.PROFILE_VERSION
		and ((migrated_doc as Dictionary).get("data") as Dictionary).has("level")
		and ((migrated_doc as Dictionary).get("data") as Dictionary).has("inventory"),
		"migration v0 : fichier non réécrit en version courante")

	# 9) Récupération : index corrompu → reconstruit depuis les fichiers
	var id_two := ProfileStore.create_profile("Two")
	_check(id_two != "", "création Two pour test de récupération")
	_write_text(INDEX, "ceci n'est pas du JSON [[[")
	ProfileStore.reload_profiles()
	_check(ProfileStore.count() == 2 and ProfileStore.has_profile("p1")
		and ProfileStore.has_profile(id_two) and ProfileStore.has_profile(ProfileStore.active_id),
		"index corrompu : profils non récupérés depuis le dossier")
	var repaired: Variant = _read_json(INDEX)
	_check(repaired is Dictionary and str((repaired as Dictionary).get("active_id", "")) == ProfileStore.active_id,
		"index corrompu : index non réparé")
	# Fichier de profil corrompu → ignoré sans plantage
	_write_text(DIR.path_join(id_two + ".json"), "{{{ corrompu")
	ProfileStore.reload_profiles()
	_check(ProfileStore.count() == 1 and ProfileStore.has_profile("p1")
		and ProfileStore.active_id == "p1",
		"profil corrompu : le profil valide p1 devrait rester actif")
	# Tout supprimer/corrompre → profil par défaut recréé
	_remove_file(DIR.path_join("p1.json"))
	_remove_file(INDEX)
	ProfileStore.reload_profiles()
	_check(ProfileStore.count() == 1 and ProfileStore.has_profile(ProfileStore.active_id),
		"stockage vide/corrompu : profil par défaut non recréé")

	# Nettoyage
	_remove_tree(BASE)
	ProfileStore.configure()
	await process_frame
	_finish()


func _finish() -> void:
	if _fails.is_empty():
		print("[TEST PROFILES] OK — profils multiples (création/sélection/renommage/suppression), état indépendant, persistance, actif, migration legacy/v0, récupération index corrompu")
		quit(0)
	else:
		for f in _fails:
			printerr("[TEST PROFILES] ÉCHEC : ", f)
		quit(1)
