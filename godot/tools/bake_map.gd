extends SceneTree
## Outil de pré-cuisson de carte (headless) :
##   godot --headless --path godot -s res://tools/bake_map.gd
## 1) Arène d'entraînement Sable 96 × 96 : construite avec ArenaBuilder (source
##    de vérité), figée dans res://maps/baked/sable_training.scn.
## 2) Grande carte Sable II (item 46) : 36 chunks de 200 m générés par
##    Sable2Generator puis pré-cuits dans res://maps/baked/sable/chunk_x_z.scn
##    + manifest.json (hash des sources, stats/budget par chunk).
## Le runtime ne régénère que si le bake est absent ou obsolète (hash).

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

	# --- Sable II : chunks de 200 m ------------------------------------------
	var ok := await _bake_sable2()
	quit(0 if ok else 1)


func _bake_sable2() -> bool:
	var t_all := Time.get_ticks_msec()
	var cfg: Dictionary = GameData.map_config("sable")
	if cfg.is_empty():
		printerr("[BAKE] Sable II : maps.json introuvable ou carte 'sable' absente")
		return false
	var layout := Sable2Generator.compute_layout(cfg)
	var dims: Dictionary = cfg.get("dimensions", {})
	var grid := int(dims.get("chunks_x", 6))
	var budget: Dictionary = cfg.get("chunk_budget", {})
	var dir_path := ProjectSettings.globalize_path(str(cfg.get("baked_dir", "res://maps/baked/sable")))
	DirAccess.make_dir_recursive_absolute(dir_path)
	var holder := Node3D.new()
	holder.name = "Sable2Bake"
	root.add_child(holder)
	var manifest_chunks: Dictionary = {}
	var over_budget := 0
	var total_bytes := 0
	for cz in range(grid):
		for cx in range(grid):
			var tc := Time.get_ticks_msec()
			var chunk := Sable2Generator.build_chunk(cfg, layout, cx, cz)
			var key := Sable2Generator.chunk_key(cx, cz)
			chunk.name = "Chunk_%d_%d" % [cx, cz]
			holder.add_child(chunk)
			await process_frame
			await process_frame
			var data: Dictionary = chunk.get_meta("chunk_data", {})
			var stats: Dictionary = data.get("stats", {})
			_own_recursive(chunk, chunk)
			var packed := PackedScene.new()
			var perr := packed.pack(chunk)
			var out_path := Sable2Generator.chunk_scene_path(cfg, cx, cz)
			var save_err := -1
			if perr == OK:
				save_err = ResourceSaver.save(packed, out_path)
			if perr != OK or save_err != OK:
				printerr("[BAKE] ÉCHEC chunk %s : pack=%d save=%d" % [key, perr, save_err])
				holder.queue_free()
				return false
			var bytes := FileAccess.get_file_as_bytes(out_path).size()
			total_bytes += bytes
			var dt_ms := Time.get_ticks_msec() - tc
			var over := false
			for metric in ["nodes", "triangles", "glb_props", "lights"]:
				if stats.has(metric) and int(stats[metric]) > int(budget.get(metric, 999999)):
					over = true
			if over:
				over_budget += 1
			manifest_chunks[key] = {
				"file": out_path.get_file(),
				"nodes": int(stats.get("nodes", 0)),
				"triangles": int(stats.get("triangles", 0)),
				"proc_tris": int(stats.get("proc_tris", 0)),
				"glb_tris": int(stats.get("glb_tris", 0)),
				"surfaces": int(stats.get("surfaces", 0)),
				"proc_surf": int(stats.get("proc_surf", 0)),
				"glb_surf": int(stats.get("glb_surf", 0)),
				"glb_props": int(stats.get("glb_props", 0)),
				"lights": int(stats.get("lights", 0)),
				"nav_polygons": int(data.get("nav_polygons", 0)),
				"poi": str(data.get("poi_id", "")),
				"bytes": bytes,
			}
			print("[BAKE] sable chunk_%s : %d nœuds, %d tris (proc %d + glb %d), %d surf (proc %d + glb %d), %d GLB, %d lumières, %d polys nav, %.0f Ko | %d ms%s" % [
				key, int(stats.get("nodes", 0)), int(stats.get("triangles", 0)),
				int(stats.get("proc_tris", 0)), int(stats.get("glb_tris", 0)),
				int(stats.get("surfaces", 0)), int(stats.get("proc_surf", 0)), int(stats.get("glb_surf", 0)),
				int(stats.get("glb_props", 0)), int(stats.get("lights", 0)),
				int(data.get("nav_polygons", 0)), float(bytes) / 1024.0, dt_ms,
				" [HORS BUDGET]" if over else ""])
			holder.remove_child(chunk)
			chunk.free()
			await process_frame
	var source_hash := Sable2Generator.compute_source_hash(cfg)
	var manifest := {
		"schema": 1, "map": "sable", "source_hash": source_hash,
		"chunk_size": float(dims.get("chunk_size", 200.0)), "grid": grid,
		"budget": budget,
		"chunks": manifest_chunks,
		"over_budget": over_budget,
		"total_bytes": total_bytes,
	}
	var f := FileAccess.open(Sable2Generator.manifest_path(cfg), FileAccess.WRITE)
	if f == null:
		printerr("[BAKE] ÉCHEC écriture manifest.json")
		holder.queue_free()
		return false
	f.store_string(JSON.stringify(manifest, "  "))
	f.close()
	print("[BAKE] Sable II : %d chunks, %d hors budget, %.1f Mo, %d ms | hash=%s" % [
		manifest_chunks.size(), over_budget, float(total_bytes) / 1048576.0,
		Time.get_ticks_msec() - t_all, source_hash.substr(0, 18)])
	holder.queue_free()
	await process_frame
	return over_budget == 0


func _cleanup(builder: ArenaBuilder) -> void:
	if is_instance_valid(builder):
		if builder.get_parent() != null:
			builder.get_parent().remove_child(builder)
		builder.free()
	MapMaterials.clear_cache()
	Sable2Generator.clear_cache()
	GameData.reset_cache()
