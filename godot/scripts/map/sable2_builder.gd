class_name Sable2Builder
extends ArenaBuilder
## Construit et streame la carte Battle Royale Sable II (item 46 TODO-PLAN) :
## - monde 1200 m avec relief (heightfield + HeightMapShape3D), réseau routier
##   procédural propre (chaussée 8 m + trottoirs + bordures + marquages +
##   carrefours et passages piétons, 5 draw calls au total), passerelles
##   piétonnes franchissables, décor lointain (dunes, mesas, montagnes) ;
## - chunks de 200 m (`res://maps/baked/sable/chunk_x_z.scn`) chargés en 3 × 3
##   autour du joueur, préchargés à l'avance (threadé, cache PackedScene 5 × 5)
##   pour éviter les micro-freezes, 1 instance toutes les 2 images ;
## - tableaux d'exécution reconstruits depuis des caches par chunk.

const MAP_ID := "sable"
const STREAM_RADIUS := 1
const TERRAIN_HALF := 600.0
const TERRAIN_STEP := 10.0
const TERRAIN_N := 121
const PREFETCH_RADIUS := 2

var cfg: Dictionary = {}
var layout: Dictionary = {}
var buy_stations: Array = []
var prefetch_enabled := true

var _chunks: Dictionary = {}
var _chunk_data: Dictionary = {}
var _chunk_runtime: Dictionary = {}
var _pending: Dictionary = {}
var _desired: Dictionary = {}
var _cell := Vector2i(-99, -99)
var _use_baked := false
var _runtime_dirty := false
var _world_colliders: Array = []
var _stream_pos := Vector3.ZERO
var _debug_grid: Node3D = null
var _vis_pos := Vector3(99999.0, 0.0, 99999.0)
var _instantiate_wait := 0
var _preloaded: Dictionary = {}      # key -> PackedScene
var _prefetch_pending: Dictionary = {}  # key -> path
var _prefetch_cell := Vector2i(-99, -99)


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

	_build_world_terrain()
	_build_outer_ground()
	_build_world_roads()
	_build_zone_boundary()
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
	if prefetch_enabled:
		prefetch_around(sp_pos, PREFETCH_RADIUS)
	meta["radar_walls"] = radar_walls
	meta["buy_stations"] = buy_stations
	return meta


func map_size() -> float:
	var dims: Dictionary = cfg.get("dimensions", {})
	return float(dims.get("size", Sable2Generator.WORLD_HALF * 2.0))


