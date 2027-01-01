class_name Sable2Builder
extends ArenaBuilder
## Construit et streame la carte Battle Royale Sable II (item 46 TODO-PLAN) :
## - monde 1200 m : sol sable texturé, réseau routier Innerscene (modules
##   two-lane avec trottoirs + carrefours 4 voies + passages piétons), ponts
##   (arche en pierre au-dessus du périphérique, passerelle piétonne), décor
##   lointain non jouable (dunes, mesas, montagnes) ;
## - chunks de 200 m (`res://maps/baked/sable/chunk_x_z.scn`) chargés en 3 × 3
##   autour du joueur (threadé `ResourceLoader.load_threaded_request`), un
##   chunk instancié par image, le reste déchargé ; repli générateur GDScript ;
## - tableaux d'exécution reconstruits à partir de caches par chunk (aucune
##   résolution de NodePath à chaque changement de chunk).

const MAP_ID := "sable"
const STREAM_RADIUS := 1

var cfg: Dictionary = {}
var layout: Dictionary = {}
var buy_stations: Array = []

var _chunks: Dictionary = {}        # "x_z" -> Node3D
var _chunk_data: Dictionary = {}    # "x_z" -> Dictionary (méta chunk_data)
var _chunk_runtime: Dictionary = {} # "x_z" -> Dictionary (entrées résolues)
var _pending: Dictionary = {}       # "x_z" -> String (chemin en chargement threadé)
var _desired: Dictionary = {}       # "x_z" -> Vector2i
var _cell := Vector2i(-99, -99)
var _use_baked := false
var _runtime_dirty := false
var _world_colliders: Array = []
var _stream_pos := Vector3.ZERO
var _instantiate_wait := 0


func build_sable() -> Dictionary:
	cfg = GameData.map_config(MAP_ID)
	if cfg.is_empty():
		cfg = {}
	layout = Sable2Generator.compute_layout(cfg)
	var dims: Dictionary = cfg.get("dimensions", {})
	var ph := float(dims.get("playable_half", Sable2Generator.PLAYABLE_HALF))
	var size := float(dims.get("size", Sable2Generator.WORLD_HALF * 2.0))

	meta = {
		"id": MAP_ID, "name": "Sable II", "map_id": MAP_ID,
		"spawns": {"CT": [], "T": []}, "sites": [],
		"bounds": {"min_x": -ph, "max_x": ph, "min_z": -ph, "max_z": ph},
		"radar_walls": radar_walls, "buy_stations": buy_stations,
		"pois": [], "zone": cfg.get("zone", {}), "size": size,
		"streaming": true,
	}
	for sp in cfg.get("spawns", []):
		if not (sp is Dictionary):
			continue
		var sd: Dictionary = sp
		meta["spawns"]["CT"].append(Vector3(float(sd.get("x", 0.0)), 0.06, float(sd.get("z", 0.0))))
	var spawns: Array = cfg.get("spawns", [])
	if not spawns.is_empty():
		var first: Dictionary = spawns[0]
		meta["player_spawn"] = Vector3(float(first.get("x", 0.0)), 0.06, float(first.get("z", 0.0)))
		meta["player_yaw"] = float(first.get("yaw", 0.0))
	for p in layout.get("pois", []):
		var pd: Dictionary = p
		meta["pois"].append({
			"id": str(pd.get("id", "")), "name": str(pd.get("name", "")),
			"name_en": str(pd.get("name_en", "")),
			"x": float(pd.get("x", 0.0)), "z": float(pd.get("z", 0.0)),
			"radius": float(pd.get("radius", 64.0)),
			"weight": float(pd.get("weight", 1.0)), "hot": bool(pd.get("hot", false)),
		})

	collision_body = StaticBody3D.new()
	collision_body.name = "WorldCollision"
	add_child(collision_body)

	_build_world_ground()
	_build_world_roads()
	_build_world_landmarks()
	_build_distant_terrain()

	_detect_baked()
	var sp_pos: Vector3 = meta.get("player_spawn", Vector3.ZERO)
	_desired.clear()
	_cell = Sable2Generator.chunk_of(sp_pos.x, sp_pos.z)
	_fill_desired(_cell)
	for key in _desired:
		var pair: Vector2i = _desired[key]
		load_chunk_sync(pair.x, pair.y)
	_rebuild_runtime()
	meta["radar_walls"] = radar_walls
	meta["buy_stations"] = buy_stations
	return meta


