extends CanvasLayer
## Fondu subtil entre tous les écrans (autoload `ScreenFade`, déclaré dans project.godot).
## - `change_scene(path)` : fondu sortant (voile sombre alpha 0→1, ~0.22 s), changement
##   de scène, puis fondu entrant (alpha 1→0, ~0.30 s). Bloque les clics pendant le fondu.
## - `fade_in()` : fondu entrant seul (démarrage du jeu, retour manuel).
## - `fade_out()` : fondu sortant seul (await possible).
## - `fade_in_control(ctrl, duration)` : fondu d'apparition doux d'un panneau/onglet
##   (lobby, Paramètres, pause).
## - `show_loading()` / `hide_loading()` : écran de chargement noir & orange animé
##   (LOADING… / CHARGEMENT…) affiché pendant le passage splash → lobby.
## Utilisé par splash_screen.gd, main_menu.gd (lobby → chargement), arena.gd (retour
## menu) ; la page de chargement garde en plus son propre fondu de sortie vers l'arène.

const FADE_OUT_TIME := 0.22
const FADE_IN_TIME := 0.30
const BOOT_FADE_TIME := 0.35
const CONTROL_FADE_TIME := 0.16
const FADE_COLOR := Color(0.02, 0.025, 0.035, 1.0)

var _rect: ColorRect
var _tween: Tween
var _busy := false
# --- Écran de chargement ----------------------------------------------------
var _loading_root: Control
var _loading_title: Label
var _loading_dots: Label
var _loading_sub: Label
var _loading_bar_track: Control
var _loading_bar_fill: ColorRect
var _loading_phase := 0.0


func _ready() -> void:
	layer = 128
	process_mode = Node.PROCESS_MODE_ALWAYS
	_rect = ColorRect.new()
	_rect.name = "FadeRect"
	_rect.color = FADE_COLOR
	_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_rect.modulate.a = 1.0
	add_child(_rect)
	_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_fade_to(0.0, BOOT_FADE_TIME)
	set_process(false)


## Change de scène avec fondu sortant puis fondu entrant.
func change_scene(path: String, duration_out: float = FADE_OUT_TIME,
		duration_in: float = FADE_IN_TIME) -> void:
	if _busy:
		return
	_busy = true
	_rect.mouse_filter = Control.MOUSE_FILTER_STOP
	await fade_out(duration_out)
	get_tree().change_scene_to_file(path)
	await get_tree().process_frame
	await get_tree().process_frame
	_busy = false
	_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fade_in(duration_in)


## Fondu sortant (écran → voile sombre).
func fade_out(duration: float = FADE_OUT_TIME) -> void:
	_rect.visible = true
	_fade_to(1.0, duration)
	if _tween != null and _tween.is_valid():
		await _tween.finished


## Fondu entrant (voile sombre → écran).
func fade_in(duration: float = FADE_IN_TIME) -> void:
	_fade_to(0.0, duration)


## Fondu d'apparition subtil d'un contrôle (panneau, onglet, page).
func fade_in_control(ctrl: Control, duration: float = CONTROL_FADE_TIME) -> void:
	if ctrl == null or not is_instance_valid(ctrl):
		return
	ctrl.modulate.a = 0.0
	var tw := ctrl.create_tween()
	tw.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	tw.tween_property(ctrl, "modulate:a", 1.0, maxf(duration, 0.01))


## Écran de chargement noir & orange avec animation (points + barre + pulsation).
func show_loading() -> void:
	_ensure_loading_ui()
	_loading_phase = 0.0
	var title_s := str(TranslationServer.translate("LOADING_TEXT"))
	if title_s == "" or title_s == "LOADING_TEXT":
		title_s = "LOADING"
	var sub_s := str(TranslationServer.translate("LOADING_SUB"))
	if sub_s == "" or sub_s == "LOADING_SUB":
		sub_s = "PLEASE WAIT"
	_loading_title.text = title_s
	_loading_sub.text = sub_s
	_loading_dots.text = "."
	_loading_root.modulate.a = 1.0
	_loading_root.visible = true
	move_child(_loading_root, get_child_count() - 1)
	set_process(true)


## Referme l'écran de chargement en fondu doux (appelé quand le lobby est prêt).
func hide_loading() -> void:
	if _loading_root == null or not _loading_root.visible:
		return
	set_process(false)
	var tw := create_tween()
	tw.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	tw.tween_property(_loading_root, "modulate:a", 0.0, 0.24)
	tw.tween_callback(func() -> void:
		if _loading_root != null:
			_loading_root.visible = false
			_loading_root.modulate.a = 1.0)


func _loading_font(weight: int) -> SystemFont:
	var f := SystemFont.new()
	f.font_names = PackedStringArray(["Segoe UI", "Arial", "sans-serif"])
	f.font_weight = weight
	f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	return f


func _loading_label(text: String, size: int, color: Color, font: Font,
		align: int = HORIZONTAL_ALIGNMENT_CENTER) -> Label:
	var lbl := Label.new()
	lbl.text = text
	lbl.add_theme_font_override("font", font)
	lbl.add_theme_font_size_override("font_size", size)
	lbl.add_theme_color_override("font_color", color)
	lbl.horizontal_alignment = align
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return lbl