# ===========================================================================
# Monde : relief, sol, routes procédurales, ponts, décor lointain
# ===========================================================================
func _build_world_terrain() -> void:
	var hs := PackedFloat32Array()
	hs.resize(TERRAIN_N * TERRAIN_N)
	var vh := PackedFloat32Array()
	vh.resize(TERRAIN_N * TERRAIN_N)
	for gz in range(TERRAIN_N):
		for gx in range(TERRAIN_N):
			var x := -TERRAIN_HALF + float(gx) * TERRAIN_STEP
			var z := -TERRAIN_HALF + float(gz) * TERRAIN_STEP
			var h := Sable2Generator.terrain_h(x, z)
			hs[gz * TERRAIN_N + gx] = h
			var hvis := h
			# Creuse le sol visuel sous les chaussées (aucun z-fighting route/sol).
			for c in Sable2Generator.ROAD_LINES:
				if absf(x - float(c)) <= 7.2 or absf(z - float(c)) <= 7.2:
					hvis = -0.32
					break
			vh[gz * TERRAIN_N + gx] = hvis
	# Maillage visuel (normales lissées, UV métriques sable).
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for gz in range(TERRAIN_N):
		for gx in range(TERRAIN_N):
			var x := -TERRAIN_HALF + float(gx) * TERRAIN_STEP
			var z := -TERRAIN_HALF + float(gz) * TERRAIN_STEP
			var h := vh[gz * TERRAIN_N + gx]
			var hl := vh[gz * TERRAIN_N + maxi(0, gx - 1)]
			var hr := vh[gz * TERRAIN_N + mini(TERRAIN_N - 1, gx + 1)]
			var hd := vh[maxi(0, gz - 1) * TERRAIN_N + gx]
			var hu := vh[mini(TERRAIN_N - 1, gz + 1) * TERRAIN_N + gx]
			var n := Vector3((hl - hr) / (2.0 * TERRAIN_STEP), 1.0, (hd - hu) / (2.0 * TERRAIN_STEP)).normalized()
			st.set_normal(n)
			st.set_uv(Vector2(x / 6.0, z / 6.0))
			st.add_vertex(Vector3(x, h, z))
	for gz in range(TERRAIN_N - 1):
		for gx in range(TERRAIN_N - 1):
			var a := gz * TERRAIN_N + gx
			var b := a + 1
			var c := a + TERRAIN_N + 1
			var d := a + TERRAIN_N
			# Triangles indexés ajoutés via add_index (SurfaceTool garde l'ordre ci-dessus).
			st.add_index(a)
			st.add_index(d)
			st.add_index(c)
			st.add_index(a)
			st.add_index(c)
			st.add_index(b)
	var mesh := st.commit()
	if mesh != null:
		var mi := MeshInstance3D.new()
		mi.name = "Terrain"
		mi.mesh = mesh
		mi.material_override = Sable2Generator.material_for("groundSand")
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
	# Collision : HeightMapShape3D (grille 10 m, échelle 10× en X/Z).
	var shape := HeightMapShape3D.new()
	shape.map_width = TERRAIN_N
	shape.map_depth = TERRAIN_N
	shape.map_data = hs
	var cs := CollisionShape3D.new()
	cs.name = "GroundHeight"
	cs.shape = shape
	cs.scale = Vector3(TERRAIN_STEP, 1.0, TERRAIN_STEP)
	cs.set_meta("surface", "concrete")
	collision_body.add_child(cs)
	_world_colliders.append(cs)
	collider_surfaces.append("concrete")


func _build_outer_ground() -> void:
	# Sol plat extérieur (4 bandes autour de ±600 m) : visuel + collision.
	var parts: Array = []
	parts.append(["groundSand", Vector3(0.0, -0.25, -1175.0), Vector3(3500.0, 0.5, 1150.0)])
	parts.append(["groundSand", Vector3(0.0, -0.25, 1175.0), Vector3(3500.0, 0.5, 1150.0)])
	parts.append(["groundSand", Vector3(-1175.0, -0.25, 0.0), Vector3(1150.0, 0.5, 1200.0)])
	parts.append(["groundSand", Vector3(1175.0, -0.25, 0.0), Vector3(1150.0, 0.5, 1200.0)])
	var mesh := Sable2Generator.build_parts_mesh(parts)
	if mesh.get_surface_count() > 0:
		var mi := MeshInstance3D.new()
		mi.name = "OuterGround"
		mi.mesh = mesh
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
	for c in [[0.0, -1175.0, 3500.0, 1150.0], [0.0, 1175.0, 3500.0, 1150.0], [-1175.0, 0.0, 1150.0, 1200.0], [1175.0, 0.0, 1150.0, 1200.0]]:
		_add_world_box_collider("concrete", Vector3(float(c[0]), -1.0, float(c[1])), Vector3(float(c[2]), 2.0, float(c[3])))


func _road_segments(lines: Array) -> Array:
	var bounds: Array = [-Sable2Generator.WORLD_HALF]
	for lc in lines:
		bounds.append(float(lc) - 6.0)
		bounds.append(float(lc) + 6.0)
	bounds.append(Sable2Generator.WORLD_HALF)
	bounds.sort()
	var segs: Array = []
	var i := 0
	while i + 1 < bounds.size():
		var a := float(bounds[i])
		var b := float(bounds[i + 1])
		if b - a > 1.0:
			segs.append([a, b])
		i += 2
	return segs


