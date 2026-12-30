extends SceneTree
## Test de fumée de la page de chargement :
## godot --headless --path godot -s res://tests/smoke_loading.gd
## Vérifie que loading.tscn devient la scène Arena après construction
## progressive, puis que la page de chargement se libère d'elle-même.

func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	GameSettings.register_inputs()
	var loading := (load("res://scenes/loading.tscn") as PackedScene).instantiate()
	root.add_child(loading)
	current_scene = loading
	var saw_arena := false
	var loader_freed := false
	var t0 := Time.get_ticks_msec()
	while Time.get_ticks_msec() - t0 < 15000:
		await process_frame
		var cs := current_scene
		if cs != null and cs.name == "Arena":
			saw_arena = true
			if not is_instance_valid(loading):
				loader_freed = true
				break
	var arena := current_scene
	print("[SMOKE LOADING] scène courante=%s · page libérée=%s" % [
		str(arena.name) if arena != null else "null", str(loader_freed)])
	var ok := saw_arena and loader_freed
	if arena != null and arena.name == "Arena":
		for child in arena.get_children():
			if child is AudioStreamPlayer:
				(child as AudioStreamPlayer).stop()
				(child as AudioStreamPlayer).stream = null
		arena.queue_free()
		for i in range(3):
			await process_frame
	if ok:
		print("[SMOKE LOADING] OK")
	else:
		printerr("[SMOKE LOADING] ÉCHEC")
	quit(0 if ok else 1)
