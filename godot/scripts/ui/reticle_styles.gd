class_name ReticleStyles
extends RefCounted
## Réticules de lunettes (12 styles, image de référence type lunettes tactiques)
## et d'optiques point rouge / holographiques / prismatiques (12 styles).
## Dessinés en HUD par ScopeOverlay et RedDotOverlay.

const RED := Color(0.96, 0.13, 0.10, 0.96)
const RED_SOFT := Color(0.96, 0.13, 0.10, 0.40)
const BLACK := Color(0.0, 0.0, 0.0, 0.88)
const BLACK_SOFT := Color(0.0, 0.0, 0.0, 0.55)

const SCOPE_RETICLES := [
	"g4", "g4_il", "g4_il_drop", "hsi_cqb", "hsi", "moa_il",
	"br_il", "brw_il", "plr_il", "mil", "plex", "lri_pro",
]
const OPTIC_RETICLES := [
	"moa_dot_2", "3pw4", "3pw_moa", "creedmoor_6_5", "ballistic_3x", "ballistic_5x",
	"ballistic_circle_dot", "ballistic_cq", "ballistic_cq_1x", "ballistic_dot",
	"ballistic_e2", "ballistic_e3",
]


static func _seg(ci: CanvasItem, a: Vector2, b: Vector2, col: Color, w: float) -> void:
	ci.draw_line(a, b, col, w, true)


static func _dot(ci: CanvasItem, p: Vector2, radius: float, col: Color) -> void:
	ci.draw_circle(p, radius, col)


static func _red_dot(ci: CanvasItem, p: Vector2, radius: float) -> void:
	ci.draw_circle(p, radius * 3.4, Color(1.0, 0.12, 0.08, 0.12))
	ci.draw_circle(p, radius * 2.1, RED_SOFT)
	ci.draw_circle(p, radius * 1.45, Color(0.03, 0.0, 0.0, 0.55))
	ci.draw_circle(p, radius, RED)
	ci.draw_circle(p + Vector2(-radius * 0.25, -radius * 0.25), radius * 0.34, Color(1.0, 0.78, 0.70, 0.9))


static func _ring(ci: CanvasItem, c: Vector2, radius: float, col: Color, w: float) -> void:
	ci.draw_arc(c, radius, 0.0, TAU, 56, col, w, true)


static func _hashes(ci: CanvasItem, origin: Vector2, dir: Vector2, normal: Vector2,
		count: int, step: float, half_len: float, col: Color, w: float) -> void:
	for i in range(count):
		var p := origin + dir * (step * float(i + 1))
		_seg(ci, p - normal * half_len, p + normal * half_len, col, w)


static func _duplex_scope(ci: CanvasItem, c: Vector2, r: float, thick: float, thin: float) -> void:
	var L := r * 0.98
	var inner := r * 0.43
	# Poteaux épais gauche / droite / bas (style G4 / Plex)
	_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-inner, 0.0), BLACK, thick)
	_seg(ci, c + Vector2(L, 0.0), c + Vector2(inner, 0.0), BLACK, thick)
	_seg(ci, c + Vector2(0.0, inner), c + Vector2(0.0, L), BLACK, thick)
	# Fils fins
	_seg(ci, c + Vector2(-inner, 0.0), c + Vector2(inner, 0.0), BLACK, thin)
	_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, inner), BLACK, thin)


static func _cross_thin(ci: CanvasItem, c: Vector2, r: float, col: Color, w: float, gap: float = 0.0) -> void:
	var L := r * 0.98
	if gap > 0.0:
		_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-gap, 0.0), col, w)
		_seg(ci, c + Vector2(gap, 0.0), c + Vector2(L, 0.0), col, w)
		_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -gap), col, w)
		_seg(ci, c + Vector2(0.0, gap), c + Vector2(0.0, L), col, w)
	else:
		_seg(ci, c + Vector2(-L, 0.0), c + Vector2(L, 0.0), col, w)
		_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, L), col, w)


