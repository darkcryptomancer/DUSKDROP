extends SceneTree
## Mesure de performance Sable II (mode fenêtré) :
##   godot --path godot -s res://tests/bench_sable.gd
## Affiche FPS, draw calls, primitives, objets, mémoire et temps d'image après stabilisation.

func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	GameSettings.register_inputs()
	var arena = (load("res://scenes/arena.tscn") as PackedScene).instantiate()
	arena.set_meta("map_id", "sable")
	root.add_child(arena)
	current_scene = arena
	var t0 := Time.get_ticks_msec()
	while arena.get("player") == null and Time.get_ticks_msec() - t0 < 30000:
		await process_frame
	for i in range(30):
		await process_frame
	# Regarde vers le POI (hôtel).
	var pl = arena.get("player")
	if pl != null:
		pl.set_physics_process(false)
		var cam: Camera3D = pl.camera if pl.get("camera") != null else null
		if cam != null:
			cam.current = true
	await create_timer(2.0).timeout
	var samples: Array = []
	for i in range(120):
		await process_frame
		samples.append(Performance.get_monitor(Performance.TIME_FPS))
	samples.sort()
	var med: float = samples[samples.size() / 2]
	print("[BENCH] FPS médian=%.1f min=%.1f max=%.1f" % [med, float(samples[0]), float(samples[samples.size() - 1])])
	print("[BENCH] draw_calls=%d primitives=%d objets=%d nodes=%d" % [
		int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)),
		int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)),
		int(Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME)),
		int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))])
	print("[BENCH] static_mem=%.1f Mo video_mem=%.1f Mo process=%.1f ms physics=%.1f ms" % [
		Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0,
		Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576.0,
		Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0,
		Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000.0])
	var sb = arena.get("builder")
	if sb != null:
		var vis := 0
		var surf := 0
		for key in sb.loaded_chunk_keys():
			var ch: Node3D = sb.get_node_or_null("Chunk_" + str(key))
			if ch != null and ch.visible:
				vis += 1
		print("[BENCH] chunks chargés=%d visibles=%d" % [sb.loaded_chunk_count(), vis])
	quit(0)
