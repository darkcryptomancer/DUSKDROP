class_name GameVersion
extends RefCounted
## Version du jeu (SemVer) : fichier racine `res://VERSION` (source de vérité),
## synchronisé avec `application/config/version` de project.godot.
## Incrémenter à chaque mise à jour avec `python godot/tools/bump_version.py
## [patch|minor|major] "note"` (met à jour VERSION, project.godot et CHANGELOG.md).
## Convention : major = refonte/jalon majeur, minor = nouveau bloc de
## fonctionnalités (écran, système, carte), patch = correctifs/ajustements.

const VERSION_PATH := "res://VERSION"
const FALLBACK := "0.0.0"


## Chaîne de version brute sans préfixe (ex. "0.2.0").
static func read_version() -> String:
	if FileAccess.file_exists(VERSION_PATH):
		var f := FileAccess.open(VERSION_PATH, FileAccess.READ)
		if f != null:
			var text := f.get_as_text().strip_edges()
			f.close()
			if _valid_version(text):
				return text
	var setting := str(ProjectSettings.get_setting("application/config/version", FALLBACK))
	if _valid_version(setting):
		return setting
	return FALLBACK


## Version affichée (ex. "v0.2.0").
static func label() -> String:
	return "v" + read_version()


## "major.minor.patch" uniquement (les suffixes éventuels sont ignorés pour la comparaison).
static func parse_components(v: String) -> Array[int]:
	var base := v.split("-")[0]
	var parts := base.split(".")
	var out: Array[int] = [0, 0, 0]
	for i in range(mini(parts.size(), 3)):
		var p := parts[i]
		if p.is_valid_int():
			out[i] = maxi(0, int(p))
	return out


static func _valid_version(v: String) -> bool:
	if v == "":
		return false
	var base := v.split("-")[0]
	var parts := base.split(".")
	if parts.size() < 2 or parts.size() > 4:
		return false
	for p in parts:
		if p == "" or not p.is_valid_int():
			return false
	return true
