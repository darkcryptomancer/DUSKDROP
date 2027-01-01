class_name HudRadar
extends Control
## Radar 2D du HUD — portage de js/game/radar.js.
## Canvas 168 × 168, échelle 1,9 px/m, l'avant du joueur vers le haut.
## Dessine murs/caisses/portes proches, sites A/B, boutiques, largages,
## C4, zone de gaz et bots (clampés sur le bord en Battle Royale).

const RADAR_SIZE := 168.0
const RADAR_SCALE := 1.9
const RADAR_CULL := 60.0
const RADAR_BR_RADIUS := 78.0
const RADAR_CULL_DIST := 44.0

const COL_BG := Color("#182028")
const COL_WALL := Color("#3a4652")
const COL_CRATE := Color("#8b6a43")
const COL_DOOR := Color("#9e5c3f")
const COL_SITE_FILL := Color(235.0 / 255.0, 88.0 / 255.0, 65.0 / 255.0, 0.25)
const COL_SITE_RING := Color(1.0, 0.54, 0.4, 0.6)
const COL_SITE_TEXT := Color("#ff8a65")
const COL_OK := Color("#7ee787")
const COL_CT := Color("#5ca9e6")
const COL_ENEMY := Color("#ef5350")
const COL_DROP := Color("#ffd75e")
const COL_BOMB := Color("#ff2222")
const COL_ZONE_FILL := Color(96.0 / 255.0, 190.0 / 255.0, 110.0 / 255.0, 0.22)
const COL_ZONE_RING := Color(140.0 / 255.0, 235.0 / 255.0, 150.0 / 255.0, 0.85)

var player: Player = null
var walls: Array = []
var sites: Array = []
var buy_stations: Array = []
var loadout_drops: Array = []
var bomb_state: Dictionary = {}
var bots: Array = []
var zone: Dictionary = {}
var _font: Font


func _ready() -> void:
	custom_minimum_size = Vector2(RADAR_SIZE, RADAR_SIZE)
	size = custom_minimum_size
	clip_contents = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_font = get_theme_default_font()


func _process(_dt: float) -> void:
	if player != null and is_instance_valid(player) and is_visible_in_tree():
		queue_redraw()


