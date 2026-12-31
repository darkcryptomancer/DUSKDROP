extends Node
## Autoload global « Game » (project.godot > [autoload]).
## Charge au démarrage les réglages persistants (user://settings.cfg) et les
## profils joueur (ProfileStore : user://profiles.json + user://profiles/*.json,
## profil actif mémorisé), puis enregistre la table d'entrées.

## Version courante (lue depuis res://VERSION, synchronisée avec project.godot).
var VERSION: String = "0.0.0"


func _ready() -> void:
	VERSION = GameVersion.read_version()
	UserSettings.load_settings()
	GameSettings.register_inputs()
	# Réapplique les remappings clavier/manette sauvegardés APRÈS les défauts.
	KeybindSettings.apply_all()
	UserSettings.apply_language()
	UserSettings.apply_audio()
	UserSettings.apply_display()
	ProfileStore.ensure_loaded()


func _exit_tree() -> void:
	# Libère les matériaux/textures mis en cache statique avant la fermeture.
	MapMaterials.clear_cache()
