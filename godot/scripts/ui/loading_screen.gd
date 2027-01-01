extends CanvasLayer
## Page de chargement de la salle d'entraînement (style #match-loading du web) :
## affichée immédiatement quand on clique sur JOUER, elle reste visible pendant
## la construction progressive de l'arène (arena.gd) et le warmup des effets,
## puis s'efface en fondu quand la partie est réellement prête.

const ARENA_SCENE := "res://scenes/arena.tscn"
## Fond de page de chargement par carte : le terrain d'entraînement a son visuel
## dédié, chaque carte jouable utilise sa vignette (thumb_map_*, aussi affichée
## en petit dans le lobby). `map_id` peut être surchargé via la méta "map_id".
const MAP_BACKGROUNDS := {
	"training": "res://assets/images/duskdrop_training_ground_background.webp",
	"sable": "res://assets/images/thumb_map_sable_2.webp",
	"alpes": "res://assets/images/thumb_map_alpes.webp",
	"metropole": "res://assets/images/thumb_map_metropole.webp",
	"atol": "res://assets/images/thumb_map_atol.webp",
}
const BG_PATH := "res://assets/images/duskdrop_training_ground_background.webp"

const COL_ACCENT := Color("#ff8a2a")
const COL_ACCENT_LIGHT := Color("#ffb066")
const COL_MODE := Color("#f0c9a4")
const COL_STATUS := Color("#d6c6b6")
const COL_TITLE := Color("#f4f7fa")
const COL_MUTED := Color(0.85, 0.87, 0.90, 0.62)


class LoadBar extends Control:
	var value := 0.0

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		custom_minimum_size = Vector2(480.0, 10.0)
		size_flags_horizontal = Control.SIZE_SHRINK_CENTER

	func _draw() -> void:
		var w := size.x
		var h := size.y
		if w <= 1.0:
			return
		# Fond de barre
		var bg := StyleBoxFlat.new()
		bg.bg_color = Color(1.0, 1.0, 1.0, 0.12)
		bg.set_corner_radius_all(int(h * 0.5))
		draw_style_box(bg, Rect2(0.0, 0.0, w, h))
		var v := clampf(value, 0.0, 1.0)
		if v <= 0.001:
			return
		var fw := maxf(h, w * v)
		# Halo discret autour de la partie remplie
		draw_rect(Rect2(0.0, -3.0, fw, h + 6.0), Color(1.0, 0.54, 0.16, 0.12))
		# Dégradé orange (#ff8a2a -> #ffd0a1), comme .loading-bar-fill web
		draw_polygon(
			PackedVector2Array([Vector2(0.0, 0.0), Vector2(fw, 0.0), Vector2(fw, h), Vector2(0.0, h)]),
			PackedColorArray([COL_ACCENT, Color("#ffd0a1"), Color("#ffd0a1"), COL_ACCENT])
		)


class Spinner extends Control:
	var angle := 0.0

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		custom_minimum_size = Vector2(20.0, 20.0)
		size_flags_vertical = Control.SIZE_SHRINK_CENTER

	func _draw() -> void:
		var c := size * 0.5
		draw_arc(c, 7.0, 0.0, TAU, 24, Color(1.0, 1.0, 1.0, 0.16), 2.4, true)
		draw_arc(c, 7.0, angle, angle + PI * 1.25, 16, COL_ACCENT, 2.4, true)


var _ui_root: Control
var _bar: LoadBar
var _spinner: Spinner
var _status: Label
var _percent: Label
var _target := 0.0
var _shown := 0.0
var _finishing := false
var _finish_timer := 0.0
var map_id := "training"


func background_for_map(id: String) -> String:
	return str(MAP_BACKGROUNDS.get(id, BG_PATH))


func _ready() -> void:
	if has_meta("map_id"):
		map_id = str(get_meta("map_id"))
	else:
		map_id = str(GameSettings.pending_map_id)
	GameSettings.pending_map_id = "training"
	layer = 100
	process_mode = Node.PROCESS_MODE_ALWAYS
	get_tree().paused = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	UserSettings.ensure_loaded()
	GameSettings.register_inputs()
	KeybindSettings.apply_all()
	UserSettings.apply_language()
	_build_ui()
	_start.call_deferred()


func _make_font(weight: int) -> SystemFont:
	var f := SystemFont.new()
	f.font_names = PackedStringArray([
		"Segoe UI", "Segoe UI Symbol", "Segoe UI Emoji", "Noto Sans", "Arial", "sans-serif",
	])
	f.font_weight = weight
	f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	return f