func map_size() -> float:
	var dims: Dictionary = cfg.get("dimensions", {})
	return float(dims.get("size", Sable2Generator.WORLD_HALF * 2.0))


# ===========================================================================
# Monde : sol, routes Innerscene, ponts, décor lointain
# ===========================================================================
func _build_world_ground() -> void:
	var ground_size := 2600.0
	var plane := PlaneMesh.new()
	plane.size = Vector2(ground_size, ground_size)
	var mi := MeshInstance3D.new()
	mi.name = "Ground"
	mi.mesh = plane
	mi.material_override = MapMaterials.get_tex_mat("ground_sand_ph", 190, 190,
		{"roughness": 0.96, "normal_scale": 0.72, "fallback": Color("#d8c39d"), "tint": Color("#d9c49e")})
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	_add_collider(Vector3(0.0, -1.0, 0.0), Vector3(ground_size, 2.0, ground_size), Basis.IDENTITY, "concrete")


func _model_xf(path: String, x: float, y: float, z: float, yaw: float, opts: Dictionary = {}) -> Transform3D:
	var info: Dictionary = Sable2Generator.ChunkBuilder._model_parts(path)
	var raw: AABB = info.get("raw", AABB())
	if raw.size.y <= 0.0001:
		return Transform3D(Basis.IDENTITY, Vector3(x, y, z))
	var s := 1.0
	if opts.has("height"):
		s = float(opts["height"]) / raw.size.y
	elif opts.has("width_x"):
		s = float(opts["width_x"]) / maxf(0.01, raw.size.x)
	elif opts.has("span"):
		s = float(opts["span"]) / maxf(0.01, maxf(raw.size.x, raw.size.z))
	elif opts.has("scale"):
		s = float(opts["scale"])
	var center := raw.get_center()
	var norm := Transform3D(Basis.IDENTITY, Vector3(-center.x, -raw.position.y, -center.z))
	var world := Transform3D(Basis(Vector3.UP, yaw) * Basis.from_scale(Vector3(s, s, s)), Vector3(x, y, z))
	return world * norm


## Fusionne une liste de modèles GLB ([chemin, Transform3D]) en un ArrayMesh
## multi-surfaces (un matériau par surface) : 1 nœud, peu de draw calls.
func _make_batch_mesh(items: Array) -> ArrayMesh:
	var groups: Dictionary = {}
	for it in items:
		var path := str(it[0])
		var xf: Transform3D = it[1]
		var info: Dictionary = Sable2Generator.ChunkBuilder._model_parts(path)
		if not bool(info.get("ok", false)):
			continue
		for part in (info["parts"] as Array):
			var mat: Material = part[3]
			var key := mat.get_instance_id()
			if not groups.has(key):
				groups[key] = {"mat": mat, "items": []}
			(groups[key]["items"] as Array).append([part[0] as Mesh, int(part[1]), xf * (part[2] as Transform3D)])
	var mesh := ArrayMesh.new()
	for key in groups:
		var grp: Dictionary = groups[key]
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for it2 in (grp["items"] as Array):
			st.append_from(it2[0] as Mesh, int(it2[1]), it2[2] as Transform3D)
		var tmp := st.commit()
		if tmp == null:
			continue
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, tmp.surface_get_arrays(0))
		mesh.surface_set_material(mesh.get_surface_count() - 1, grp["mat"] as Material)
	return mesh


