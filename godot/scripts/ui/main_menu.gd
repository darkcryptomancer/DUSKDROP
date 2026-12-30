extends Control
## Menu principal — équivalent Godot du lobby web (fond, carte Sable II, musique).
## « JOUER » lance le terrain d'entraînement Sable (base FPS avant la grande carte Battle Royale & Duo).

const BG_PATH := "res://assets/images/lobby_background.webp"
const THUMB_PATH := "res://assets/images/thumb_map_sable_2.webp"
const MUSIC_PATH := "res://assets/music/menu_theme.ogg"

const COL_TEXT := Color("#f4f1e8")
const COL_ACCENT := Color("#e6b87f")
const COL_MUTED := Color(0.85, 0.87, 0.90, 0.85)

var _play_button: Button
var _music: AudioStreamPlayer


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().paused = false
	GameSettings.register_inputs()
	_build_background()
	_build_ui()
	_build_music()
	if _play_button != null:
		_play_button.grab_focus.call_deferred()


func _build_background() -> void:
	var bg := TextureRect.new()
	bg.name = "Background"
	if ResourceLoader.exists(BG_PATH):
		bg.texture = load(BG_PATH) as Texture2D
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	# Voile sombre général + bande gauche pour la lisibilité du texte
	var tint := ColorRect.new()
	tint.color = Color(0.02, 0.03, 0.05, 0.38)
	tint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(tint)
	tint.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var left_band := ColorRect.new()
	left_band.color = Color(0.02, 0.03, 0.05, 0.62)
	left_band.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(left_band)
	left_band.set_anchors_preset(Control.PRESET_LEFT_WIDE, false)
	left_band.offset_left = 0.0
	left_band.offset_top = 0.0
	left_band.offset_right = 720.0
	left_band.offset_bottom = 0.0


func _build_ui() -> void:
	var box := VBoxContainer.new()
	box.name = "MenuBox"
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 12)
	add_child(box)
	box.set_anchors_preset(Control.PRESET_LEFT_WIDE, false)
	box.offset_left = 76.0
	box.offset_top = 0.0
	box.offset_right = 660.0
	box.offset_bottom = 0.0

	box.add_child(_make_label("TACTICAL FPS  ·  PORTAGE GODOT 4.5", 16, COL_ACCENT))
	box.add_child(_make_label("STRIKE ARENA", 78, COL_TEXT, 10))
	box.add_child(_make_label("SABLE II", 42, COL_ACCENT, 8))

	var desc := _make_label(
		"Terrain d'entraînement compact de 96 × 96 m : ruelles du souk, boutiques traversantes,\n" +
		"Site A — Souk et Site B — Atelier.\n" +
		"Base FPS du portage (M4A1, portes automatiques, props 3D) avant la grande carte\n" +
		"Battle Royale & Duo.",
		16, COL_MUTED, 3)
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	desc.custom_minimum_size = Vector2(540.0, 0.0)
	box.add_child(desc)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0.0, 16.0)
	box.add_child(spacer)

	_play_button = _make_button("JOUER  —  TERRAIN D'ENTRAÎNEMENT", _on_play, true)
	box.add_child(_play_button)

	var quit_button := _make_button("QUITTER", _on_quit, false)
	box.add_child(quit_button)

	var hint := _make_label("Entrée / A : lancer la partie   ·   Échap / Start en jeu : pause   ·   Manette prise en charge", 13, COL_MUTED)
	box.add_child(hint)

	# Carte jouable en bas à droite (vignette du jeu web)
	var card := VBoxContainer.new()
	card.add_theme_constant_override("separation", 6)
	add_child(card)
	card.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT, false)
	card.offset_left = -320.0
	card.offset_top = -236.0
	card.offset_right = -40.0
	card.offset_bottom = -28.0

	var thumb := TextureRect.new()
	if ResourceLoader.exists(THUMB_PATH):
		thumb.texture = load(THUMB_PATH) as Texture2D
	thumb.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	thumb.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	thumb.custom_minimum_size = Vector2(280.0, 158.0)
	card.add_child(thumb)

	var cap := Label.new()
	cap.text = "TERRAIN D'ENTRAÎNEMENT — SABLE II"
	cap.add_theme_font_size_override("font_size", 14)
	cap.add_theme_color_override("font_color", COL_ACCENT)
	cap.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	cap.add_theme_constant_override("outline_size", 3)
	cap.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	card.add_child(cap)


func _make_label(text: String, font_size: int, color: Color, outline: int = 5) -> Label:
	var lbl := Label.new()
	lbl.text = text
	lbl.add_theme_font_size_override("font_size", font_size)
	lbl.add_theme_color_override("font_color", color)
	lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	lbl.add_theme_constant_override("outline_size", outline)
	lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return lbl


func _make_button(text: String, callback: Callable, primary: bool) -> Button:
	var btn := Button.new()
	btn.text = text
	btn.custom_minimum_size = Vector2(480.0, 62.0)
	btn.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	btn.add_theme_font_size_override("font_size", 23 if primary else 18)
	btn.add_theme_color_override("font_color", COL_TEXT)
	btn.add_theme_color_override("font_hover_color", Color("#14161a"))
	btn.add_theme_color_override("font_pressed_color", Color("#14161a"))
	btn.add_theme_color_override("font_focus_color", Color("#14161a"))

	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.08, 0.10, 0.13, 0.90)
	normal.border_color = COL_ACCENT
	normal.set_border_width_all(2)
	normal.set_corner_radius_all(4)
	normal.content_margin_left = 22.0
	normal.content_margin_right = 22.0

	var hover := normal.duplicate() as StyleBoxFlat
	hover.bg_color = COL_ACCENT
	var pressed := normal.duplicate() as StyleBoxFlat
	pressed.bg_color = Color("#c99a5c")

	btn.add_theme_stylebox_override("normal", normal)
	btn.add_theme_stylebox_override("hover", hover)
	btn.add_theme_stylebox_override("pressed", pressed)
	btn.add_theme_stylebox_override("focus", hover)
	btn.pressed.connect(callback)
	return btn


func _build_music() -> void:
	_music = AudioStreamPlayer.new()
	_music.name = "MenuMusic"
	if ResourceLoader.exists(MUSIC_PATH):
		var stream := load(MUSIC_PATH) as AudioStream
		if stream is AudioStreamOggVorbis:
			(stream as AudioStreamOggVorbis).loop = true
		elif stream is AudioStreamMP3:
			(stream as AudioStreamMP3).loop = true
		_music.stream = stream
	_music.volume_db = -8.0
	add_child(_music)
	if _music.stream != null:
		_music.play()


func _on_play() -> void:
	# Page de chargement dédiée : elle construit l'arène progressivement puis
	# s'efface quand la partie est prête (plus de menu figé avec la musique).
	if _play_button != null:
		_play_button.disabled = true
	get_tree().change_scene_to_file("res://scenes/loading.tscn")


func _on_quit() -> void:
	get_tree().quit()
