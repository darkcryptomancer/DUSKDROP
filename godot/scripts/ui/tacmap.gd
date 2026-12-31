class_name HudTacMap
extends Control
## Carte tactique plein écran — portage de js/game/tacmap.js (touche M / R3) :
## vue complète de l'arène (murs, sites, boutiques, largages, C4, zone de gaz),
## position du joueur (triangle orienté), alliés et ennemis.
## Widget ajouté par GameHud, affiché par-dessus le HUD.

const COL_TITLE := Color("#eef3f8")
const COL_MUTED := Color("#98a6b5")
const COL_ZONE := Color("#8fe08f")
const COL_BG := Color("#c9b28a")
const COL_WALL := Color("#4a5560")
const COL_CRATE := Color("#8b6a43")
const COL_DOOR := Color("#9e5c3f")
const COL_OK := Color("#7ee787")
const COL_DROP := Color("#ffd75e")
const COL_CT := Color("#5ca9e6")
const COL_ENEMY := Color("#ef5350")
const COL_ZONE_FILL := Color(96.0 / 255.0, 190.0 / 255.0, 110.0 / 255.0, 0.28)
const COL_ZONE_RING := Color("#8fe08f")
const GRID_STEP := 16.0


class MapCanvas extends Control:
	var map: HudTacMap = null

	func _draw() -> void:
		if map != null:
			map.draw_map(self)


var player: Player = null
var bounds: Dictionary = {}
var walls: Array = []
var sites: Array = []
var buy_stations: Array = []
var loadout_drops: Array = []
var bots: Array = []
var zone: Dictionary = {}
var bomb_state: Dictionary = {}

var _font_bold: Font
var _font_semi: Font
var _dim: TextureRect
var _card: PanelContainer
var _title: Label
var _zone_info: Label
var _close_hint: Label
var _canvas: MapCanvas


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	_font_bold = _make_font(800)
	_font_semi = _make_font(700)

	# Voile sombre radial (équivalent .overlay)
	_dim = TextureRect.new()
	_dim.name = "Dim"
	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 1.0])
	grad.colors = PackedColorArray([
		Color(16.0 / 255.0, 22.0 / 255.0, 30.0 / 255.0, 0.80),
		Color(7.0 / 255.0, 10.0 / 255.0, 14.0 / 255.0, 0.95),
	])
	var dim_tex := GradientTexture2D.new()
	dim_tex.gradient = grad
	dim_tex.width = 256
	dim_tex.height = 256
	dim_tex.fill = GradientTexture2D.FILL_RADIAL
	dim_tex.fill_from = Vector2(0.5, 0.5)
	dim_tex.fill_to = Vector2(1.0, 1.0)
	_dim.texture = dim_tex
	_dim.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_dim.stretch_mode = TextureRect.STRETCH_SCALE
	_dim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_dim)
	_dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var center := CenterContainer.new()
	center.name = "Center"
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	_card = PanelContainer.new()
	_card.name = "MapCard"
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(13.0 / 255.0, 17.0 / 255.0, 23.0 / 255.0, 0.92)
	sb.border_color = Color(1.0, 1.0, 1.0, 0.14)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(12)
	sb.content_margin_left = 14.0
	sb.content_margin_right = 14.0
	sb.content_margin_top = 14.0
	sb.content_margin_bottom = 14.0
	sb.anti_aliasing = true
	_card.add_theme_stylebox_override("panel", sb)
	_card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.add_child(_card)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 10)
	vbox.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_card.add_child(vbox)

	var head := HBoxContainer.new()
	head.name = "MapHead"
	head.add_theme_constant_override("separation", 18)
	head.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vbox.add_child(head)

	_title = _make_label(tr("TACMAP_TITLE"), 13, COL_TITLE, _font_bold)
	_title.custom_minimum_size = Vector2(140.0, 0.0)
	head.add_child(_title)

	_zone_info = _make_label("", 12, COL_ZONE, _font_bold, HORIZONTAL_ALIGNMENT_CENTER)
	_zone_info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(_zone_info)

	_close_hint = _make_label(tr("TACMAP_CLOSE_HINT"), 12, COL_MUTED, _font_bold, HORIZONTAL_ALIGNMENT_RIGHT)
	_close_hint.custom_minimum_size = Vector2(160.0, 0.0)
	head.add_child(_close_hint)

	_canvas = MapCanvas.new()
	_canvas.name = "MapCanvas"
	_canvas.map = self
	_canvas.clip_contents = true
	_canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vbox.add_child(_canvas)

	_update_canvas_size()


func _make_font(weight: int) -> SystemFont:
	var f := SystemFont.new()
	f.font_names = PackedStringArray([
		"Segoe UI", "Segoe UI Symbol", "Segoe UI Emoji", "Noto Sans", "Arial", "sans-serif",
	])
	f.font_weight = weight
	f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	return f