func _add_world_batch(batch_name: String, items: Array, cast_shadow: bool = false, vis_end: float = 0.0) -> MeshInstance3D:
	var mesh := _make_batch_mesh(items)
	if mesh.get_surface_count() == 0:
		return null
	var mi := MeshInstance3D.new()
	mi.name = batch_name
	mi.mesh = mesh
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if cast_shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if vis_end > 0.0:
		mi.visibility_range_end = vis_end
	add_child(mi)
	return mi


func _build_world_roads() -> void:
	# Modules routiers Innerscene 12 × 12 m (chaussée 8 m + trottoirs 1,85 m +
	# bordures) ; carrefours 4 voies aux 25 intersections.
	var road := "res://assets/models/env/innerscene/road_two_lane.glb"
	var lines: Array = Sable2Generator.ROAD_LINES
	var road_y := -0.08
	var li := 0
	for c in lines:
		# Axe nord-sud (modules le long de Z).
		var items_ns: Array = []
		var zf := -600.0
		while zf <= 600.0:
			var near := false
			for lc in lines:
				if absf(zf - float(lc)) < 0.5:
					near = true
					break
			if not near:
				items_ns.append([road, _model_xf(road, float(c), road_y, zf, 0.0)])
			zf += 12.0
		_add_world_batch("RoadNS_%d" % li, items_ns, false, 950.0)
		# Axe est-ouest (modules le long de X, rotation 90°).
		var items_ew: Array = []
		var xf2 := -600.0
		while xf2 <= 600.0:
			var near2 := false
			for lc in lines:
				if absf(xf2 - float(lc)) < 0.5:
					near2 = true
					break
			if not near2:
				items_ew.append([road, _model_xf(road, xf2, road_y, float(c), PI * 0.5)])
			xf2 += 12.0
		_add_world_batch("RoadEW_%d" % li, items_ew, false, 950.0)
		li += 1
	# Carrefours : dalles asphalte + trottoirs d'angle + passages piétons
	# (fusionnés en un seul MeshInstance multi-surfaces, ~300 tris par croisement).
	var parts: Array = []
	for ix in lines:
		for iz in lines:
			var cx := float(ix)
			var cz := float(iz)
			parts.append(["asphalt", Vector3(cx, 0.015, cz), Vector3(12.25, 0.03, 12.25)])
			for sx in [-4.95, 4.95]:
				for sz in [-4.95, 4.95]:
					parts.append(["sidewalk", Vector3(cx + sx, 0.085, cz + sz), Vector3(2.3, 0.17, 2.3)])
			# Passages piétons (4 bandes par bras).
			for k in range(4):
				var off := -2.4 + float(k) * 1.6
				parts.append(["paintWhite", Vector3(cx + off, 0.036, cz + 4.35), Vector3(0.56, 0.012, 1.9)])
				parts.append(["paintWhite", Vector3(cx + off, 0.036, cz - 4.35), Vector3(0.56, 0.012, 1.9)])
				parts.append(["paintWhite", Vector3(cx + 4.35, 0.036, cz + off), Vector3(1.9, 0.012, 0.56)])
				parts.append(["paintWhite", Vector3(cx - 4.35, 0.036, cz + off), Vector3(1.9, 0.012, 0.56)])
	var cmesh := Sable2Generator.build_parts_mesh(parts)
	if cmesh.get_surface_count() > 0:
		var cmi := MeshInstance3D.new()
		cmi.name = "Crossings"
		cmi.mesh = cmesh
		cmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(cmi)


