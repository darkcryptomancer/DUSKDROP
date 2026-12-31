extends SceneTree
## Tests de la carte pré-cuite (bake) et du recyclage :
##   godot --headless --path godot -s res://tests/test_bake.gd
## Vérifie : scène pré-cuite présente/à jour, chargement et rebranchement
## complet (colliders, portes, vitres, cibles, caisses, échelles, coffres),
## parité avec le générateur GDScript, pools recyclés sans allocation de nœuds
## (trous de cibles, douilles, impacts, débris, éclats, chiffres de dégâts),
## et arène runtime utilisant bien le bake.

var _fails: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _check(cond: bool, msg: String) -> void:
	if not cond:
		_fails.append(msg)


func _count_nodes(n: Node) -> int:
	var c := 1
	for ch in n.get_children():
		c += _count_nodes(ch)
	return c


func _ids_of(arr: Array) -> Array:
	var out: Array = []
	for it in arr:
		if it is Dictionary:
			out.append((it["mesh"] as Object).get_instance_id())
		elif it is MeshInstance3D:
			out.append((it as Object).get_instance_id())
		elif it is Node:
			out.append((it as Object).get_instance_id())
	return out


func _silence_audio(n: Node) -> void:
	if n is AudioStreamPlayer:
		(n as AudioStreamPlayer).stop()
		(n as AudioStreamPlayer).stream = null
	elif n is AudioStreamPlayer3D:
		(n as AudioStreamPlayer3D).stop()
		(n as AudioStreamPlayer3D).stream = null
	for ch in n.get_children():
		_silence_audio(ch)