func _make_label(text: String, fsize: int, col: Color, font: Font,
		align: int = HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var lbl := Label.new()
	lbl.text = text
	lbl.add_theme_font_override("font", font)
	lbl.add_theme_font_size_override("font_size", fsize)
	lbl.add_theme_color_override("font_color", col)
	lbl.horizontal_alignment = align
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return lbl


func setup(arena_meta: Dictionary, p: Player) -> void:
	player = p
	bounds = arena_meta.get("bounds", {})
	walls = arena_meta.get("radar_walls", [])
	sites = arena_meta.get("sites", [])
	buy_stations = arena_meta.get("buy_stations", [])


func set_zone(z: Dictionary) -> void:
	zone = z


func set_bots(list: Array) -> void:
	bots = list


func set_loadout_drops(list: Array) -> void:
	loadout_drops = list


func set_bomb_state(state: Dictionary) -> void:
	bomb_state = state


func toggle() -> void:
	set_open(not visible)


func set_open(open: bool) -> void:
	if visible == open:
		return
	visible = open
	if open:
		_update_canvas_size()
		_refresh_header()
		_canvas.queue_redraw()


func _update_canvas_size() -> void:
	if _canvas == null:
		return
	var vs := get_viewport_rect().size
	var s := floorf(minf(vs.y * 0.74, vs.x * 0.90))
	s = maxf(s, 240.0)
	_canvas.custom_minimum_size = Vector2(s, s)
	_canvas.size = Vector2(s, s)


func _refresh_header() -> void:
	_zone_info.text = _zone_text()


func _zone_text() -> String:
	if zone.is_empty():
		return ""
	var mode := str(zone.get("mode", "idle"))
	var sec := int(ceil(maxf(0.0, float(zone.get("timer", 0.0)))))
	if mode == "shrink":
		return tr("HUD_GAS_SHRINK")
	if mode == "final":
		return tr("TACMAP_GAS_FINAL")
	return tr("HUD_GAS_TIMER") % [sec / 60, sec % 60]


func retranslate() -> void:
	if _title != null:
		_title.text = tr("TACMAP_TITLE")
	if _close_hint != null:
		_close_hint.text = tr("TACMAP_CLOSE_HINT")
	_refresh_header()


func _process(_dt: float) -> void:
	if not visible:
		return
	var vs := get_viewport_rect().size
	var want := maxf(240.0, floorf(minf(vs.y * 0.74, vs.x * 0.90)))
	if absf(_canvas.size.x - want) > 0.5:
		_update_canvas_size()
	_refresh_header()
	_canvas.queue_redraw()


# ===========================================================================
# Dessin de la carte (équivalent _renderTacMap)
# ===========================================================================
func draw_map(c: Control) -> void:
	var s := floorf(minf(c.size.x, c.size.y))
	if s <= 1.0:
		return
	var min_x := float(bounds.get("min_x", -48.0))
	var max_x := float(bounds.get("max_x", 48.0))
	var min_z := float(bounds.get("min_z", -48.0))
	var max_z := float(bounds.get("max_z", 48.0))
	var span := maxf(max_x - min_x, max_z - min_z)
	if span <= 0.01:
		span = 96.0
	var scale := s / span
	var ox := (s - (max_x - min_x) * scale) * 0.5
	var oz := (s - (max_z - min_z) * scale) * 0.5

	# Fond de carte (thème sable)
	c.draw_rect(Rect2(0.0, 0.0, c.size.x, c.size.y), Color("#0d1117"))
	c.draw_rect(Rect2(0.0, 0.0, s, s), COL_BG)

	# Grille (pas de 16 m sur l'arène compacte, comme le web)
	var grid_col := Color(0.0, 0.0, 0.0, 0.09)
	var gx := ceilf(min_x / GRID_STEP) * GRID_STEP
	while gx <= max_x + 0.001:
		var px := ox + (gx - min_x) * scale
		c.draw_line(Vector2(px, 0.0), Vector2(px, s), grid_col, 1.0)
		gx += GRID_STEP
	var gz := ceilf(min_z / GRID_STEP) * GRID_STEP
	while gz <= max_z + 0.001:
		var pz := oz + (gz - min_z) * scale
		c.draw_line(Vector2(0.0, pz), Vector2(s, pz), grid_col, 1.0)
		gz += GRID_STEP

	# Murs / caisses / portes
	for w in walls:
		var kind := str(w.get("kind", "wall"))
		var col := COL_WALL
		if kind == "crate":
			col = COL_CRATE
		elif kind == "door":
			col = COL_DOOR
		var rx := ox + (float(w["x"]) - min_x) * scale
		var rz := oz + (float(w["z"]) - min_z) * scale
		c.draw_rect(Rect2(rx, rz, maxf(1.0, float(w["w"]) * scale), maxf(1.0, float(w["d"]) * scale)), col)

	# Zone de gaz : assombrit l'extérieur (vert) + anneau, cible en pointillés
	if not zone.is_empty():
		var zc: Vector3 = zone.get("center", Vector3.ZERO)
		var zx := ox + (zc.x - min_x) * scale
		var zz := oz + (zc.z - min_z) * scale
		var zr := float(zone.get("radius", 0.0)) * scale
		if zr > 0.5:
			var zctr := Vector2(zx, zz)
			var big := maxf(s, (max_x - min_x) * scale) * 4.0
			var segs := 96
			for i in range(segs):
				var a0 := TAU * float(i) / float(segs)
				var a1 := TAU * float(i + 1) / float(segs)
				var d0 := Vector2(cos(a0), sin(a0))
				var d1 := Vector2(cos(a1), sin(a1))
				c.draw_colored_polygon(PackedVector2Array([
					zctr + d0 * zr, zctr + d1 * zr, zctr + d1 * big, zctr + d0 * big,
				]), COL_ZONE_FILL)
			c.draw_arc(zctr, zr, 0.0, TAU, 64, COL_ZONE_RING, 2.5, true)
		if str(zone.get("mode", "")) == "shrink":
			var tc: Vector3 = zone.get("target_center", zone.get("targetCenter", zc))
			var tr := float(zone.get("target_radius", zone.get("targetRadius", 0.0))) * scale
			if tr > 0.5:
				var tctr := Vector2(ox + (tc.x - min_x) * scale, oz + (tc.z - min_z) * scale)
				var dash_col := Color(1.0, 1.0, 1.0, 0.75)
				var dashes := 24
				for k in range(dashes):
					var a0 := TAU * float(k) / float(dashes)
					var a1 := a0 + (TAU / float(dashes)) * 0.55
					c.draw_arc(tctr, tr, a0, a1, 6, dash_col, 1.5, true)

	# Boutiques (buy stations) : carrés verts avec « $ »
	for st in buy_stations:
		var sx: float
		var sz: float
		if st is Array:
			var arr: Array = st
			sx = ox + (float(arr[0]) - min_x) * scale
			sz = oz + (float(arr[1]) - min_z) * scale
		elif st is Dictionary:
			var d: Dictionary = st
			sx = ox + (float(d.get("x", 0.0)) - min_x) * scale
			sz = oz + (float(d.get("z", 0.0)) - min_z) * scale
		else:
			continue
		c.draw_rect(Rect2(sx - 5.0, sz - 5.0, 10.0, 10.0), COL_OK)
		var ts := _font_bold.get_string_size("$", HORIZONTAL_ALIGNMENT_CENTER, -1, 11)
		c.draw_string(_font_bold, Vector2(sx - ts.x * 0.5, sz + ts.y * 0.32), "$",
			HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color("#0a1a10"))

	# Largages de loadout (hors largages de bots)
	for dd in loadout_drops:
		if not dd is Dictionary or bool((dd as Dictionary).get("bot_drop", false)):
			continue
		var dp: Vector3 = (dd as Dictionary).get("pos", Vector3.ZERO)
		var dx := ox + (dp.x - min_x) * scale
		var dz := oz + (dp.z - min_z) * scale
		c.draw_rect(Rect2(dx - 5.0, dz - 5.0, 10.0, 10.0), COL_DROP)
		c.draw_rect(Rect2(dx - 5.0, dz - 5.0, 10.0, 10.0), Color("#1a1406"), false, 1.5)

	# C4 posée / au sol
	if not bomb_state.is_empty() and (bool(bomb_state.get("planted", false)) \
			or bool(bomb_state.get("dropped", false))):
		var bp: Vector3 = bomb_state.get("pos", Vector3.ZERO)
		var bx := ox + (bp.x - min_x) * scale
		var bz := oz + (bp.z - min_z) * scale
		c.draw_rect(Rect2(bx - 4.0, bz - 4.0, 8.0, 8.0), Color("#ff2222"))

	# Alliés (bleu) puis ennemis (couleur de teinte ou rouge)
	for b in bots:
		if b is Dictionary and b.has("alive") and not bool(b["alive"]):
			continue
		if not b is Dictionary:
			continue
		var bd: Dictionary = b
		var bp2: Vector3 = bd.get("pos", Vector3.ZERO)
		var bx2 := ox + (bp2.x - min_x) * scale
		var bz2 := oz + (bp2.z - min_z) * scale
		if bool(bd.get("ally", false)):
			c.draw_circle(Vector2(bx2, bz2), 4.0, COL_CT)
		else:
			var ecol := COL_ENEMY
			if bd.has("tint") and bd["tint"] is Color:
				ecol = bd["tint"]
			c.draw_circle(Vector2(bx2, bz2), 4.0, ecol)

	# Joueur : triangle blanc orienté par le regard, contour sombre
	if player != null and is_instance_valid(player):
		var px := ox + (player.global_position.x - min_x) * scale
		var pz := oz + (player.global_position.z - min_z) * scale
		var dx2 := -sin(player.yaw)
		var dz2 := -cos(player.yaw)
		var tri := PackedVector2Array([
			Vector2(px + dx2 * 11.0, pz + dz2 * 11.0),
			Vector2(px - dx2 * 5.0 - dz2 * 6.0, pz - dz2 * 5.0 + dx2 * 6.0),
			Vector2(px - dx2 * 5.0 + dz2 * 6.0, pz - dz2 * 5.0 - dx2 * 6.0),
		])
		c.draw_colored_polygon(tri, Color.WHITE)
		c.draw_polyline(PackedVector2Array([tri[0], tri[1], tri[2], tri[0]]), Color("#0d1117"), 1.5, true)