func _build_world_landmarks() -> void:
	# Pont en arche de pierre (trois arches, 52,3 m) au-dessus du périphérique sud.
	var arch := "res://assets/models/env/innerscene/bridge_arch.glb"
	if ResourceLoader.exists(arch):
		_add_world_batch("BridgeArch", [[arch, _model_xf(arch, -108.0, -1.2, 432.0, PI * 0.5)]], true, 0.0)
		# Piles hors chaussée (sous les arches latérales) pour la collision.
		for sgn in [-1.0, 1.0]:
			_add_world_box_collider("concrete", Vector3(-108.0, 2.2, 432.0 + float(sgn) * 8.8), Vector3(10.4, 4.4, 3.4))
	# Passerelle piétonne au-dessus de l'avenue centrale (vieille ville ↔ hôpital).
	var foot := "res://assets/models/env/innerscene/bridge_footbridge.glb"
	if ResourceLoader.exists(foot):
		_add_world_batch("Footbridge", [[foot, _model_xf(foot, 0.0, 0.0, -100.0, 0.0)]], true, 0.0)
	# Feux et panneaux de rue aux abords des carrefours centraux.
	var light := "res://assets/models/env/innerscene/traffic_light.glb"
	var sign_p := "res://assets/models/env/innerscene/street_name_sign.glb"
	var props: Array = []
	if ResourceLoader.exists(light):
		var ks := 0
		for ix in [-216.0, 0.0, 216.0]:
			for iz in [-216.0, 0.0, 216.0]:
				if ix == 0.0 and iz == 0.0:
					continue
				props.append([light, _model_xf(light, float(ix) + 10.6, -0.02, float(iz) + 10.6, 2.4, {})])
				ks += 1
				if ks >= 8:
					break
			if ks >= 8:
				break
	if ResourceLoader.exists(sign_p):
		for i in range(6):
			var ang := float(i) / 6.0 * TAU
			props.append([sign_p, _model_xf(sign_p, cos(ang) * 30.0, -0.02, sin(ang) * 30.0 + 100.0, ang, {})])
	if not props.is_empty():
		_add_world_batch("StreetSignals", props, false, 280.0)


func _add_world_box_collider(surface: String, center: Vector3, size: Vector3) -> void:
	var shape := BoxShape3D.new()
	shape.size = size
	var cs := CollisionShape3D.new()
	cs.name = "WorldCol_%d" % _world_colliders.size()
	cs.shape = shape
	cs.position = center
	cs.set_meta("surface", surface)
	collision_body.add_child(cs)
	_world_colliders.append(cs)
	collider_surfaces.append(surface)


func _terrain_height(ang: float, r: float, layer: int) -> float:
	if layer == 0:
		# Dunes basses (560 → 900 m).
		var env := smoothstep(560.0, 660.0, r) * (1.0 - smoothstep(800.0, 940.0, r))
		var n := 14.0 + 9.0 * sin(ang * 3.0 + 0.8) + 6.0 * sin(ang * 7.3 + 1.9) + 4.0 * sin(ang * 13.0 + r * 0.03)
		return n * env
	elif layer == 1:
		# Mesas / falaises (880 → 1220 m).
		var hmax := 48.0 + 32.0 * sin(ang * 2.0 + 0.4) + 22.0 * sin(ang * 5.0 + 1.1) + 12.0 * sin(ang * 9.0 + 2.2)
		hmax = maxf(18.0, hmax)
		var cliff := smoothstep(900.0, 960.0, r)
		var plateau := 1.0 - smoothstep(1140.0, 1260.0, r) * 0.55
		var ripple := 3.0 * sin(ang * 17.0 + r * 0.04) * cliff
		return (hmax * cliff + 8.0 * smoothstep(880.0, 980.0, r)) * plateau + ripple
	else:
		# Montagnes lointaines (1180 → 1650 m).
		var hfar := 85.0 + 42.0 * sin(ang * 2.4 + 1.7) + 26.0 * sin(ang * 6.1 + 0.3) + 14.0 * sin(ang * 11.0 + 2.8)
		hfar = maxf(35.0, hfar)
		var env2 := smoothstep(1180.0, 1370.0, r)
		return hfar * env2 + 18.0 * env2 * sin(ang * 15.0 + r * 0.02)