func _build_world_roads() -> void:
	# Réseau routier procédural fusionné (1 MeshInstance, 5 surfaces) :
	# chaussée 8 m, trottoirs 1,95 m surélevés, bordures, lignes de rive,
	# pointillés centraux, carrefours 12 × 12 et passages piétons.
	var lines: Array = Sable2Generator.ROAD_LINES
	var segs := _road_segments(lines)
	var parts: Array = []
	var road_top := 0.04
	var walk_top := 0.11
	var asphalt_y := road_top - 0.17
	var walk_y := walk_top - 0.21
	for c_v in lines:
		var c := float(c_v)
		# Axe nord-sud (le long de Z).
		for sg in segs:
			var a := float(sg[0])
			var b := float(sg[1])
			var mid := (a + b) * 0.5
			var L := b - a
			parts.append(["roadAsphalt", Vector3(c, asphalt_y, mid), Vector3(8.0, 0.34, L)])
			for sgn in [-1.0, 1.0]:
				var sf: float = float(sgn)
				parts.append(["roadPavement", Vector3(c + sf * 4.975, walk_y, mid), Vector3(1.95, 0.42, L)])
				parts.append(["trim", Vector3(c + sf * 4.08, 0.13 - 0.15, mid), Vector3(0.16, 0.3, L)])
				parts.append(["paintWhite", Vector3(c + sf * 3.6, road_top + 0.013, mid), Vector3(0.12, 0.012, L)])
			var nd := maxi(1, int(L / 12.0))
			for k in range(nd):
				var zc := a + (float(k) + 0.5) * L / float(nd)
				parts.append(["paintYellow", Vector3(c, road_top + 0.014, zc), Vector3(0.16, 0.012, 2.6)])
		# Axe est-ouest (le long de X).
		for sg in segs:
			var a := float(sg[0])
			var b := float(sg[1])
			var mid := (a + b) * 0.5
			var L := b - a
			parts.append(["roadAsphalt", Vector3(mid, asphalt_y, c), Vector3(L, 0.34, 8.0)])
			for sgn in [-1.0, 1.0]:
				var sf: float = float(sgn)
				parts.append(["roadPavement", Vector3(mid, walk_y, c + sf * 4.975), Vector3(L, 0.42, 1.95)])
				parts.append(["trim", Vector3(mid, 0.13 - 0.15, c + sf * 4.08), Vector3(L, 0.3, 0.16)])
				parts.append(["paintWhite", Vector3(mid, road_top + 0.013, c + sf * 3.6), Vector3(L, 0.012, 0.12)])
			var nd := maxi(1, int(L / 12.0))
			for k in range(nd):
				var xc := a + (float(k) + 0.5) * L / float(nd)
				parts.append(["paintYellow", Vector3(xc, road_top + 0.014, c), Vector3(2.6, 0.012, 0.16)])
	# Carrefours : dalle asphalte, trottoirs d'angle, passages piétons.
	for ix in lines:
		for iz in lines:
			var cx := float(ix)
			var cz := float(iz)
			parts.append(["roadAsphalt", Vector3(cx, asphalt_y, cz), Vector3(12.0, 0.34, 12.0)])
			for sx in [-1.0, 1.0]:
				for sz in [-1.0, 1.0]:
					parts.append(["roadPavement", Vector3(cx + float(sx) * 5.02, walk_y, cz + float(sz) * 5.02), Vector3(1.95, 0.42, 1.95)])
					parts.append(["trim", Vector3(cx + float(sx) * 6.0, 0.13 - 0.15, cz + float(sz) * 5.02), Vector3(0.16, 0.3, 1.95)])
					parts.append(["trim", Vector3(cx + float(sx) * 5.02, 0.13 - 0.15, cz + float(sz) * 6.0), Vector3(1.95, 0.3, 0.16)])
			for k in range(4):
				var off := -2.1 + float(k) * 1.4
				parts.append(["paintWhite", Vector3(cx + off, road_top + 0.014, cz + 4.5), Vector3(0.55, 0.012, 1.75)])
				parts.append(["paintWhite", Vector3(cx + off, road_top + 0.014, cz - 4.5), Vector3(0.55, 0.012, 1.75)])
				parts.append(["paintWhite", Vector3(cx + 4.5, road_top + 0.014, cz + off), Vector3(1.75, 0.012, 0.55)])
				parts.append(["paintWhite", Vector3(cx - 4.5, road_top + 0.014, cz + off), Vector3(1.75, 0.012, 0.55)])
	var mesh := Sable2Generator.build_parts_mesh(parts)
	if mesh.get_surface_count() == 0:
		return
	var mi := MeshInstance3D.new()
	mi.name = "Roads"
	mi.mesh = mesh
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)