func _run() -> void:
	GameSettings.register_inputs()
	await process_frame

	# ------------------------------------------------------------------
	# 1) Fichier de bake + chargement + validité du hash de sources
	# ------------------------------------------------------------------
	var path := ArenaBuilder.BAKED_PATH
	_check(ResourceLoader.exists(path), "scène pré-cuite absente : %s" % path)
	var packed := load(path) as PackedScene
	_check(packed != null, "PackedScene illisible : %s" % path)
	if packed == null:
		_finish()
		return
	var baked := packed.instantiate() as ArenaBuilder
	_check(baked != null, "la scène pré-cuite ne porte pas ArenaBuilder")
	if baked == null:
		_finish()
		return
	_check(baked.has_baked_data(), "données de bake absentes")
	_check(baked.is_baked_current(), "bake obsolète (hash sources différent) : relancer tools/bake_map.gd")
	if not baked.is_baked_current():
		_finish()
		return
	root.add_child(baked)
	var meta: Dictionary = baked.build_sable()
	await process_frame

	# Comptages attendus (arène Sable 96 × 96)
	_check(baked.collision_body != null and baked.collision_body.get_child_count() == 432,
		"colliders pré-cuits = %d (432 attendu)" % (baked.collision_body.get_child_count() if baked.collision_body != null else -1))
	_check(baked.collider_surfaces.size() == 432, "collider_surfaces = %d (432 attendu)" % baked.collider_surfaces.size())
	_check(baked.doors.size() == 22, "portes pré-cuites = %d (22 attendu)" % baked.doors.size())
	_check(baked.glass_panes.size() == 49, "vitres pré-cuites = %d (49 attendu)" % baked.glass_panes.size())
	_check(baked.targets.size() == 12, "cibles pré-cuites = %d (12 attendu)" % baked.targets.size())
	_check(baked.breakables.size() == 37, "destructibles pré-cuits = %d (37 attendu)" % baked.breakables.size())
	_check(baked.posters.size() == 7, "affiches pré-cuites = %d (7 attendu)" % baked.posters.size())
	_check(baked.ladders.size() == 4, "échelles pré-cuites = %d (4 attendu)" % baked.ladders.size())
	_check(baked.lamp_lights.size() == 15, "lampes pré-cuites = %d (15 attendu)" % baked.lamp_lights.size())
	_check(baked.loot_chests.size() == 2, "coffres pré-cuits = %d (2 attendu)" % baked.loot_chests.size())
	_check(baked.radar_walls.size() > 0, "radar_walls pré-cuits vides")
	_check(str(meta.get("id", "")) == str(GameSettings.SABLE_ARENA["id"]), "meta.id incohérent")
	_check(baked.get_node_or_null("BuyStation0") != null and baked.get_node_or_null("BuyStation1") != null,
		"boutiques BuyStation0/1 absentes du bake")
	_check(baked.get_node_or_null("TrainingRoomPoster") != null, "TrainingRoomPoster absent du bake")

	# Surfaces des colliders (métadonnées par forme, ordre conservé)
	var has_surface_meta := true
	var has_metal := false
	var has_wood := false
	if baked.collision_body != null:
		var ci := 0
		for ch in baked.collision_body.get_children():
			if not (ch is CollisionShape3D) or not ch.has_meta("surface"):
				has_surface_meta = false
			var surf := str(ch.get_meta("surface", ""))
			if surf == "metal":
				has_metal = true
			elif surf == "wood":
				has_wood = true
			if ci < baked.collider_surfaces.size():
				_check(str(baked.collider_surfaces[ci]) == surf, "collider_surfaces[%d] != meta surface" % ci)
			else:
				_check(false, "collider_surfaces trop court")
			ci += 1
	_check(has_surface_meta, "métadonnée surface manquante sur un collider pré-cuit")
	_check(has_metal and has_wood, "surfaces metal/wood absentes des colliders pré-cuits")
	_check(baked.get_collider_surface(-1) == "concrete", "get_collider_surface(-1) != concrete")
	_check(baked.get_collider_surface(0, baked.collision_body) == baked.collider_surfaces[0],
		"get_collider_surface(0, WorldCollision) incohérent")
	var tmp_node := Node.new()
	_check(baked.get_collider_surface(0, tmp_node) == "concrete", "get_collider_surface(corps étranger) != concrete")
	tmp_node.free()

	# Portes : pivots valides + animation update_doors
	var doors_ok := true
	for d in baked.doors:
		var dp := d.get("pivot") as Node3D
		if dp == null or not is_instance_valid(dp):
			doors_ok = false
	_check(doors_ok, "pivot de porte invalide dans le bake")
	if not baked.doors.is_empty():
		var d0: Dictionary = baked.doors[0]
		baked.update_doors(Vector3(float(d0["cx"]), float(d0["base_y"]) + 1.0, float(d0["cz"])), 0.1)
		_check(int(d0["want"]) == 1 and float(d0["open"]) > 0.0, "porte pré-cuite : update_doors n'ouvre pas")
		baked.update_doors(Vector3(1000.0, 0.0, 1000.0), 0.1)

	# Vitres : body layer 2 + meta glass_index + casse
	var glass_ok := true
	for i in range(baked.glass_panes.size()):
		var g: Dictionary = baked.glass_panes[i]
		var gb := g.get("body") as StaticBody3D
		var gm := g.get("mesh") as MeshInstance3D
		var gs := g.get("shape") as CollisionShape3D
		if gb == null or gm == null or gs == null or gb.collision_layer != 2 \
				or int(gb.get_meta("glass_index", -1)) != i:
			glass_ok = false
	_check(glass_ok, "rebranchement des vitres pré-cuites incomplet")
	var glass_signal := [0]
	baked.glass_broken.connect(func(_p: Vector3, _n: Vector3) -> void: glass_signal[0] += 1)
	if not baked.glass_panes.is_empty():
		var g0: Dictionary = baked.glass_panes[0]
		var broke := baked.break_glass(0, g0["center"], Vector3(1, 0, 0))
		_check(broke and bool(g0["broken"]), "break_glass(0) échoue sur le bake")
		_check(glass_signal[0] == 1, "signal glass_broken non émis sur le bake")

	# Cibles : corps/meta + trous recyclés (même maillage/matériau, zéro nœud créé)
	var targets_ok := true
	var shared_mesh_id := -1
	var shared_mat_id := -1
	for i in range(baked.targets.size()):
		var t: Dictionary = baked.targets[i]
		var tb := t.get("body") as StaticBody3D
		var tp := t.get("pivot") as Node3D
		var hole := t.get("hole") as MeshInstance3D
		if tb == null or tp == null or hole == null or hole.visible \
				or int(tb.get_meta("target_index", -1)) != i or tb.collision_layer != 4:
			targets_ok = false
			continue
		if tp.get_node_or_null("TargetImage") == null:
			targets_ok = false
		if shared_mesh_id < 0:
			shared_mesh_id = hole.mesh.get_instance_id()
			shared_mat_id = hole.material_override.get_instance_id()
		elif hole.mesh.get_instance_id() != shared_mesh_id \
				or hole.material_override.get_instance_id() != shared_mat_id:
			targets_ok = false
	_check(targets_ok, "rebranchement des cibles/trous pré-cuits incomplet")
	var target_signal := [0]
	baked.target_knocked.connect(func(_p: Vector3, _n: Vector3, _d: float) -> void: target_signal[0] += 1)
	_check(baked._get_target_material() != null, "matériau cible indisponible après bake")
	_check(baked._get_target_material() == baked._get_target_material(), "matériau cible recréé à chaque appel")
	_check(baked._get_target_hole_material() != null, "matériau trou cible indisponible après bake")
	_check(baked._get_target_hole_material().get_instance_id() == shared_mat_id,
		"matériau trou non partagé avec les cibles")
	var tmat := baked._get_target_material()
	var tmat_shared := false
	for t in baked.targets:
		var img := (t["pivot"] as Node3D).get_node_or_null("TargetImage") as MeshInstance3D
		if img != null and img.material_override == tmat:
			tmat_shared = true
	_check(tmat_shared, "matériau cible du warmup non réutilisé depuis le bake")
	var nodes_before_target := _count_nodes(baked)
	if not baked.targets.is_empty():
		var t0: Dictionary = baked.targets[0]
		var pivot0 := t0["pivot"] as Node3D
		var hole0 := t0["hole"] as MeshInstance3D
		var pivot_children := pivot0.get_child_count()
		var cols := (t0["center"] as Vector3)
		var hit1 := baked.hit_target(0, cols + Vector3(0.0, 0.2, 0.0), Vector3(0, 0, 1), 33.0)
		var hit2 := baked.hit_target(0, cols, Vector3(0, 0, 1), 12.0)
		_check(hit1 and not hit2, "hit_target pré-cuit : premier hit=true / second=false attendu")
		_check(hole0.visible and pivot0.get_child_count() == pivot_children,
			"trou de cible non recyclé ou nœud créé au hit")
		_check(pivot0.get_node_or_null("TargetHole") == hole0, "trou de cible remplacé au hit")
		_check(hole0.position.z > 0.02, "trou de cible mal positionné")
		_check(target_signal[0] == 1, "signal target_knocked non émis")
		# Recyclage sur un second hit (cible réarmée)
		t0["down"] = false
		(t0["body"] as StaticBody3D).collision_layer = 4
		baked.hit_target(0, cols, Vector3(0, 0, 1), 10.0)
		_check(pivot0.get_child_count() == pivot_children and _count_nodes(baked) == nodes_before_target,
			"allocation de nœuds lors des tirs sur cible")
		_check((t0["hole"] as MeshInstance3D).get_instance_id() == hole0.get_instance_id(),
			"trou de cible recréé")

	# Destructibles : métadonnées + casse
	var breakables_ok := true
	for i in range(baked.breakables.size()):
		var b: Dictionary = baked.breakables[i]
		var bb := b.get("body") as StaticBody3D
		if bb == null or bb.get_meta("breakable_kind", "") != str(b["kind"]) \
				or int(bb.get_meta("breakable_index", -1)) != i:
			breakables_ok = false
	_check(breakables_ok, "rebranchement des destructibles pré-cuits incomplet")
	var break_signal := [0]
	baked.breakable_destroyed.connect(func(_p: Vector3, _k: String, _m: String) -> void: break_signal[0] += 1)
	if not baked.breakables.is_empty():
		var b0: Dictionary = baked.breakables[0]
		var b0_mesh := b0["mesh"] as Node3D
		_check(baked.break_breakable(0, b0["center"]) and bool(b0["down"]), "break_breakable(0) échoue sur le bake")
		_check(not b0_mesh.visible and (b0["body"] as StaticBody3D).collision_layer == 0,
			"destructible pré-cuit non masqué/désactivé")
		_check(break_signal[0] == 1, "signal breakable_destroyed non émis")
		_check(not baked.break_breakable(0, b0["center"]), "destructible déjà cassé accepté")

	# Affiches : matériaux warmup réutilisés depuis les affiches pré-cuites
	var poster_ok := true
	var poster_mats := [baked._get_poster_material(0), baked._get_poster_material(1), baked._get_poster_material(2)]
	_check(poster_mats[0] != null and poster_mats[2] != null, "matériaux d'affiches indisponibles après bake")
	for pm in poster_mats:
		var used := false
		for p in baked.posters:
			if p.material_override == pm:
				used = true
		if not used:
			poster_ok = false
	_check(poster_ok, "matériaux d'affiches recréés au lieu d'être réutilisés")
	_check(baked._get_poster_material(0) == poster_mats[0], "matériau d'affiche recréé entre deux appels")

	# Échelles
	_check(meta.get("ladders") is Array and (meta.get("ladders") as Array).size() == 4,
		"meta.ladders incorrect après bake")
	_check(baked.ladders.size() == 4 and int(baked.ladders[0].get("id", -1)) == 0,
		"échelles pré-cuites non rebranchées")

	# Coffres à loot : script LootChest, couvercles + lueur rebranchés, animation
	var chests_ok := true
	for c in baked.loot_chests:
		if not (c is LootChest):
			chests_ok = false
			continue
		var lc := c as LootChest
		if lc.lids.is_empty() or lc.glow == null or lc.hinge.y <= 0.0:
			chests_ok = false
	_check(chests_ok, "rebranchement des coffres pré-cuits incomplet")
	if not baked.loot_chests.is_empty() and baked.loot_chests[0] is LootChest:
		var chest := baked.loot_chests[0] as LootChest
		var lid := chest.lids[0]
		var base_xf := lid.transform
		chest.open_chest()
		chest._apply(1.0)
		_check(not lid.transform.is_equal_approx(base_xf), "couvercle de coffre pré-cuit inanimé")
		chest.close_chest()
		chest._apply(0.0)
		_check(lid.transform.is_equal_approx(base_xf), "couvercle de coffre non refermé")

	# ------------------------------------------------------------------
	# 2) Parité avec le générateur GDScript (source de vérité)
	# ------------------------------------------------------------------
	var gen := ArenaBuilder.new()
	gen.name = "ArenaGen"
	root.add_child(gen)
	var gen_meta := gen.build_sable()
	await process_frame
	await process_frame
	_check(gen.collision_body != null and gen.collision_body.get_child_count() == baked.collision_body.get_child_count(),
		"parité colliders bake/générateur")
	_check(gen.doors.size() == baked.doors.size(), "parité portes bake/générateur")
	_check(gen.glass_panes.size() == baked.glass_panes.size(), "parité vitres bake/générateur")
	_check(gen.targets.size() == baked.targets.size(), "parité cibles bake/générateur")
	_check(gen.breakables.size() == baked.breakables.size(), "parité destructibles bake/générateur")
	_check(gen.posters.size() == baked.posters.size(), "parité affiches bake/générateur")
	_check(gen.ladders.size() == baked.ladders.size(), "parité échelles bake/générateur")
	_check(gen.lamp_lights.size() == baked.lamp_lights.size(), "parité lampes bake/générateur")
	_check(gen.loot_chests.size() == baked.loot_chests.size(), "parité coffres bake/générateur")
	_check(str(gen_meta.get("spawns")) == str(meta.get("spawns")), "parité spawns bake/générateur")
	_check(str(gen_meta.get("sites")) == str(meta.get("sites")), "parité sites bake/générateur")
	_check(str(gen_meta.get("bounds")) == str(meta.get("bounds")), "parité bounds bake/générateur")
	_check(str(gen_meta.get("cells")) == str(meta.get("cells")), "parité cells bake/générateur")
	_check(str(gen_meta.get("radar_walls")) == str(meta.get("radar_walls")), "parité radar_walls bake/générateur")
	root.remove_child(gen)
	gen.free()
	await process_frame

	# ------------------------------------------------------------------
	# 3) Pools recyclés du joueur : douilles + impacts (zéro allocation)
	# ------------------------------------------------------------------
	var player := Player.new()
	player.name = "TestPlayer"
	root.add_child(player)
	player.setup_arena(Vector3.ZERO, 0.0, [])
	await process_frame
	_check(player._shells.size() == 36, "pool douilles = %d (36 attendu)" % player._shells.size())
	_check(player._impacts.size() == 64, "pool impacts = %d (64 attendu)" % player._impacts.size())
	var shells_hidden := true
	for s in player._shells:
		if (s["mesh"] as MeshInstance3D).visible:
			shells_hidden = false
	_check(shells_hidden, "douilles visibles avant tir")
	var impacts_hidden := true
	for mi in player._impacts:
		if (mi as MeshInstance3D).visible:
			impacts_hidden = false
	_check(impacts_hidden, "impacts visibles avant tir")
	var shell_ids_before := _ids_of(player._shells)
	var impact_ids_before := _ids_of(player._impacts)
	var shell_mesh_id: int = ((player._shells[0]["mesh"] as MeshInstance3D).mesh as Mesh).get_instance_id()
	var impact_mesh_id: int = (player._impacts[0] as MeshInstance3D).mesh.get_instance_id()
	var impact_mat_id: int = (player._impacts[0] as MeshInstance3D).material_override.get_instance_id()
	var nodes_before_shots := _count_nodes(root)
	for i in range(150):
		player._spawn_shell_casing()
	_check(player.has_active_shells(), "aucune douille active après tirs")
	_check(_ids_of(player._shells) == shell_ids_before, "pool douilles modifié au tir")
	_check(player._shell_cursor == 150 % 36, "curseur douilles = %d" % player._shell_cursor)
	_check(_count_nodes(root) == nodes_before_shots, "nœuds créés par les douilles")
	var shell_mesh_shared := true
	for s in player._shells:
		if (s["mesh"] as MeshInstance3D).mesh.get_instance_id() != shell_mesh_id:
			shell_mesh_shared = false
	_check(shell_mesh_shared, "douilles sans maillage partagé")
	for i in range(200):
		player._spawn_impact(Vector3(0.0, 1.0, -1.0), Vector3(0, 0, 1), "concrete" if i % 3 != 0 else "metal")
	_check(player.has_impacts() and player.has_active_puffs(), "impacts/poussières absents après tir")
	_check(_ids_of(player._impacts) == impact_ids_before, "pool impacts modifié au tir")
	_check(player._impact_cursor == 200 % 64 and player._impact_count == 200,
		"curseur/compteur impacts incohérents")
	_check(_count_nodes(root) == nodes_before_shots, "nœuds créés par les impacts")
	var impact_shared := true
	for mi in player._impacts:
		var m := mi as MeshInstance3D
		if m.mesh.get_instance_id() != impact_mesh_id \
				or m.material_override.get_instance_id() != impact_mat_id:
			impact_shared = false
	_check(impact_shared, "impacts sans maillage/matériau partagé")
	_silence_audio(player)
	player.queue_free()
	await process_frame
	await process_frame

	# ------------------------------------------------------------------
	# 4) Arène runtime : utilise le bake + pools débris/éclats/dégâts recyclés
	# ------------------------------------------------------------------
	var arena_packed := load("res://scenes/arena.tscn") as PackedScene
	var arena = arena_packed.instantiate()
	root.add_child(arena)
	await process_frame
	await process_frame
	_check(bool(arena.get("using_baked_scene")), "arena.tscn n'utilise pas la scène pré-cuite")
	var abuilder = arena.get("builder")
	_check(abuilder != null and abuilder is ArenaBuilder and (abuilder as ArenaBuilder).is_baked_current(),
		"builder runtime non issu du bake valide")
	_check(arena.get("player") != null and arena.get("hud") != null, "joueur/HUD absents de l'arène")
	var debris: Array = arena.get("_debris")
	var shards: Array = arena.get("_glass_shards")
	var dmg_fx: Array = arena.get("_dmg_fx")
	_check(debris.size() == 120, "pool débris = %d (120 attendu)" % debris.size())
	_check(shards.size() == 16, "pool éclats = %d (16 attendu)" % shards.size())
	_check(dmg_fx.size() == 6, "pool chiffres de dégâts = %d (6 attendu)" % dmg_fx.size())
	var arena_nodes_before := _count_nodes(root)
	for i in range(12):
		arena.call("_spawn_debris", Vector3(0.0, 1.0, 0.0), "crate" if i % 2 == 0 else "barrel",
			"crate" if i % 2 == 0 else "barrelRed")
	for i in range(5):
		arena.call("_on_glass_broken", Vector3(0.0, 1.0, 0.0), Vector3(0, 0, 1))
	for i in range(20):
		arena.call("_spawn_target_hit_fx", Vector3(0.0, 1.0, -2.0), Vector3(0, 0, 1), 25.0 + float(i))
	_check(_count_nodes(root) == arena_nodes_before, "allocation de nœuds dans les pools de destruction")
	var active_debris := 0
	for d in debris:
		if bool(d.get("active", false)):
			active_debris += 1
	_check(active_debris > 0 and active_debris <= 120, "débris actifs incohérents (%d)" % active_debris)
	_check(bool(arena.call("has_active_glass_shards")), "éclats de verre inactifs après casse")
	_check(bool(arena.call("has_active_dmg_fx")), "chiffres de dégâts inactifs après impact")
	_check(arena.get("_dmg_labels").size() == 6, "labels de dégâts pré-créés absents")
	_silence_audio(arena)
	arena.queue_free()
	await process_frame
	await process_frame

	# Nettoyage
	root.remove_child(baked)
	baked.free()
	await process_frame
	MapMaterials.clear_cache()
	GameData.reset_cache()
	await process_frame
	await create_timer(0.25).timeout
	_finish()


func _finish() -> void:
	if _fails.is_empty():
		print("[TEST BAKE] OK — bake pré-cuit valide, parité générateur, pools recyclés (0 allocation)")
		quit(0)
	else:
		for f in _fails:
			printerr("[TEST BAKE] ÉCHEC : ", f)
		quit(1)
