extends Node
## Autoload global « Game » (project.godot > [autoload]).
## Enregistre la table d'entrées dès le démarrage et accueillera l'état
## persistant (profil, loadout, préférences) dans les phases suivantes.

const VERSION := "0.1.0-slice"


func _ready() -> void:
	UserSettings.load_settings()
	GameSettings.register_inputs()


func _exit_tree() -> void:
	# Libère les matériaux/textures mis en cache statique avant la fermeture.
	MapMaterials.clear_cache()