func toggle_debug_grid() -> bool:
	if _debug_grid == null or not is_instance_valid(_debug_grid):
		_debug_grid = _build_debug_grid()
		add_child(_debug_grid)
	_debug_grid.visible = not _debug_grid.visible
	return _debug_grid.visible


func _build_debug_grid() -> Node3D:
	# Grille au sol tous les 50 m (suit le relief) + coordonnées X,Z tous les 100 m.
	# Affichée/masquée avec F9 : sert de référence pour signaler un emplacement.
	var root := Node3D.new()
	root.name = "DebugGrid"
	root.visible = false
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var half := 600.0
	var step := 20.0
	var spacing := 50.0
	var w := 0.16
	var line_i := -12
	while line_i <= 12:
		var c := float(line_i) * spacing
		var x := -half
		while x < half:
			var x2 := minf(half, x + step)
			var y0 := Sable2Generator.terrain_h(x, c) + 0.34
			var y1 := Sable2Generator.terrain_h(x2, c) + 0.34
			for v in [Vector3(x, y0, c - w), Vector3(x2, y1, c - w), Vector3(x2, y1, c + w),
					Vector3(x, y0, c - w), Vector3(x2, y1, c + w), Vector3(x, y0, c + w)]:
				st.set_normal(Vector3.UP)
				st.add_vertex(v as Vector3)
			x = x2
		var z := -half
		while z < half:
			var z2 := minf(half, z + step)
			var y0b := Sable2Generator.terrain_h(c, z) + 0.34
			var y1b := Sable2Generator.terrain_h(c, z2) + 0.34
			for v in [Vector3(c - w, y0b, z), Vector3(c - w, y1b, z2), Vector3(c + w, y1b, z2),
					Vector3(c - w, y0b, z), Vector3(c + w, y1b, z2), Vector3(c + w, y0b, z)]:
				st.set_normal(Vector3.UP)
				st.add_vertex(v as Vector3)
			z = z2
		line_i += 1
	var mesh := st.commit()
	if mesh != null:
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color(1.0, 0.85, 0.3, 0.55)
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		mat.resource_name = "debugGrid"
		mesh.surface_set_material(0, mat)
		var mi := MeshInstance3D.new()
		mi.name = "GridLines"
		mi.mesh = mesh
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(mi)
	var font := SystemFont.new()
	font.font_names = PackedStringArray(["Segoe UI", "Arial Black", "Noto Sans", "sans-serif"])
	font.font_weight = 800
	for gx in range(-500, 501, 100):
		for gz in range(-500, 501, 100):
			var lbl := Label3D.new()
			lbl.name = "G_%d_%d" % [gx, gz]
			lbl.text = "%d, %d" % [gx, gz]
			lbl.font = font
			lbl.font_size = 64
			lbl.pixel_size = 0.014
			lbl.modulate = Color("#ffe066")
			lbl.outline_modulate = Color(0.02, 0.02, 0.02, 0.9)
			lbl.outline_size = 12
			lbl.shaded = false
			lbl.double_sided = true
			lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			lbl.no_depth_test = true
			lbl.position = Vector3(float(gx), Sable2Generator.terrain_h(float(gx), float(gz)) + 1.1, float(gz))
			root.add_child(lbl)
	return root