static func _ladder(ci: CanvasItem, c: Vector2, r: float, count: int, col: Color, w: float, start_y: float = 0.10) -> void:
	var step := r * 0.062
	var y0 := c.y + r * start_y
	for i in range(count):
		var y := y0 + step * float(i)
		var half := r * (0.075 - float(i) * 0.006)
		if half < r * 0.02:
			half = r * 0.02
		_seg(ci, Vector2(c.x - half, y), Vector2(c.x + half, y), col, w)
		# petits points latéraux sur les barres de chute
		_dot(ci, Vector2(c.x - half - r * 0.025, y), maxf(0.9, r * 0.008), col)
		_dot(ci, Vector2(c.x + half + r * 0.025, y), maxf(0.9, r * 0.008), col)


static func draw_scope(ci: CanvasItem, c: Vector2, r: float, id: String) -> void:
	var thin := maxf(1.3, r * 0.007)
	var thick := maxf(3.6, r * 0.023)
	var hash_len := maxf(2.6, r * 0.022)
	var step := r * 0.060
	match id:
		"g4":
			_duplex_scope(ci, c, r, thick * 1.25, thin)
		"g4_il":
			_duplex_scope(ci, c, r, thick, thin)
			_red_dot(ci, c, maxf(1.6, r * 0.014))
		"g4_il_drop":
			_duplex_scope(ci, c, r, thick, thin)
			_seg(ci, c + Vector2(0.0, 0.0), c + Vector2(0.0, r * 0.80), BLACK_SOFT, thin * 0.9)
			_hashes(ci, c, Vector2(0.0, 1.0), Vector2(1.0, 0.0), 8, step * 0.85, hash_len, BLACK_SOFT, thin * 0.85)
			_red_dot(ci, c, maxf(1.6, r * 0.014))
		"hsi_cqb":
			_cross_thin(ci, c, r, BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 9, step, hash_len, BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 9, step, hash_len, BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(0.0, -1.0), Vector2(1.0, 0.0), 9, step, hash_len, BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(0.0, 1.0), Vector2(1.0, 0.0), 9, step, hash_len, BLACK, thin * 0.9)
			_seg(ci, c + Vector2(-r * 0.98, 0.0), c + Vector2(-r * 0.72, 0.0), BLACK, thick)
			_seg(ci, c + Vector2(r * 0.98, 0.0), c + Vector2(r * 0.72, 0.0), BLACK, thick)
			_seg(ci, c + Vector2(0.0, r * 0.72), c + Vector2(0.0, r * 0.98), BLACK, thick)
			_ring(ci, c, r * 0.13, RED, maxf(2.2, r * 0.014))
			_red_dot(ci, c, maxf(1.8, r * 0.016))
		"hsi":
			_cross_thin(ci, c, r, BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 10, step, hash_len, BLACK, thin * 0.85)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 10, step, hash_len, BLACK, thin * 0.85)
			_hashes(ci, c, Vector2(0.0, 1.0), Vector2(1.0, 0.0), 10, step, hash_len, BLACK, thin * 0.85)
			_seg(ci, c + Vector2(-r * 0.98, 0.0), c + Vector2(-r * 0.74, 0.0), BLACK, thick * 0.85)
			_seg(ci, c + Vector2(r * 0.98, 0.0), c + Vector2(r * 0.74, 0.0), BLACK, thick * 0.85)
			_seg(ci, c + Vector2(0.0, r * 0.74), c + Vector2(0.0, r * 0.98), BLACK, thick * 0.85)
			_ring(ci, c, r * 0.09, RED, maxf(1.8, r * 0.011))
			_red_dot(ci, c, maxf(1.5, r * 0.013))
		"moa_il":
			_cross_thin(ci, c, r, BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 14, step * 0.8, hash_len, BLACK, thin * 0.85)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 14, step * 0.8, hash_len, BLACK, thin * 0.85)
			_hashes(ci, c, Vector2(0.0, 1.0), Vector2(1.0, 0.0), 14, step * 0.8, hash_len, BLACK, thin * 0.85)
			_hashes(ci, c, Vector2(0.0, -1.0), Vector2(1.0, 0.0), 14, step * 0.8, hash_len, BLACK, thin * 0.85)
			_red_dot(ci, c, maxf(1.4, r * 0.012))
		"br_il":
			_cross_thin(ci, c, r, BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 10, step, hash_len * 0.9, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 10, step, hash_len * 0.9, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(0.0, 1.0), Vector2(1.0, 0.0), 10, step, hash_len * 0.9, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(0.0, -1.0), Vector2(1.0, 0.0), 10, step, hash_len * 0.9, BLACK_SOFT, thin * 0.8)
			_seg(ci, c + Vector2(-r * 0.05, 0.0), c + Vector2(r * 0.05, 0.0), RED, thin * 1.3)
			_seg(ci, c + Vector2(0.0, -r * 0.05), c + Vector2(0.0, r * 0.05), RED, thin * 1.3)
			_red_dot(ci, c, maxf(1.3, r * 0.011))
		"brw_il":
			_cross_thin(ci, c, r, BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 9, step, hash_len * 0.8, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 9, step, hash_len * 0.8, BLACK_SOFT, thin * 0.8)
			_seg(ci, c + Vector2(-r * 0.98, 0.0), c + Vector2(-r * 0.76, 0.0), BLACK, thick * 0.8)
			_seg(ci, c + Vector2(r * 0.98, 0.0), c + Vector2(r * 0.76, 0.0), BLACK, thick * 0.8)
			_ladder(ci, c, r, 7, RED_SOFT, thin * 1.1, 0.09)
			_seg(ci, c + Vector2(-r * 0.04, 0.0), c + Vector2(r * 0.04, 0.0), RED, thin * 1.3)
			_seg(ci, c + Vector2(0.0, -r * 0.04), c + Vector2(0.0, r * 0.04), RED, thin * 1.3)
			_red_dot(ci, c, maxf(1.2, r * 0.010))
		"plr_il":
			_duplex_scope(ci, c, r, thick * 0.9, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 8, step, hash_len * 0.8, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 8, step, hash_len * 0.8, BLACK_SOFT, thin * 0.8)
			_ladder(ci, c, r, 8, BLACK, thin * 0.95, 0.10)
			_seg(ci, c + Vector2(0.0, 0.0), c + Vector2(0.0, r * 0.85), BLACK_SOFT, thin * 0.8)
			_red_dot(ci, c, maxf(1.4, r * 0.012))
		"mil":
			_cross_thin(ci, c, r, BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 12, step * 0.85, hash_len, BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 12, step * 0.85, hash_len, BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(0.0, 1.0), Vector2(1.0, 0.0), 12, step * 0.85, hash_len, BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(0.0, -1.0), Vector2(1.0, 0.0), 12, step * 0.85, hash_len, BLACK, thin * 0.9)
			# Points MIL supplémentairement espacés
			for i in range(3):
				var d := step * 0.85 * float(i + 1)
				_dot(ci, c + Vector2(d * 1.6, 0.0), maxf(1.2, r * 0.009), BLACK)
				_dot(ci, c + Vector2(-d * 1.6, 0.0), maxf(1.2, r * 0.009), BLACK)
				_dot(ci, c + Vector2(0.0, d * 1.6), maxf(1.2, r * 0.009), BLACK)
				_dot(ci, c + Vector2(0.0, -d * 1.6), maxf(1.2, r * 0.009), BLACK)
			_red_dot(ci, c, maxf(1.3, r * 0.011))
		"plex":
			_duplex_scope(ci, c, r, thick * 1.3, thin)
		"lri_pro":
			_cross_thin(ci, c, r, BLACK, thin)
			_seg(ci, c + Vector2(0.0, r * 0.45), c + Vector2(0.0, r * 0.98), BLACK, thick)
			_seg(ci, c + Vector2(-r * 0.98, 0.0), c + Vector2(-r * 0.72, 0.0), BLACK, thick * 0.85)
			_seg(ci, c + Vector2(r * 0.98, 0.0), c + Vector2(r * 0.72, 0.0), BLACK, thick * 0.85)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 9, step * 0.8, hash_len * 0.85, RED, thin * 0.95)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 9, step * 0.8, hash_len * 0.85, RED, thin * 0.95)
			_ladder(ci, c, r, 8, RED_SOFT, thin * 1.0, 0.09)
			_seg(ci, c + Vector2(-r * 0.035, 0.0), c + Vector2(r * 0.035, 0.0), RED, thin * 1.4)
			_seg(ci, c + Vector2(0.0, -r * 0.035), c + Vector2(0.0, r * 0.035), RED, thin * 1.4)
			_red_dot(ci, c, maxf(1.3, r * 0.011))
		_:
			_duplex_scope(ci, c, r, thick, thin)
			_red_dot(ci, c, maxf(1.6, r * 0.014))