func _make_terrain_ring(ring_name: String, r0: float, r1: float, radials: int, layer: int,
		mat_key: String, tile: float, segs: int = 112) -> void:
	var verts := PackedVector3Array()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	for ri in range(radials + 1):
		var r := lerpf(r0, r1, float(ri) / float(radials))
		for si in range(segs):
			var ang := float(si) / float(segs) * TAU
			var h := _terrain_height(ang, r, layer)
			if ri == 0:
				h = 0.0
			var x := cos(ang) * r
			var z := sin(ang) * r
			verts.append(Vector3(x, h, z))
			uvs.append(Vector2(x / tile, z / tile))
	for ri in range(radials):
		for si in range(segs):
			var a := ri * segs + si
			var b := ri * segs + (si + 1) % segs
			var c := (ri + 1) * segs + si
			var d := (ri + 1) * segs + (si + 1) % segs
			indices.append_array(PackedInt32Array([a, c, b, b, c, d]))
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.create_from_arrays(arrays, Mesh.PRIMITIVE_TRIANGLES)
	st.generate_normals()
	var mesh := st.commit()
	if mesh == null:
		return
	var mi := MeshInstance3D.new()
	mi.name = ring_name
	mi.mesh = mesh
	mi.material_override = Sable2Generator.material_for(mat_key)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)


func _build_distant_terrain() -> void:
	_make_terrain_ring("DistantDunes", 540.0, 950.0, 5, 0, "groundRocks", 16.0)
	_make_terrain_ring("DistantMesas", 860.0, 1250.0, 7, 1, "terracottaDark", 7.0)
	_make_terrain_ring("DistantPeaks", 1120.0, 1650.0, 6, 2, "groundSand", 24.0)
	# Quelques reliefs éloignés supplémentaires (pics rocheux) pour la silhouette.
	var items: Array = []
	var rock_path := "res://assets/models/env/nature/rock_4.glb"
	if not ResourceLoader.exists(rock_path):
		return
	for i in range(14):
		var ang := float(i) / 14.0 * TAU + 0.25
		var dist := 680.0 + float(i % 3) * 90.0
		var x := cos(ang) * dist
		var z := sin(ang) * dist
		var h := 16.0 + float(i % 4) * 7.0
		items.append([rock_path, _model_xf(rock_path, x, -2.0, z, ang * 1.7, {"height": h})])
	_add_world_batch("DistantOutcrops", items, false, 0.0)


# ===========================================================================
# Chunks : détection du bake, chargement / déchargement, streaming
# ===========================================================================
func _detect_baked() -> void:
	_use_baked = false
	var mpath := Sable2Generator.manifest_path(cfg)
	if not FileAccess.file_exists(mpath):
		return
	var raw := FileAccess.get_file_as_string(mpath)
	var parsed: Variant = JSON.parse_string(raw)
	if not (parsed is Dictionary):
		return
	var manifest: Dictionary = parsed
	var hash_src := Sable2Generator.compute_source_hash(cfg)
	if OS.has_feature("template") or str(manifest.get("source_hash", "")) == hash_src:
		_use_baked = true


func has_baked_chunks() -> bool:
	return _use_baked


func chunk_total() -> int:
	var grid := int((cfg.get("dimensions", {}) as Dictionary).get("chunks_x", 6))
	return grid * grid


func _fill_desired(cell: Vector2i) -> void:
	_desired.clear()
	var grid := int((cfg.get("dimensions", {}) as Dictionary).get("chunks_x", 6))
	for dz in range(-STREAM_RADIUS, STREAM_RADIUS + 1):
		for dx in range(-STREAM_RADIUS, STREAM_RADIUS + 1):
			var nx := cell.x + dx
			var nz := cell.y + dz
			if nx < 0 or nx >= grid or nz < 0 or nz >= grid:
				continue
			_desired[Sable2Generator.chunk_key(nx, nz)] = Vector2i(nx, nz)