func _build_zone_boundary() -> void:
	# Limite de la zone de combat : anneau de pointillés rouges émissifs qui
	# épouse le relief (comme la frontière de zone dans Warzone).
	var zone: Dictionary = cfg.get("zone", {})
	var zc: Dictionary = zone.get("center", {})
	var cx := float(zc.get("x", 0.0))
	var cz := float(zc.get("z", 0.0))
	var radius := float(zone.get("start_radius", 455.0))
	if radius <= 1.0:
		return
	var dashes := 420
	var width := 0.55
	var lift := 0.16
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var arc := TAU * radius / float(dashes)
	var dash_len := arc * 0.54
	var d_ang := dash_len / radius
	for i in range(dashes):
		var a0 := float(i) * TAU / float(dashes)
		var a1 := a0 + d_ang
		var pts: Array = []
		for rr in [radius - width * 0.5, radius + width * 0.5]:
			for aa in [a0, a1]:
				var px := cx + cos(aa) * float(rr)
				var pz := cz + sin(aa) * float(rr)
				pts.append(Vector3(px, Sable2Generator.terrain_h(px, pz) + lift, pz))
		# pts: [inner_a0, inner_a1, outer_a0, outer_a1]
		var p0: Vector3 = pts[0]
		var p1: Vector3 = pts[1]
		var p2: Vector3 = pts[2]
		var p3: Vector3 = pts[3]
		for v in [p0, p2, p3, p0, p3, p1]:
			st.set_normal(Vector3.UP)
			st.set_uv(Vector2(0.0, 0.0))
			st.add_vertex(v as Vector3)
	var mesh := st.commit()
	if mesh == null or mesh.get_surface_count() == 0:
		return
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color("#ff2b22")
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.resource_name = "zoneBoundary"
	mesh.surface_set_material(0, mat)
	var mi := MeshInstance3D.new()
	mi.name = "ZoneBoundary"
	mi.mesh = mesh
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)


func _add_world_oriented_collider(surface: String, center: Vector3, size: Vector3, basis: Basis) -> void:
	var shape := BoxShape3D.new()
	shape.size = size
	var cs := CollisionShape3D.new()
	cs.name = "WorldCol_%d" % _world_colliders.size()
	cs.shape = shape
	cs.transform = Transform3D(basis, center)
	cs.set_meta("surface", surface)
	collision_body.add_child(cs)
	_world_colliders.append(cs)
	collider_surfaces.append(surface)


func _add_footbridge(bx: float, bz: float, along_x: bool) -> void:
	var foot := "res://assets/models/env/innerscene/bridge_footbridge.glb"
	if ResourceLoader.exists(foot):
		var yaw := 0.0 if along_x else PI * 0.5
		_add_world_batch("Footbridge_%d_%d" % [int(bx), int(bz)],
			[[foot, _model_xf(foot, bx, 0.02, bz, yaw)]], true, 0.0)
	var ry := Basis(Vector3.UP, 0.0 if along_x else PI * 0.5)
	var base := Vector3(bx, 0.0, bz)
	# Tablier (marche) + garde-corps.
	_add_world_oriented_collider("concrete", base + ry * Vector3(0.0, 5.29, 0.0), Vector3(31.0, 0.26, 2.7), ry)
	for sgn in [-1.0, 1.0]:
		_add_world_oriented_collider("metal", base + ry * Vector3(0.0, 6.0, float(sgn) * 1.42), Vector3(31.0, 1.05, 0.12), ry)
	# Rampes d'accès (escaliers du modèle) : pente douce 19° franchissable.
	var run := 15.5
	var rise := 5.42
	var ang := atan2(rise, run)
	var length := sqrt(run * run + rise * rise)
	var th := 0.22
	for sgn in [-1.0, 1.0]:
		var sf: float = float(sgn)
		var th_local := ang if sf < 0.0 else -ang
		var bl := Basis(Vector3.BACK, th_local)
		var mid := Vector3(sf * (15.5 + run * 0.5), rise * 0.5, 0.0)
		var nrm := Basis(Vector3.BACK, th_local) * Vector3(0.0, 1.0, 0.0)
		var center_l := mid - nrm * (th * 0.5)
		_add_world_oriented_collider("concrete", base + ry * center_l, Vector3(length + 0.3, th, 2.6), ry * bl)