func _ensure_loading_ui() -> void:
	if _loading_root != null and is_instance_valid(_loading_root):
		return
	var orange := Color("#ff8a2a")
	var orange_light := Color("#ffb066")
	var root := Control.new()
	root.name = "LoadingScreen"
	root.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(root)
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_loading_root = root

	# Fond noir profond
	var bg := ColorRect.new()
	bg.color = Color(0.028, 0.021, 0.016, 1.0)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(bg)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	# Bandes orange haut / bas
	for top_side in [true, false]:
		var band := ColorRect.new()
		band.color = orange
		band.mouse_filter = Control.MOUSE_FILTER_IGNORE
		root.add_child(band)
		if top_side:
			band.anchor_right = 1.0
			band.offset_bottom = 7.0
		else:
			band.anchor_top = 1.0
			band.anchor_right = 1.0
			band.anchor_bottom = 1.0
			band.offset_top = -7.0

	# Halo orange doux au centre (dégradé radial simulé par un grand disque translucide)
	var glow := ColorRect.new()
	glow.color = Color(1.0, 0.54, 0.16, 0.055)
	glow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(glow)
	glow.anchor_left = 0.0
	glow.anchor_top = 0.0
	glow.anchor_right = 1.0
	glow.anchor_bottom = 0.24

	# Bandeau central
	var center := CenterContainer.new()
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(center)
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 12)
	vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.add_child(vb)
	var font_black := _loading_font(900)
	var font_bold := _loading_font(750)
	var font_semi := _loading_font(600)

	var brand := _loading_label("DUSKDROP", 26, orange_light, font_black)
	brand.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.5))
	brand.add_theme_constant_override("outline_size", 4)
	vb.add_child(brand)
	var tagline := _loading_label("LAST OPS PROTOCOL", 10, Color(0.95, 0.78, 0.6, 0.85), font_bold)
	vb.add_child(tagline)

	var gap1 := Control.new()
	gap1.custom_minimum_size = Vector2(0.0, 10.0)
	vb.add_child(gap1)

	# Ligne LOADING… / CHARGEMENT… + points animés
	var line := HBoxContainer.new()
	line.alignment = BoxContainer.ALIGNMENT_CENTER
	line.add_theme_constant_override("separation", 2)
	line.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vb.add_child(line)
	_loading_title = _loading_label("LOADING", 44, Color("#f6f1e8"), font_black)
	_loading_title.add_theme_color_override("font_outline_color", Color(1.0, 0.54, 0.16, 0.25))
	_loading_title.add_theme_constant_override("outline_size", 6)
	line.add_child(_loading_title)
	_loading_dots = _loading_label(".", 44, orange, font_black)
	_loading_dots.custom_minimum_size = Vector2(70.0, 0.0)
	_loading_dots.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	line.add_child(_loading_dots)

	_loading_sub = _loading_label("PLEASE WAIT", 13, Color(0.82, 0.75, 0.68, 0.9), font_semi)
	vb.add_child(_loading_sub)

	var gap2 := Control.new()
	gap2.custom_minimum_size = Vector2(0.0, 6.0)
	vb.add_child(gap2)

	# Barre de progression indéterminée (orange sur piste sombre)
	var bar_center := CenterContainer.new()
	bar_center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vb.add_child(bar_center)
	_loading_bar_track = Control.new()
	_loading_bar_track.name = "LoadingBar"
	_loading_bar_track.custom_minimum_size = Vector2(340.0, 8.0)
	_loading_bar_track.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bar_center.add_child(_loading_bar_track)
	var track_bg := ColorRect.new()
	track_bg.color = Color(1.0, 1.0, 1.0, 0.10)
	track_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_loading_bar_track.add_child(track_bg)
	track_bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_loading_bar_fill = ColorRect.new()
	_loading_bar_fill.color = orange
	_loading_bar_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_loading_bar_fill.size = Vector2(120.0, 8.0)
	_loading_bar_track.add_child(_loading_bar_fill)
	root.visible = false


func _process(dt: float) -> void:
	if _loading_root == null or not _loading_root.visible:
		return
	_loading_phase += dt
	if _loading_dots != null:
		var n := 1 + int(_loading_phase * 2.4) % 3
		_loading_dots.text = ".".repeat(n)
	if _loading_title != null:
		_loading_title.modulate.a = 0.86 + 0.14 * sin(_loading_phase * 2.6)
	if _loading_bar_track != null and _loading_bar_fill != null:
		var span := maxf(_loading_bar_track.size.x - _loading_bar_fill.size.x, 1.0)
		# Va-et-vient doux 0→1→0
		var k := 1.0 - absf(fposmod(_loading_phase * 0.62, 2.0) - 1.0)
		_loading_bar_fill.position.x = k * span


func _fade_to(target: float, duration: float) -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	_tween.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	if target > 0.001:
		_rect.visible = true
	_tween.tween_property(_rect, "modulate:a", target, maxf(duration, 0.01))
	if target <= 0.001:
		_tween.tween_callback(func() -> void:
			if _rect != null:
				_rect.visible = false
		)