func _label(text: String, fsize: int, col: Color, font: Font,
		align: int = HORIZONTAL_ALIGNMENT_CENTER) -> Label:
	var lbl := Label.new()
	lbl.text = text
	lbl.add_theme_font_override("font", font)
	lbl.add_theme_font_size_override("font_size", fsize)
	lbl.add_theme_color_override("font_color", col)
	lbl.horizontal_alignment = align
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return lbl


func _build_ui() -> void:
	_ui_root = Control.new()
	_ui_root.name = "LoadingUI"
	_ui_root.mouse_filter = Control.MOUSE_FILTER_STOP
	_ui_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_ui_root)

	# Fond : lobby assombri + voile dégradé + halo orange central (style Warzone)
	var bg := TextureRect.new()
	var bg_path := background_for_map(map_id)
	if ResourceLoader.exists(bg_path):
		bg.texture = load(bg_path) as Texture2D
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg.modulate = Color(1.0, 1.0, 1.0, 1.0)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui_root.add_child(bg)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var tint := ColorRect.new()
	tint.color = Color(0.035, 0.028, 0.022, 0.30)
	tint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui_root.add_child(tint)
	tint.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var glow := TextureRect.new()
	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 0.55, 1.0])
	grad.colors = PackedColorArray([
		Color(1.0, 0.54, 0.16, 0.16),
		Color(1.0, 0.54, 0.16, 0.05),
		Color(1.0, 0.54, 0.16, 0.0),
	])
	var gtex := GradientTexture2D.new()
	gtex.gradient = grad
	gtex.width = 256
	gtex.height = 256
	gtex.fill = GradientTexture2D.FILL_RADIAL
	gtex.fill_from = Vector2(0.5, 0.5)
	gtex.fill_to = Vector2(1.0, 1.0)
	glow.texture = gtex
	glow.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	glow.stretch_mode = TextureRect.STRETCH_SCALE
	glow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui_root.add_child(glow)
	glow.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var center := CenterContainer.new()
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui_root.add_child(center)
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var font_bold := _make_font(800)
	var font_black := _make_font(900)
	var font_semibold := _make_font(600)

	# Carte centrale (.match-loading-box)
	var card := PanelContainer.new()
	card.name = "LoadingCard"
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(14.0 / 255.0, 10.0 / 255.0, 7.0 / 255.0, 0.88)
	sb.border_color = Color(1.0, 0.54, 0.16, 0.36)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(12)
	sb.content_margin_left = 40.0
	sb.content_margin_right = 40.0
	sb.content_margin_top = 32.0
	sb.content_margin_bottom = 28.0
	sb.shadow_color = Color(0.0, 0.0, 0.0, 0.6)
	sb.shadow_size = 32
	sb.anti_aliasing = true
	card.add_theme_stylebox_override("panel", sb)
	card.custom_minimum_size = Vector2(580.0, 0.0)
	card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.add_child(card)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 6)
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	card.add_child(box)

	# Kicker espacé (letter-spacing 0.32em simulé par des espaces)
	box.add_child(_label(tr("LOAD_KICKER"), 12, COL_ACCENT_LIGHT, font_bold))

	var title := _label("DUSKDROP", 50, COL_TITLE, font_black)
	title.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.55))
	title.add_theme_constant_override("outline_size", 6)
	box.add_child(title)

	box.add_child(_label(tr("LOAD_MODE"), 12, COL_MODE, font_bold))

	var gap1 := Control.new()
	gap1.custom_minimum_size = Vector2(0.0, 18.0)
	gap1.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_child(gap1)

	# Barre de progression
	var bar_wrap := CenterContainer.new()
	bar_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_child(bar_wrap)
	_bar = LoadBar.new()
	_bar.name = "ProgressBar"
	bar_wrap.add_child(_bar)

	var gap2 := Control.new()
	gap2.custom_minimum_size = Vector2(0.0, 6.0)
	gap2.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_child(gap2)

	# Ligne d'état : spinner + texte + pourcentage
	var status_row := HBoxContainer.new()
	status_row.alignment = BoxContainer.ALIGNMENT_CENTER
	status_row.add_theme_constant_override("separation", 8)
	status_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_child(status_row)
	_spinner = Spinner.new()
	_spinner.name = "Spinner"
	status_row.add_child(_spinner)
	_status = _label(tr("LOAD_INITIAL"), 13, COL_STATUS, font_semibold, HORIZONTAL_ALIGNMENT_LEFT)
	_status.custom_minimum_size = Vector2(360.0, 0.0)
	status_row.add_child(_status)
	_percent = _label("0 %", 13, COL_ACCENT_LIGHT, font_bold, HORIZONTAL_ALIGNMENT_RIGHT)
	_percent.custom_minimum_size = Vector2(46.0, 0.0)
	status_row.add_child(_percent)

	var gap3 := Control.new()
	gap3.custom_minimum_size = Vector2(0.0, 10.0)
	gap3.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_child(gap3)

	# Rappel de la scène (sans vignette de la grande carte : le fond dédié au
	# terrain d'entraînement sert déjà d'illustration).
	var tip_lines := [tr("LOAD_TIP_1"), tr("LOAD_TIP_2"), tr("LOAD_TIP_3"), tr("LOAD_TIP_4")]
	var tip := _label("\n".join(tip_lines), 12, COL_MUTED, font_semibold, HORIZONTAL_ALIGNMENT_CENTER)
	box.add_child(tip)