func _build_world_landmarks() -> void:
	# Deux passerelles piétonnes franchissables au-dessus des avenues centrales.
	_add_footbridge(0.0, -100.0, true)
	_add_footbridge(-100.0, 0.0, false)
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
				props.append([light, _model_xf(light, float(ix) + 10.4, 0.0, float(iz) + 10.4, 2.4, {})])
				props.append([light, _model_xf(light, float(ix) - 10.4, 0.0, float(iz) - 10.4, 3.6, {})])
				ks += 1
				if ks >= 6:
					break
			if ks >= 6:
				break
	if ResourceLoader.exists(sign_p):
		for i in range(6):
			var ang := float(i) / 6.0 * TAU
			props.append([sign_p, _model_xf(sign_p, cos(ang) * 30.0, 0.0, sin(ang) * 30.0 + 100.0, ang, {})])
	if not props.is_empty():
		_add_world_batch("StreetSignals", props, false, 280.0)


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
		var env := smoothstep(600.0, 720.0, r) * (1.0 - smoothstep(880.0, 1020.0, r))
		var n := 14.0 + 9.0 * sin(ang * 3.0 + 0.8) + 6.0 * sin(ang * 7.3 + 1.9) + 4.0 * sin(ang * 13.0 + r * 0.03)
		return n * env
	elif layer == 1:
		var hmax := 48.0 + 32.0 * sin(ang * 2.0 + 0.4) + 22.0 * sin(ang * 5.0 + 1.1) + 12.0 * sin(ang * 9.0 + 2.2)
		hmax = maxf(18.0, hmax)
		var cliff := smoothstep(960.0, 1030.0, r)
		var plateau := 1.0 - smoothstep(1220.0, 1360.0, r) * 0.55
		var ripple := 3.0 * sin(ang * 17.0 + r * 0.04) * cliff
		return (hmax * cliff + 8.0 * smoothstep(940.0, 1040.0, r)) * plateau + ripple
	else:
		var hfar := 85.0 + 42.0 * sin(ang * 2.4 + 1.7) + 26.0 * sin(ang * 6.1 + 0.3) + 14.0 * sin(ang * 11.0 + 2.8)
		hfar = maxf(35.0, hfar)
		var env2 := smoothstep(1240.0, 1430.0, r)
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
			var h := _terrain_height(ang, r, layer) + 0.45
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
	_make_terrain_ring("DistantDunes", 820.0, 1080.0, 4, 0, "groundRocks", 16.0)
	_make_terrain_ring("DistantMesas", 980.0, 1380.0, 6, 1, "terracottaDark", 7.0)
	_make_terrain_ring("DistantPeaks", 1220.0, 1780.0, 6, 2, "groundSand", 24.0)
	var items: Array = []
	var rock_path := "res://assets/models/env/nature/rock_4.glb"
	if not ResourceLoader.exists(rock_path):
		return
	for i in range(16):
		var ang := float(i) / 16.0 * TAU + 0.25
		var dist := 730.0 + float(i % 3) * 80.0
		var x := cos(ang) * dist
		var z := sin(ang) * dist
		var h := 18.0 + float(i % 4) * 9.0
		items.append([rock_path, _model_xf(rock_path, x, -2.0, z, ang * 1.7, {"height": h})])
	var mi := _add_world_batch("DistantOutcrops", items, false, 0.0)
	if mi != null:
		# Rochers lointains teintés grès (évite les blocs blancs surexposés).
		mi.material_override = Sable2Generator.material_for("groundRocks")


# ===========================================================================
# Chunks : bake, préchargement, streaming, visibilité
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


## Précharge en tâche de fond les scènes des chunks autour de `pos` (rayon 2),
## mises en cache dans `_preloaded` : le streaming ne fait plus d'E/S disque.
func prefetch_around(pos: Vector3, radius: int = PREFETCH_RADIUS) -> void:
	if not prefetch_enabled or not _use_baked:
		return
	var cell := Sable2Generator.chunk_of(pos.x, pos.z)
	_prefetch_cell = cell
	var grid := int((cfg.get("dimensions", {}) as Dictionary).get("chunks_x", 6))
	var wanted := {}
	for dz in range(-radius, radius + 1):
		for dx in range(-radius, radius + 1):
			var nx := cell.x + dx
			var nz := cell.y + dz
			if nx < 0 or nx >= grid or nz < 0 or nz >= grid:
				continue
			wanted[Sable2Generator.chunk_key(nx, nz)] = true
	# Purge du cache hors zone préchargée (garde ~rayon+1).
	for key in _preloaded.keys():
		if not wanted.has(key):
			var parts := str(key).split("_")
			if parts.size() == 2 and maxi(absi(int(parts[0]) - cell.x), absi(int(parts[1]) - cell.y)) > radius + 1:
				_preloaded.erase(key)
	for key in wanted:
		if _chunks.has(key) or _preloaded.has(key) or _prefetch_pending.has(key):
			continue
		var pair := str(key).split("_")
		if pair.size() != 2:
			continue
		var path := Sable2Generator.chunk_scene_path(cfg, int(pair[0]), int(pair[1]))
		if not ResourceLoader.exists(path):
			continue
		if ResourceLoader.load_threaded_request(path) == OK:
			_prefetch_pending[key] = path