func load_chunk_sync(cx: int, cz: int) -> Node3D:
	var key := Sable2Generator.chunk_key(cx, cz)
	if _chunks.has(key):
		return _chunks[key] as Node3D
	var chunk: Node3D = null
	var path := Sable2Generator.chunk_scene_path(cfg, cx, cz)
	if _use_baked and ResourceLoader.exists(path):
		var packed := load(path) as PackedScene
		if packed != null:
			chunk = packed.instantiate() as Node3D
	if chunk == null:
		chunk = Sable2Generator.build_chunk(cfg, layout, cx, cz)
	chunk.name = "Chunk_%d_%d" % [cx, cz]
	add_child(chunk)
	_register_chunk(key, chunk)
	return chunk


func load_all_chunks_sync() -> void:
	var grid := int((cfg.get("dimensions", {}) as Dictionary).get("chunks_x", 6))
	for cz in range(grid):
		for cx in range(grid):
			load_chunk_sync(cx, cz)
	_rebuild_runtime()


func unload_all_chunks() -> void:
	for key in _chunks.keys():
		var ch: Node3D = _chunks[key]
		if is_instance_valid(ch):
			ch.queue_free()
	_chunks.clear()
	_chunk_data.clear()
	_chunk_runtime.clear()
	_pending.clear()
	_rebuild_runtime()


func loaded_chunk_keys() -> Array:
	var keys: Array = _chunks.keys()
	keys.sort()
	return keys


func loaded_chunk_count() -> int:
	return _chunks.size()


func pending_chunk_count() -> int:
	return _pending.size()


func _register_chunk(key: String, chunk: Node3D) -> void:
	_chunks[key] = chunk
	var data: Dictionary = chunk.get_meta("chunk_data", {})
	_chunk_data[key] = data
	_chunk_runtime[key] = _resolve_chunk_runtime(chunk, data)
	_runtime_dirty = true
	_update_chunk_visibility()


## N'affiche que les chunks proches du joueur (rayon 238 m) : les chunks
## diagonaux du 3 × 3 restent chargés (collisions, portes, tests) mais ne sont
## plus rendus, ce qui divise par ~2 les draw calls et les triangles affichés.
func _update_chunk_visibility() -> void:
	var dims: Dictionary = cfg.get("dimensions", {})
	var wh := float(dims.get("size", 1200.0)) * 0.5
	var cs := float(dims.get("chunk_size", 200.0))
	for key in _chunks:
		var ch: Node3D = _chunks[key]
		if not is_instance_valid(ch):
			continue
		var parts := str(key).split("_")
		if parts.size() != 2:
			continue
		var center := Sable2Generator.chunk_center(int(parts[0]), int(parts[1]), wh, cs)
		var dx := center.x - _stream_pos.x
		var dz := center.y - _stream_pos.z
		ch.visible = (dx * dx + dz * dz) <= 238.0 * 238.0