static func _optic_tree(ci: CanvasItem, c: Vector2, s: float, col: Color, rows: int, w: float) -> void:
	var step := 15.0 * s
	for i in range(rows):
		var y := c.y + step * float(i + 1)
		var half := (14.0 + float(i) * 5.0) * s
		_seg(ci, Vector2(c.x - half, y), Vector2(c.x + half, y), col, w)
		_dot(ci, Vector2(c.x - half - 5.0 * s, y), 1.2 * s, col)
		_dot(ci, Vector2(c.x + half + 5.0 * s, y), 1.2 * s, col)


static func draw_optic(ci: CanvasItem, c: Vector2, id: String, s: float) -> void:
	var thin := maxf(1.2, 1.5 * s)
	var thick := maxf(2.4, 3.0 * s)
	var hash_len := 5.0 * s
	var step := 15.0 * s
	var L := 170.0 * s
	match id:
		"moa_dot_2":
			_red_dot(ci, c, 3.2 * s)
		"3pw4":
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-9.0 * s, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(9.0 * s, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -9.0 * s), BLACK, thin)
			_seg(ci, c + Vector2(0.0, 9.0 * s), c + Vector2(0.0, L), BLACK, thin)
			_seg(ci, c + Vector2(-L * 0.55, 0.0), c + Vector2(-L * 0.42, 0.0), BLACK, thick)
			_seg(ci, c + Vector2(L * 0.55, 0.0), c + Vector2(L * 0.42, 0.0), BLACK, thick)
			_seg(ci, c + Vector2(0.0, L * 0.55), c + Vector2(0.0, L * 0.42), BLACK, thick)
			_red_dot(ci, c, 1.7 * s)
		"3pw_moa":
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-12.0 * s, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(12.0 * s, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -12.0 * s), BLACK, thin)
			_seg(ci, c + Vector2(0.0, 12.0 * s), c + Vector2(0.0, L * 0.5), BLACK, thin)
			_seg(ci, c + Vector2(0.0, L * 0.5), c + Vector2(0.0, L), BLACK, thick * 1.8)
			# Ladder MOA sous le centre
			for i in range(7):
				var y := c.y + step * 0.9 * float(i + 1)
				var half := (16.0 - float(i) * 1.2) * s
				_seg(ci, Vector2(c.x - half, y), Vector2(c.x + half, y), BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 7, step * 0.65, hash_len * 0.8, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 7, step * 0.65, hash_len * 0.8, BLACK_SOFT, thin * 0.8)
			_red_dot(ci, c, 1.7 * s)
		"creedmoor_6_5":
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-14.0 * s, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(14.0 * s, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -14.0 * s), BLACK, thin)
			_seg(ci, c + Vector2(0.0, 14.0 * s), c + Vector2(0.0, L), BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 8, step * 0.7, hash_len * 0.8, BLACK, thin * 0.85)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 8, step * 0.7, hash_len * 0.8, BLACK, thin * 0.85)
			_optic_tree(ci, c, s, BLACK, 8, thin * 0.9)
			_seg(ci, c + Vector2(-L * 0.62, 0.0), c + Vector2(-L * 0.50, 0.0), BLACK, thick)
			_seg(ci, c + Vector2(L * 0.50, 0.0), c + Vector2(L * 0.62, 0.0), BLACK, thick)
			_red_dot(ci, c, 1.8 * s)
		"ballistic_3x":
			_ring(ci, c, 16.0 * s, RED, maxf(2.4, 3.2 * s))
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-23.0 * s, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(23.0 * s, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -23.0 * s), BLACK, thin)
			_seg(ci, c + Vector2(0.0, 23.0 * s), c + Vector2(0.0, L), BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 6, step * 0.8, hash_len, BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 6, step * 0.8, hash_len, BLACK, thin * 0.9)
			_ladder(ci, c, 150.0 * s, 5, BLACK_SOFT, thin * 0.85, 0.20)
			_red_dot(ci, c, 2.0 * s)
		"ballistic_5x":
			_ring(ci, c, 12.0 * s, RED, maxf(2.0, 2.6 * s))
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-18.0 * s, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(18.0 * s, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -18.0 * s), BLACK, thin)
			_seg(ci, c + Vector2(0.0, 18.0 * s), c + Vector2(0.0, L), BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 5, step * 0.8, hash_len, BLACK, thin * 0.9)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 5, step * 0.8, hash_len, BLACK, thin * 0.9)
			_ladder(ci, c, 150.0 * s, 4, BLACK_SOFT, thin * 0.85, 0.18)
			_red_dot(ci, c, 1.8 * s)
		"ballistic_circle_dot":
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-24.0 * s, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(24.0 * s, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -24.0 * s), BLACK, thin)
			_seg(ci, c + Vector2(0.0, 24.0 * s), c + Vector2(0.0, L), BLACK, thin)
			_ring(ci, c, 19.0 * s, RED, maxf(2.2, 2.8 * s))
			_red_dot(ci, c, 2.6 * s)
		"ballistic_cq":
			_ring(ci, c, 24.0 * s, RED, maxf(4.4, 5.4 * s))
			_ring(ci, c, 24.0 * s, Color(0.0, 0.0, 0.0, 0.35), maxf(1.0, 1.2 * s))
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-30.0 * s, 0.0), RED, maxf(1.6, 2.0 * s))
			_seg(ci, c + Vector2(30.0 * s, 0.0), c + Vector2(L, 0.0), RED, maxf(1.6, 2.0 * s))
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -30.0 * s), RED, maxf(1.6, 2.0 * s))
			_seg(ci, c + Vector2(0.0, 30.0 * s), c + Vector2(0.0, L), RED, maxf(1.6, 2.0 * s))
			_red_dot(ci, c, 2.4 * s)
		"ballistic_cq_1x":
			_ring(ci, c, 13.0 * s, RED, maxf(2.6, 3.2 * s))
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(-17.0 * s, 0.0), RED_SOFT, maxf(1.3, 1.6 * s))
			_seg(ci, c + Vector2(17.0 * s, 0.0), c + Vector2(L, 0.0), RED_SOFT, maxf(1.3, 1.6 * s))
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -17.0 * s), RED_SOFT, maxf(1.3, 1.6 * s))
			_seg(ci, c + Vector2(0.0, 17.0 * s), c + Vector2(0.0, L), RED_SOFT, maxf(1.3, 1.6 * s))
			_red_dot(ci, c, 2.0 * s)
		"ballistic_dot":
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, L), BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 6, step * 0.85, hash_len, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 6, step * 0.85, hash_len, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(0.0, 1.0), Vector2(1.0, 0.0), 6, step * 0.85, hash_len, BLACK_SOFT, thin * 0.8)
			_hashes(ci, c, Vector2(0.0, -1.0), Vector2(1.0, 0.0), 6, step * 0.85, hash_len, BLACK_SOFT, thin * 0.8)
			_red_dot(ci, c, 2.5 * s)
		"ballistic_e2":
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -8.0 * s), BLACK, thin)
			_seg(ci, c + Vector2(0.0, 8.0 * s), c + Vector2(0.0, L), BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 7, step * 0.8, hash_len * 0.9, BLACK, thin * 0.85)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 7, step * 0.8, hash_len * 0.9, BLACK, thin * 0.85)
			_optic_tree(ci, c, s, BLACK, 6, thin * 0.85)
			_red_dot(ci, c, 2.0 * s)
		"ballistic_e3":
			_seg(ci, c + Vector2(-L, 0.0), c + Vector2(L, 0.0), BLACK, thin)
			_seg(ci, c + Vector2(0.0, -L), c + Vector2(0.0, -10.0 * s), BLACK, thin)
			_seg(ci, c + Vector2(0.0, 10.0 * s), c + Vector2(0.0, L), BLACK, thin)
			_hashes(ci, c, Vector2(1.0, 0.0), Vector2(0.0, 1.0), 8, step * 0.75, hash_len * 0.85, BLACK, thin * 0.85)
			_hashes(ci, c, Vector2(-1.0, 0.0), Vector2(0.0, 1.0), 8, step * 0.75, hash_len * 0.85, BLACK, thin * 0.85)
			_optic_tree(ci, c, s, BLACK, 7, thin * 0.85)
			_hashes(ci, c, Vector2(0.0, 1.0), Vector2(1.0, 0.0), 6, step * 0.75, hash_len * 0.9, BLACK_SOFT, thin * 0.8)
			_red_dot(ci, c, 1.8 * s)
		_:
			_red_dot(ci, c, 3.0 * s)