func _poll_prefetch() -> void:
	if _prefetch_pending.is_empty():
		return
	for key in _prefetch_pending.keys():
		var path := str(_prefetch_pending[key])
		var st := ResourceLoader.load_threaded_get_status(path)
		if st == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			continue
		_prefetch_pending.erase(key)
		if st == ResourceLoader.THREAD_LOAD_LOADED:
			var packed := ResourceLoader.load_threaded_get(path) as PackedScene
			if packed != null and not _preloaded.has(key):
				_preloaded[key] = packed


## Attend (en images) la fin du préchargement initial (appelé sous l'écran de chargement).
func prefetch_wait(timeout: float = 4.0) -> void:
	var t0 := Time.get_ticks_msec()
	while (not _prefetch_pending.is_empty()) and Time.get_ticks_msec() - t0 < int(timeout * 1000.0):
		_poll_prefetch()
		await get_tree().process_frame
	_poll_prefetch()


func _take_scene(key: String) -> PackedScene:
	if _preloaded.has(key):
		var p: PackedScene = _preloaded[key]
		_preloaded.erase(key)
		return p
	return null


func load_chunk_sync(cx: int, cz: int) -> Node3D:
	var key := Sable2Generator.chunk_key(cx, cz)
	if _chunks.has(key):
		return _chunks[key] as Node3D
	var chunk: Node3D = null
	var packed := _take_scene(key)
	if packed == null and _use_baked:
		var path := Sable2Generator.chunk_scene_path(cfg, cx, cz)
		if ResourceLoader.exists(path):
			packed = load(path) as PackedScene
	if packed != null:
		chunk = packed.instantiate() as Node3D
	if chunk == null:
		chunk = Sable2Generator.build_chunk(cfg, layout, cx, cz)
	chunk.name = "Chunk_%d_%d" % [cx, cz]
	add_child(chunk)
	_register_chunk(key, chunk)
	_vis_pos = Vector3(99999.0, 0.0, 99999.0)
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


func _apply_chunk_multimeshes(chunk: Node3D) -> void:
	# Le bake headless (renderer dummy) ne conserve pas les buffers MultiMesh :
	# on réapplique les transformations sérialisées dans les métadonnées.
	for n in chunk.find_children("*", "MultiMeshInstance3D", true, false):
		var mmi := n as MultiMeshInstance3D
		if mmi == null or not mmi.has_meta("mm_xf"):
			continue
		var raw: PackedFloat32Array = mmi.get_meta("mm_xf")
		var count := int(mmi.get_meta("mm_vis", 0))
		var mm := mmi.multimesh
		if mm == null:
			continue
		var n_inst := mini(count, raw.size() / 12)
		mm.visible_instance_count = n_inst
		for i in range(n_inst):
			var k := i * 12
			var ba := Vector3(raw[k], raw[k + 1], raw[k + 2])
			var bb := Vector3(raw[k + 3], raw[k + 4], raw[k + 5])
			var bc := Vector3(raw[k + 6], raw[k + 7], raw[k + 8])
			mm.set_instance_transform(i, Transform3D(Basis(ba, bb, bc), Vector3(raw[k + 9], raw[k + 10], raw[k + 11])))


func _register_chunk(key: String, chunk: Node3D) -> void:
	_apply_chunk_multimeshes(chunk)
	_chunks[key] = chunk
	var data: Dictionary = chunk.get_meta("chunk_data", {})
	_chunk_data[key] = data
	_chunk_runtime[key] = _resolve_chunk_runtime(chunk, data)
	_runtime_dirty = true
	_update_chunk_visibility()


