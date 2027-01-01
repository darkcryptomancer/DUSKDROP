extends SceneTree
## Test de fumée de la page de chargement :
## godot --headless --path godot -s res://tests/smoke_loading.gd
## 1) Chargement par défaut (terrain d'entraînement) : loading.tscn devient la
##    scène Arena après construction progressive, puis se libère d'elle-même.
## 2) Chargement de Sable II (item 46, GameSettings.pending_map_id = "sable") :
##    la page de chargement aboutit à l'arène Sable2Builder (chunks 3 × 3,
##    joueur au sol, achats/portes suivis) puis se libère aussi.

func _initialize() -> void:
	_run.call_deferred()


func _silence_audio(n: Node) -> void:
	if n is AudioStreamPlayer:
		(n as AudioStreamPlayer).stop()
		(n as AudioStreamPlayer).stream = null
	elif n is AudioStreamPlayer3D:
		(n as AudioStreamPlayer3D).stop()
		(n as AudioStreamPlayer3D).stream = null
	for ch in n.get_children():
		_silence_audio(ch)


func _free_arena(arena: Node) -> void:
	if arena == null or not is_instance_valid(arena):
		return
	_silence_audio(arena)
	arena.queue_free()
	for i in range(4):
		await process_frame
	await create_timer(0.25).timeout


func _run() -> void:
	GameSettings.register_inputs()
	GameSettings.pending_map_id = "training"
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
	var baked_ok := true
	if arena != null and arena.name == "Arena" and ResourceLoader.exists(ArenaBuilder.BAKED_PATH):
		baked_ok = bool(arena.get("using_baked_scene"))
	print("[SMOKE LOADING] scène courante=%s · page libérée=%s · carte pré-cuite=%s" % [
		str(arena.name) if arena != null else "null", str(loader_freed), str(baked_ok)])
	var ok := saw_arena and loader_freed and baked_ok
	var training_name := "Arena"
	await _free_arena(arena)
	current_scene = null

	# --- 2) Sable II par le lobby : pending_map_id = "sable" -----------------
	GameSettings.pending_map_id = "sable"
	var loading2 := (load("res://scenes/loading.tscn") as PackedScene).instantiate()
	root.add_child(loading2)
	current_scene = loading2
	var saw_sable := false
	var freed2 := false
	var t1 := Time.get_ticks_msec()
	while Time.get_ticks_msec() - t1 < 20000:
		await process_frame
		var cs2 := current_scene
		if cs2 != null and cs2.name == "Arena":
			saw_sable = true
			if not is_instance_valid(loading2):
				freed2 = true
				break
	var sarena := current_scene
	var sable_ok := false
	if saw_sable and sarena != null and sarena.get("builder") is Sable2Builder:
		var sb := sarena.get("builder") as Sable2Builder
		var paused_ok := GameSettings.pending_map_id == "training"
		for _i in range(20):
			await physics_frame
		var pl = sarena.get("player")
		var ppos := (pl as Node3D).global_position if pl != null else Vector3.ZERO
		var chunk_ok := (sb.loaded_chunk_count() == 9 and sb.pending_chunk_count() == 0
			and sb.doors.size() >= 20 and sb.buy_stations.size() >= 1
			and sb.loot_chests.size() >= 4 and sb.has_baked_chunks())
		sable_ok = freed2 and paused_ok and chunk_ok and str(sarena.get("map_id")) == "sable" \
			and pl != null and ppos.y >= -0.2 and ppos.y <= 0.45
		print("[SMOKE LOADING] Sable II : scène=%s libérée=%s map_id=%s chunks=%d portes=%d stations=%d coffres=%d joueur=(%.1f, %.2f, %.1f) baked=%s" % [
			str(sarena.name), str(freed2), str(sarena.get("map_id")), sb.loaded_chunk_count(),
			sb.doors.size(), sb.buy_stations.size(), sb.loot_chests.size(),
			ppos.x, ppos.y, ppos.z, str(sb.has_baked_chunks())])
	else:
		print("[SMOKE LOADING] Sable II : arène non atteinte (scène=%s)" % str(sarena.name) if sarena != null else "null")
	await _free_arena(sarena)
	GameSettings.pending_map_id = "training"
	ok = ok and sable_ok and training_name == "Arena"
	if ok:
		print("[SMOKE LOADING] OK")
	else:
		printerr("[SMOKE LOADING] ÉCHEC")
	quit(0 if ok else 1)