func _resolve_chunk_runtime(chunk: Node3D, data: Dictionary) -> Dictionary:
	var out := {"doors": [], "glass": [], "breakables": [], "loot": [], "lamps": [], "ladders": [], "radar": [], "buy": []}
	for e in data.get("doors", []):
		var dd: Dictionary = e
		out["doors"].append({
			"pivot": chunk.get_node_or_null(NodePath(str(dd.get("pivot_path", "")))) as Node3D,
			"hinge_x": float(dd.get("hinge_x", 0.0)), "hinge_z": float(dd.get("hinge_z", 0.0)),
			"base_y": float(dd.get("base_y", 0.0)), "along_x": bool(dd.get("along_x", true)),
			"width": float(dd.get("width", 1.75)), "height": float(dd.get("height", 2.35)),
			"cx": float(dd.get("cx", 0.0)), "cz": float(dd.get("cz", 0.0)),
			"yaw": float(dd.get("base_yaw", 0.0)), "base_yaw": float(dd.get("base_yaw", 0.0)),
			"open": 0.0, "target": 0.0, "want": 0, "sign": 1.0, "last_angle": 999.0,
		})
	for g in data.get("glass", []):
		var gd: Dictionary = g
		out["glass"].append({
			"mesh": chunk.get_node_or_null(NodePath(str(gd.get("mesh_path", "")))) as MeshInstance3D,
			"body": chunk.get_node_or_null(NodePath(str(gd.get("body_path", "")))) as StaticBody3D,
			"shape": chunk.get_node_or_null(NodePath(str(gd.get("shape_path", "")))) as CollisionShape3D,
			"center": gd.get("center", Vector3.ZERO), "size": gd.get("size", Vector3.ONE),
			"broken": false,
		})
	for b in data.get("breakables", []):
		var bd: Dictionary = b
		var kind := str(bd.get("kind", "crate"))
		var body2 := chunk.get_node_or_null(NodePath(str(bd.get("body_path", "")))) as StaticBody3D
		out["breakables"].append({
			"kind": kind, "mat_key": str(bd.get("mat_key", "crate")),
			"mesh": chunk.get_node_or_null(NodePath(str(bd.get("mesh_path", "")))) as Node3D,
			"body": body2,
			"shape": chunk.get_node_or_null(NodePath(str(bd.get("shape_path", "")))) as CollisionShape3D,
			"center": bd.get("center", Vector3.ZERO), "size": bd.get("size", Vector3.ONE),
			"down": false,
		})
	for lp in data.get("loot", []):
		var node := chunk.get_node_or_null(NodePath(str(lp)))
		if node == null:
			continue
		if node is LootChest and (node as LootChest).lids.is_empty():
			(node as LootChest).rebind_tree()
		out["loot"].append(node)
	for ld in data.get("ladders", []):
		out["ladders"].append((ld as Dictionary).duplicate(true))
	for lpath in data.get("lamps", []):
		var light := chunk.get_node_or_null(NodePath(str(lpath))) as OmniLight3D
		if light != null:
			out["lamps"].append(light)
	for rw in data.get("radar_walls", []):
		if rw is Dictionary:
			out["radar"].append(rw)
	for bs in data.get("buy_stations", []):
		if bs is Dictionary:
			out["buy"].append(bs)
	return out


func _rebuild_runtime() -> void:
	_runtime_dirty = false
	doors.clear()
	glass_panes.clear()
	breakables.clear()
	loot_chests.clear()
	ladders.clear()
	lamp_lights.clear()
	radar_walls.clear()
	buy_stations.clear()
	var keys: Array = _chunks.keys()
	keys.sort()
	for key in keys:
		var rt: Dictionary = _chunk_runtime.get(key, {})
		if rt.is_empty():
			continue
		for d in rt["doors"]:
			var dd: Dictionary = d
			dd["last_angle"] = 999.0
			doors.append(dd)
		for g in rt["glass"]:
			var gd: Dictionary = g
			var idx := glass_panes.size()
			var body := gd.get("body") as StaticBody3D
			if body != null:
				body.set_meta("glass_index", idx)
			glass_panes.append(gd)
		for b in rt["breakables"]:
			var bd: Dictionary = b
			var bidx := breakables.size()
			var body2 := bd.get("body") as StaticBody3D
			if body2 != null:
				body2.set_meta("breakable_index", bidx)
				body2.set_meta("breakable_kind", str(bd["kind"]))
			bd["id"] = bidx
			breakables.append(bd)
		for node in rt["loot"]:
			loot_chests.append(node)
		for ld in rt["ladders"]:
			var ldd: Dictionary = ld
			ldd["id"] = ladders.size()
			ladders.append(ldd)
		for light in rt["lamps"]:
			if is_instance_valid(light):
				lamp_lights.append(light)
		for rw in rt["radar"]:
			radar_walls.append(rw)
		for bs in rt["buy"]:
			buy_stations.append(bs)
	meta["radar_walls"] = radar_walls
	meta["buy_stations"] = buy_stations