func _update_chunk_visibility() -> void:
	# Tous les chunks du 3x3 chargé restent rendus : masquer les chunks
	# diagonaux selon la distance au centre faisait disparaître le sol/les
	# objets proches quand le joueur longeait une bordure de chunk.
	for key in _chunks:
		var ch: Node3D = _chunks[key]
		if is_instance_valid(ch):
			ch.visible = true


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
		var g_mesh: MeshInstance3D = null
		var g_body: StaticBody3D = null
		var g_shape: CollisionShape3D = null
		var g_mm: MultiMeshInstance3D = null
		var mp := str(gd.get("mesh_path", ""))
		if mp != "":
			g_mesh = chunk.get_node_or_null(NodePath(mp)) as MeshInstance3D
		var bp := str(gd.get("body_path", ""))
		if bp != "":
			g_body = chunk.get_node_or_null(NodePath(bp)) as StaticBody3D
		var sp := str(gd.get("shape_path", ""))
		if sp != "":
			g_shape = chunk.get_node_or_null(NodePath(sp)) as CollisionShape3D
		var mmp := str(gd.get("mm_path", ""))
		if mmp != "":
			g_mm = chunk.get_node_or_null(NodePath(mmp)) as MultiMeshInstance3D
		var ge := {
			"mesh": g_mesh, "body": g_body, "shape": g_shape,
			"center": gd.get("center", Vector3.ZERO), "size": gd.get("size", Vector3.ONE),
			"broken": false,
		}
		if g_mm != null:
			ge["mm"] = g_mm
			ge["mm_index"] = int(gd.get("mm_index", -1))
			if gd.has("basis"):
				ge["basis"] = gd["basis"]
		out["glass"].append(ge)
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
		prefetch_around(pos, PREFETCH_RADIUS)
	for key in _desired:
		if _chunks.has(key) or _pending.has(key):
			continue
		var pair: Vector2i = _desired[key]
		if force_sync or not _use_baked:
			load_chunk_sync(pair.x, pair.y)
			continue
		if _preloaded.has(key) or _prefetch_pending.has(key):
			# Scène déjà en mémoire ou en cours de préchargement : _poll_pending
			# l'instanciera dès qu'elle sera prête.
			continue
		var path := Sable2Generator.chunk_scene_path(cfg, pair.x, pair.y)
		if not ResourceLoader.exists(path):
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
	# 1) Récupère les chargements threadés terminés -> cache mémoire.
	for key in _pending.keys():
		var path := str(_pending[key])
		if path != "":
			var st := ResourceLoader.load_threaded_get_status(path)
			if st == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
				continue
			if st == ResourceLoader.THREAD_LOAD_LOADED:
				var packed := ResourceLoader.load_threaded_get(path) as PackedScene
				if packed != null and not _preloaded.has(key):
					_preloaded[key] = packed
			_pending.erase(key)
	# 2) Instancie au plus un chunk désiré par image (lisse les pics).
	if _instantiate_wait > 0:
		return
	for key in _desired:
		if _chunks.has(key) or _pending.has(key):
			continue
		if _preloaded.has(key):
			var p2: PackedScene = _take_scene(key)
			if p2 != null:
				_instantiate_wait = 1
				var pair: Vector2i = _desired[key]
				var chunk := p2.instantiate() as Node3D
				if chunk != null:
					chunk.name = "Chunk_%d_%d" % [pair.x, pair.y]
					add_child(chunk)
					_register_chunk(key, chunk)
					_vis_pos = Vector3(99999.0, 0.0, 99999.0)
				return
		var pair2: Vector2i = _desired[key]
		if _use_baked:
			var path2 := Sable2Generator.chunk_scene_path(cfg, pair2.x, pair2.y)
			if ResourceLoader.exists(path2) and ResourceLoader.load_threaded_request(path2) == OK:
				_pending[key] = path2
				continue
		_instantiate_wait = 1
		load_chunk_sync(pair2.x, pair2.y)
		return


func _process(dt: float) -> void:
	super._process(dt)
	_poll_prefetch()
	_poll_pending(dt)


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