func _draw() -> void:
	draw_rect(Rect2(0.0, 0.0, RADAR_SIZE, RADAR_SIZE), COL_BG)
	if player == null or not is_instance_valid(player):
		return
	var c := Vector2(RADAR_SIZE, RADAR_SIZE) * 0.5
	var px := player.global_position.x
	var pz := player.global_position.z

	# Rotation autour du centre : l'avant du joueur reste en haut
	draw_set_transform(c, player.yaw, Vector2.ONE)

	# Murs / caisses / portes proches (rayon visible ≈ 44 m)
	for w in walls:
		var rx: float = float(w["x"]) - px
		var rz: float = float(w["z"]) - pz
		var ww: float = float(w["w"])
		var dd: float = float(w["d"])
		if rx > RADAR_CULL or rx + ww < -RADAR_CULL or rz > RADAR_CULL or rz + dd < -RADAR_CULL:
			continue
		var kind: String = str(w.get("kind", "wall"))
		var col := COL_WALL
		if kind == "crate":
			col = COL_CRATE
		elif kind == "door":
			col = COL_DOOR
		draw_rect(Rect2(rx * RADAR_SCALE, rz * RADAR_SCALE, ww * RADAR_SCALE, dd * RADAR_SCALE), col)

	# Sites A & B
	for s in sites:
		var sc: Vector3 = s["center"]
		var sx := (sc.x - px) * RADAR_SCALE
		var sz := (sc.z - pz) * RADAR_SCALE
		var sr: float = float(s["radius"]) * RADAR_SCALE
		draw_circle(Vector2(sx, sz), sr, COL_SITE_FILL)
		draw_arc(Vector2(sx, sz), sr, 0.0, TAU, 28, COL_SITE_RING, 1.2, true)
		var text: String = str(s.get("id", ""))
		var tsize := _font.get_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, 11)
		draw_string(_font, Vector2(sx - tsize.x * 0.5, sz + tsize.y * 0.32), text,
			HORIZONTAL_ALIGNMENT_LEFT, -1, 11, COL_SITE_TEXT)

	# Boutiques ($) : carrés verts
	for st in buy_stations:
		var bx0 := 0.0
		var bz0 := 0.0
		if st is Dictionary:
			bx0 = float((st as Dictionary).get("x", 0.0))
			bz0 = float((st as Dictionary).get("z", 0.0))
		elif st is Array and (st as Array).size() >= 2:
			bx0 = float((st as Array)[0])
			bz0 = float((st as Array)[2]) if (st as Array).size() > 2 else float((st as Array)[1])
		else:
			continue
		var bx := (bx0 - px) * RADAR_SCALE
		var bz := (bz0 - pz) * RADAR_SCALE
		if Vector2(bx, bz).length() > 80.0:
			continue
		draw_rect(Rect2(bx - 4.0, bz - 4.0, 8.0, 8.0), COL_OK)
		var ds := _font.get_string_size("$", HORIZONTAL_ALIGNMENT_CENTER, -1, 8)
		draw_string(_font, Vector2(bx - ds.x * 0.5, bz + ds.y * 0.34), "$",
			HORIZONTAL_ALIGNMENT_LEFT, -1, 8, Color("#0a1a10"))

	# Largages de loadout (hors largages de bots)
	for d in loadout_drops:
		if bool(d.get("bot_drop", false)):
			continue
		var dp: Vector3 = d.get("pos", Vector3.ZERO)
		var dx := (dp.x - px) * RADAR_SCALE
		var dz := (dp.z - pz) * RADAR_SCALE
		if Vector2(dx, dz).length() > 80.0:
			continue
		draw_rect(Rect2(dx - 4.0, dz - 4.0, 8.0, 8.0), COL_DROP)
		draw_rect(Rect2(dx - 4.0, dz - 4.0, 8.0, 8.0), Color("#1a1406"), false, 1.0)

	# Bombe C4 (posée ou au sol)
	if not bomb_state.is_empty() and (bool(bomb_state.get("planted", false)) \
			or bool(bomb_state.get("dropped", false))):
		var bp: Vector3 = bomb_state.get("pos", Vector3.ZERO)
		var bx2 := (bp.x - px) * RADAR_SCALE
		var bz2 := (bp.z - pz) * RADAR_SCALE
		draw_rect(Rect2(bx2 - 3.5, bz2 - 3.5, 7.0, 7.0), COL_BOMB)

	# Zone de gaz (cercle sûr) : assombrit l'extérieur et trace la limite
	if not zone.is_empty():
		var zc: Vector3 = zone.get("center", Vector3.ZERO)
		var zx := (zc.x - px) * RADAR_SCALE
		var zz := (zc.z - pz) * RADAR_SCALE
		var zr := float(zone.get("radius", 0.0)) * RADAR_SCALE
		if zr > 0.0:
			var zcenter := Vector2(zx, zz)
			var outer := 700.0
			if zr < outer:
				var segs := 72
				for i in range(segs):
					var a0 := TAU * float(i) / float(segs)
					var a1 := TAU * float(i + 1) / float(segs)
					var d0 := Vector2(cos(a0), sin(a0))
					var d1 := Vector2(cos(a1), sin(a1))
					draw_colored_polygon(PackedVector2Array([
						zcenter + d0 * zr, zcenter + d1 * zr,
						zcenter + d1 * outer, zcenter + d0 * outer,
					]), COL_ZONE_FILL)
			draw_arc(zcenter, zr, 0.0, TAU, 48, COL_ZONE_RING, 1.5, true)

	# Bots (BR : tous indiqués, ramenés sur le bord du radar s'ils sont loin)
	for b in bots:
		if b.has("alive") and not bool(b["alive"]):
			continue
		var bpos: Vector3 = b.get("pos", Vector3.ZERO)
		var bx3 := (bpos.x - px) * RADAR_SCALE
		var bz3 := (bpos.z - pz) * RADAR_SCALE
		var ally := bool(b.get("ally", false))
		var is_br := bool(b.get("br", true))
		var bdist := sqrt(bx3 * bx3 + bz3 * bz3)
		if not is_br and bdist > RADAR_CULL_DIST * RADAR_SCALE:
			continue
		var edge := false
		if bdist > RADAR_BR_RADIUS:
			if is_br:
				bx3 = bx3 / bdist * RADAR_BR_RADIUS
				bz3 = bz3 / bdist * RADAR_BR_RADIUS
				edge = true
			else:
				continue
		var dist2d := Vector2(bpos.x - px, bpos.z - pz).length()
		var near := maxf(0.0, 1.0 - dist2d / 32.0)
		var radius := 2.6 if edge else 3.4 + near * near * 5.2
		var col := COL_CT if ally else COL_ENEMY
		if not ally and b.has("tint") and b["tint"] is Color:
			col = b["tint"]
		draw_circle(Vector2(bx3, bz3), radius, col)
		if not edge and near > 0.5:
			var halo := Color(190.0 / 255.0, 225.0 / 255.0, 1.0, 0.75) if ally else Color(1.0, 1.0, 1.0, 0.8)
			draw_arc(Vector2(bx3, bz3), radius + 1.2, 0.0, TAU, 20, halo, 1.0, true)

	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# Flèche joueur (blanche, pointe vers le haut)
	draw_colored_polygon(PackedVector2Array([
		c + Vector2(0.0, -6.0),
		c + Vector2(-4.0, 4.0),
		c + Vector2(4.0, 4.0),
	]), Color.WHITE)