## Streaming du 3 × 3 autour de `pos` : décharge le reste, lance les
## chargements threadés manquants (ou génère en synchrone si bake absent).
func stream_to(pos: Vector3, force_sync: bool = false) -> void:
	_stream_pos = pos
	var cell := Sable2Generator.chunk_of(pos.x, pos.z)
	if cell != _cell or _desired.is_empty():
		_cell = cell
		_fill_desired(cell)
		for key in _chunks.keys():
			if not _desired.has(key):
				var ch: Node3D = _chunks[key]
				_chunks.erase(key)
				_chunk_data.erase(key)
				_chunk_runtime.erase(key)
				if is_instance_valid(ch):
					ch.queue_free()
				_runtime_dirty = true
	for key in _desired:
		if _chunks.has(key) or _pending.has(key):
			continue
		var pair: Vector2i = _desired[key]
		var path := Sable2Generator.chunk_scene_path(cfg, pair.x, pair.y)
		if force_sync or not _use_baked or not ResourceLoader.exists(path):
			load_chunk_sync(pair.x, pair.y)
		elif ResourceLoader.load_threaded_request(path) == OK:
			_pending[key] = path
		else:
			load_chunk_sync(pair.x, pair.y)
	if _runtime_dirty:
		_rebuild_runtime()


func _poll_pending(_dt: float = 0.0) -> void:
	if _instantiate_wait > 0:
		_instantiate_wait -= 1
	if _pending.is_empty():
		return
	var instantiated := 0
	for key in _pending.keys():
		var path := str(_pending[key])
		var st := ResourceLoader.load_threaded_get_status(path)
		if st == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			continue
		if st == ResourceLoader.THREAD_LOAD_LOADED:
			if instantiated >= 1 or _instantiate_wait > 0:
				continue  # étale les instanciations (au plus 1 chunk toutes les 2 images)
			_pending.erase(key)
			instantiated += 1
			_instantiate_wait = 1
			var packed := ResourceLoader.load_threaded_get(path) as PackedScene
			if packed != null and _desired.has(key) and not _chunks.has(key):
				var chunk := packed.instantiate() as Node3D
				if chunk != null:
					var pair: Vector2i = _desired[key]
					chunk.name = "Chunk_%d_%d" % [pair.x, pair.y]
					add_child(chunk)
					_register_chunk(key, chunk)
		else:
			_pending.erase(key)
			if _desired.has(key) and not _chunks.has(key):
				var pair2: Vector2i = _desired[key]
				load_chunk_sync(pair2.x, pair2.y)
	if _runtime_dirty:
		_rebuild_runtime()


func _process(dt: float) -> void:
	super._process(dt)
	_poll_pending(dt)
	_update_chunk_visibility()


# ===========================================================================
# Portes, collisions
# ===========================================================================
func _apply_door_angle(d: Dictionary) -> void:
	var base_yaw := float(d.get("yaw", 0.0))
	var ang := float(d["open"]) * float(d["sign"]) * (-PI * 0.55)
	if absf(ang - float(d["last_angle"])) < 0.0005:
		return
	d["last_angle"] = ang
	var pivot: Node3D = d.get("pivot") as Node3D
	if pivot != null and is_instance_valid(pivot):
		pivot.rotation.y = base_yaw + ang


func get_collider_surface(shape_index: int, collider_body: Variant = null) -> String:
	if collider_body != null and collider_body is StaticBody3D:
		var sb := collider_body as StaticBody3D
		if sb.has_meta("surface"):
			return str(sb.get_meta("surface"))
		if sb == collision_body and shape_index >= 0 and shape_index < sb.get_child_count():
			var ch := sb.get_child(shape_index)
			if ch.has_meta("surface"):
				return str(ch.get_meta("surface"))
		return "concrete"
	if shape_index >= 0 and shape_index < collider_surfaces.size():
		return collider_surfaces[shape_index]
	return "concrete"


## Comptage total des colliders de chunks (formes trimesh) pour les tests/budget.
func chunk_collider_count() -> int:
	var n := 0
	for key in _chunks:
		var chunk := _chunks[key] as Node3D
		if not is_instance_valid(chunk):
			continue
		var cb := chunk.get_node_or_null("WorldCollision")
		if cb != null:
			for ch in cb.get_children():
				if ch is CollisionShape3D:
					n += 1
	return n
