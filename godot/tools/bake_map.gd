extends SceneTree
## Outil de pré-cuisson de carte (headless) :
##   godot --headless --path godot -s res://tools/bake_map.gd
## Construit l'arène Sable avec le générateur GDScript (source de vérité),
## fige les nœuds dans une scène PackedScene et enregistre les références
## d'exécution (portes, vitres, cibles, caisses, affiches...) sous forme de
## chemins de nœuds. Le runtime ne régénère la carte que si le bake est absent
## ou obsolète (hash des sources).
##
## Sortie : res://maps/baked/sable_training.scn (ArenaBuilder.BAKED_PATH).

const OUT_PATH := "res://maps/baked/sable_training.scn"


func _initialize() -> void:
	_run.call_deferred()


func _own_recursive(n: Node, owner_node: Node) -> void:
	for ch in n.get_children():
		ch.owner = owner_node
		# Conserve les scènes GLB instanciées comme sous-scènes (instance=ExtResource)
		# au lieu de les aplatir : évite de référencer directement leurs
		# sous-ressources (ArrayMesh/matériaux) depuis le .scn pré-cuit, ce qui
		# provoquait des ressources retenues au chargement/à la sortie.
		if ch.scene_file_path != "":
			continue
		_own_recursive(ch, owner_node)


func _count_nodes(n: Node) -> int:
	var c := 1
	for ch in n.get_children():
		c += _count_nodes(ch)
	return c


func _run() -> void:
	var t0 := Time.get_ticks_msec()
	var builder := ArenaBuilder.new()
	builder.name = "Arena"
	root.add_child(builder)
	builder.build_sable()
	# Laisse le MessageQueue libérer les nœuds fusionnés/écartés (queue_free).
	await process_frame
	await process_frame
	var t_build := Time.get_ticks_msec() - t0

	builder.make_bake_data()
	builder.baked_source_hash = ArenaBuilder.compute_bake_source_hash()
	_own_recursive(builder, builder)
	var t1 := Time.get_ticks_msec()
	var packed := PackedScene.new()
	var perr := packed.pack(builder)
	if perr != OK:
		printerr("[BAKE] ÉCHEC pack() : %d" % perr)
		_cleanup(builder)
		quit(1)
		return
	var dir_path := ProjectSettings.globalize_path(OUT_PATH.get_base_dir())
	DirAccess.make_dir_recursive_absolute(dir_path)
	var save_err := ResourceSaver.save(packed, OUT_PATH)
	if save_err != OK:
		printerr("[BAKE] ÉCHEC sauvegarde %s : %d" % [OUT_PATH, save_err])
		_cleanup(builder)
		quit(1)
		return
	var t_pack := Time.get_ticks_msec() - t1
	print("[BAKE] %s : %d nœuds, %d colliders, %d portes, %d vitres, %d cibles, %d destructibles, %d affiches, %d échelles, %d coffres | build=%d ms pack+save=%d ms | %.2f Mo | hash=%s" % [
		OUT_PATH, _count_nodes(builder), builder.collision_body.get_child_count() if builder.collision_body != null else 0,
		builder.doors.size(), builder.glass_panes.size(), builder.targets.size(),
		builder.breakables.size(), builder.posters.size(), builder.ladders.size(),
		builder.loot_chests.size(), t_build, t_pack,
		float(FileAccess.get_file_as_bytes(OUT_PATH).size()) / 1048576.0,
		builder.baked_source_hash.substr(0, 18)])
	_cleanup(builder)
	quit(0)


func _cleanup(builder: ArenaBuilder) -> void:
	if is_instance_valid(builder):
		if builder.get_parent() != null:
			builder.get_parent().remove_child(builder)
		builder.free()
	MapMaterials.clear_cache()
	GameData.reset_cache()
