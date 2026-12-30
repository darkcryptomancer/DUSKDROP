class_name Crosshair
extends Control
## Réticule dynamique — portage de #crosshair (css/style.css) :
## traits verts #55ff7a de 8 × 2 px + point central 2 × 2 px, ombre portée.
## L'écartement (gap) suit la dispersion réelle de l'arme et se resserre en ADS.

const COL_GREEN := Color("#55ff7a")
const COL_SHADOW := Color(0.0, 0.0, 0.0, 0.85)
const ARM := 8.0
const THICK := 2.0

var gap := 6.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func _draw() -> void:
	var c := size * 0.5
	var dirs := [Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1)]
	for d in dirs:
		var a: Vector2 = c + d * gap
		var b: Vector2 = c + d * (gap + ARM)
		draw_line(a, b, COL_SHADOW, THICK + 2.0)
	for d in dirs:
		var a: Vector2 = c + d * gap
		var b: Vector2 = c + d * (gap + ARM)
		draw_line(a, b, COL_GREEN, THICK)
	draw_rect(Rect2(c - Vector2(2.0, 2.0), Vector2(4.0, 4.0)), COL_SHADOW)
	draw_rect(Rect2(c - Vector2(1.0, 1.0), Vector2(2.0, 2.0)), COL_GREEN)