func _process(dt: float) -> void:
	if _ui_root == null:
		return
	if _spinner != null and _spinner.visible:
		_spinner.angle += dt * 4.6
		_spinner.queue_redraw()
	_shown = lerpf(_shown, _target, 1.0 - exp(-7.5 * dt))
	if _target >= 1.0 and _shown > 0.992:
		_shown = 1.0
	if _bar != null:
		_bar.value = _shown
		_bar.queue_redraw()
	if _percent != null:
		_percent.text = "%d %%" % int(round(_shown * 100.0))
	if _finishing:
		_finish_timer -= dt
		if _finish_timer <= 0.0:
			_ui_root.modulate.a = maxf(0.0, _ui_root.modulate.a - dt * 4.5)
			if _ui_root.modulate.a <= 0.01:
				queue_free()


## Appelé par arena.gd pendant la construction progressive.
func set_progress(value: float, text: String) -> void:
	_target = clampf(value, _target, 1.0)
	if _status != null and text != "":
		_status.text = text


## Appelé par arena.gd quand la partie est prête : fondu de sortie puis libération.
func finish() -> void:
	if _finishing:
		return
	_target = 1.0
	_status.text = tr("LOAD_READY")
	_spinner.visible = false
	_finishing = true
	_finish_timer = 0.30


## Charge la carte pré-cuite en tâche de fond (thread ResourceLoader) en
## mettant à jour la barre de progression. Retourne null si absente/échec.
func _load_baked_map() -> PackedScene:
	var path := ArenaBuilder.BAKED_PATH
	if not ResourceLoader.exists(path):
		return null
	if ResourceLoader.load_threaded_request(path) != OK:
		return null
	while true:
		var prog: Array = []
		var st := ResourceLoader.load_threaded_get_status(path, prog)
		if st == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			var p := 0.0
			if prog.size() > 0:
				p = clampf(float(prog[0]), 0.0, 1.0)
			set_progress(0.06 + 0.40 * p, tr("LOAD_BAKED_MAP"))
			await get_tree().process_frame
			if not is_inside_tree():
				return null
			continue
		if st == ResourceLoader.THREAD_LOAD_LOADED:
			return ResourceLoader.load_threaded_get(path) as PackedScene
		push_warning("LoadingScreen : échec du chargement threadé de %s" % path)
		return null
	return null


func _start() -> void:
	# Laisse la page s'afficher au moins deux images avant de charger l'arène
	await get_tree().process_frame
	await get_tree().process_frame
	set_progress(0.04, tr("LOAD_RESOURCES"))
	var baked_packed: PackedScene = null
	if map_id == "sable":
		# Sable II : chunks de 200 m chargés en 3 × 3 par Sable2Builder (bake
		# res://maps/baked/sable/chunk_x_z.scn, repli génération à la volée).
		var cfg: Dictionary = GameData.map_config("sable")
		var has_manifest := not cfg.is_empty() and FileAccess.file_exists(Sable2Generator.manifest_path(cfg))
		set_progress(0.28, tr("LOAD_BAKED_MAP"))
		await get_tree().process_frame
		set_progress(0.44, tr("LOAD_SABLE2") if has_manifest else tr("LOAD_SABLE2"))
	else:
		baked_packed = await _load_baked_map()
	if not is_inside_tree():
		return
	set_progress(0.48, tr("LOAD_ARENA"))
	var packed := load(ARENA_SCENE) as PackedScene
	await get_tree().process_frame
	if packed == null:
		_status.text = tr("LOAD_ERROR_ARENA")
		_spinner.visible = false
		return
	var arena := packed.instantiate()
	arena.set_meta("loader", self)
	arena.set_meta("map_id", map_id)
	if baked_packed != null:
		arena.set_meta("baked_scene", baked_packed)
	set_progress(0.50, tr("LOAD_ARENA_PREP"))
	await get_tree().process_frame
	get_tree().root.add_child(arena)
	get_tree().current_scene = arena
