extends Control
## Lobby / menu principal Godot — équivalent de #main-menu (refonte Warzone) du web :
## barre supérieure (marque, onglets LOBBY/ARMES/OPÉRATEURS/PERSONNALISER/PASSE/
## ÉVÉNEMENT/BOUTIQUE + PROFIL/RÉGLAGES, portefeuille, joueur/niveau/XP),
## onglet LOBBY (bandeau de rotation de carte, DAILY, quête du champion, carte,
## loadout actif, opérations, carte ENTRAÎNEMENT avec vignette cliquable → page
## de chargement de l'arène, vignettes des 4 cartes à venir, cartes d'équipe),
## sous-menus (PROFIL fonctionnel via ProfileStore, RÉGLAGES = SettingsPanel,
## autres = panneaux « bientôt »). Les cartes ne sont pas encore jouables ;
## seul le terrain d'entraînement se lance.

const BG_PATH := "res://assets/images/lobby_background.webp"
const COVER_PATH := "res://assets/images/cover.webp"
const TRAINING_THUMB_PATH := "res://assets/images/duskdrop_training_ground_background.webp"
const LOADING_SCENE := "res://scenes/loading.tscn"
const ROTATION_PERIOD := 300.0
const MAP_ORDER := ["sable", "alpes", "metropole", "atoll"]
const MAP_INFO := {
	"sable": {
		"name": "MAP_SABLE", "desc": "MAP_SABLE_DESC",
		"thumb": "res://assets/images/thumb_map_sable_2.webp",
	},
	"alpes": {
		"name": "MAP_ALPS", "desc": "MAP_ALPS_DESC",
		"thumb": "res://assets/images/thumb_map_alpes.webp",
	},
	"metropole": {
		"name": "MAP_METROPOLIS", "desc": "MAP_METROPOLIS_DESC",
		"thumb": "res://assets/images/thumb_map_metropole.webp",
	},
	"atoll": {
		"name": "MAP_ATOLL", "desc": "MAP_ATOLL_DESC",
		"thumb": "res://assets/images/thumb_map_atol.webp",
	},
}
const NAV_TABS := [
	{"id": "play", "label": "NAV_LOBBY"},
	{"id": "loadout", "label": "NAV_WEAPONS"},
	{"id": "operators", "label": "NAV_OPERATORS"},
	{"id": "customize", "label": "NAV_CUSTOMIZE"},
	{"id": "pass", "label": "NAV_PASS"},
	{"id": "challenges", "label": "NAV_EVENT"},
	{"id": "shop", "label": "NAV_STORE"},
	{"id": "profile", "label": "NAV_PROFILE"},
	{"id": "settings", "label": "NAV_SETTINGS"},
]
const SUB_INFO := {
	"loadout": {"title": "LOBBY_SUB_WEAPONS_TITLE", "desc": "LOBBY_SUB_WEAPONS_DESC"},
	"operators": {"title": "LOBBY_SUB_OPERATORS_TITLE", "desc": "LOBBY_SUB_OPERATORS_DESC"},
	"customize": {"title": "LOBBY_SUB_CUSTOMIZE_TITLE", "desc": "LOBBY_SUB_CUSTOMIZE_DESC"},
	"pass": {"title": "LOBBY_SUB_PASS_TITLE", "desc": "LOBBY_SUB_PASS_DESC"},
	"challenges": {"title": "LOBBY_SUB_EVENT_TITLE", "desc": "LOBBY_SUB_EVENT_DESC"},
	"shop": {"title": "LOBBY_SUB_STORE_TITLE", "desc": "LOBBY_SUB_STORE_DESC"},
	"profile": {"title": "LOBBY_SUB_PROFILE_TITLE", "desc": "LOBBY_SUB_PROFILE_DESC"},
}

const COL_TEXT := Color("#eef3f8")
const COL_MUTED := Color("#98a6b5")
const COL_ACCENT := Color("#ff8a2a")
const COL_ACCENT_LIGHT := Color("#ffbd80")
const COL_ACCENT_SOFT := Color("#ffd0a1")
const COL_GLASS := Color(14.0 / 255.0, 10.0 / 255.0, 7.0 / 255.0, 0.84)
const COL_BORDER := Color(1.0, 1.0, 1.0, 0.14)
const COL_NAV_IDLE := Color("#9fb0c1")

var _font_regular: Font
var _font_semi: Font
var _font_bold: Font
var _font_black: Font

var _nav_buttons: Dictionary = {}
var _maps_selected := "sable"
var _selected_team := "br"
var _active_tab := "play"
var _starting := false
var _rotation_left := ROTATION_PERIOD
var _i18n: Array = []

var _top_row: HBoxContainer
var _credits_label: Label
var _player_name_label: Label
var _level_label: Label
var _avatar_label: Label
var _xp_bar: ProgressBar
var _play_root: VBoxContainer
var _sub_root: MarginContainer
var _settings_host: CenterContainer
var _settings_panel: SettingsPanel
var _sub_kicker: Label
var _sub_title: Label
var _sub_content: VBoxContainer
var _sub_scroll: ScrollContainer
var _sub_back: Button
var _training_button: Button
var _map_thumb_buttons: Dictionary = {}
var _team_buttons: Dictionary = {}
var _rotation_count_label: Label
var _rotation_map_label: Label
var _map_card_name: Label
var _map_card_desc: Label
var _map_dots: Array = []
var _daily_list: VBoxContainer
var _quest_fill: ColorRect
var _quest_bar_bg: Control
var _gp_badge_label: Label
var _sub_status_label: Label
var _music: AudioStreamPlayer
var _profile_button: Button
var _profile_menu_layer: Control
var _profile_menu_panel: PanelContainer
var _profile_menu_list: VBoxContainer
var _profile_menu_dynamic: VBoxContainer
var _profile_menu_name: Label
var _profile_menu_status: Label
var _profile_menu_buttons: Array = []
var _profile_menu_open := false
var _quit_game_button: Button
## Mode d'entrée : à la souris, aucun focus ne reste « collé » sur un bouton ;
## au clavier/manette, le focus est visible et la navigation ui_* reprend la main.
var _mouse_mode := false
var _pending_mouse_release := false
## Gâchette LT (-1) / RT (+1) actuellement enfoncée pour changer d'onglet (anti-répétition).
var _tab_trigger_dir := 0


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().paused = false
	UserSettings.ensure_loaded()
	GameSettings.register_inputs()
	KeybindSettings.apply_all()
	UserSettings.apply_language()
	ProfileStore.ensure_loaded()
	_make_fonts()
	_build_background()
	_build_music()
	_build_main_vbox()
	_build_topbar()
	_build_body()
	_build_profile_menu()
	_show_tab("play", false)
	_refresh_player_info()
	_update_rotation_texts()
	if not Input.joy_connection_changed.is_connected(_on_joy_connection_changed):
		Input.joy_connection_changed.connect(_on_joy_connection_changed)
	if _training_button != null:
		_training_button.grab_focus.call_deferred()
	set_process(true)


func _exit_tree() -> void:
	if _music != null:
		_music.stop()
		_music.stream = null


func _input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if not mb.pressed:
			# Libération du focus APRÈS le clic (au relâchement) pour ne jamais
			# annuler l'activation du bouton cliqué.
			if _mouse_mode:
				_pending_mouse_release = true
				_release_focus_for_mouse.call_deferred()
			return
		var was_mouse := _mouse_mode
		_mouse_mode = true
		if not was_mouse:
			_style_nav_buttons()
	elif event is InputEventMouseMotion:
		if not _mouse_mode:
			_mouse_mode = true
			_style_nav_buttons()
	elif event is InputEventKey and (event as InputEventKey).pressed and not (event as InputEventKey).echo:
		_enter_pad_mode()
	elif event is InputEventJoypadButton and (event as InputEventJoypadButton).pressed:
		_enter_pad_mode()
	elif event is InputEventJoypadMotion:
		var jm := event as InputEventJoypadMotion
		# LT / RT : changement d'onglet du menu (gâchettes analogiques gauche / droite).
		# Seuil bas (0.2) car selon la manette/pilote la gâchette gauche ne monte pas
		# forcément à 1.0 (plage -1..1 ou 0..1) ; hystérésis pour éviter les répétitions.
		if jm.axis == JOY_AXIS_TRIGGER_LEFT or jm.axis == JOY_AXIS_TRIGGER_RIGHT:
			var dir := 1 if jm.axis == JOY_AXIS_TRIGGER_RIGHT else -1
			if jm.axis_value >= 0.2:
				if _tab_trigger_dir == 0:
					_tab_trigger_dir = dir
					# Panneau Paramètres ouvert : LT/RT changent les onglets INTERNES du
					# panneau (gérés par SettingsPanel._input), pas les onglets du lobby.
					if _settings_host != null and _settings_host.visible:
						return
					var capturing_bind: bool = _settings_panel != null and _settings_panel._capturing
					if not capturing_bind:
						_enter_pad_mode()
						_cycle_tab(dir)
						get_viewport().set_input_as_handled()
			elif _tab_trigger_dir == dir or jm.axis_value < 0.1:
				_tab_trigger_dir = 0
			return
		if absf(jm.axis_value) >= 0.5:
			_enter_pad_mode()


func _enter_pad_mode() -> void:
	if _mouse_mode:
		_mouse_mode = false
		_pending_mouse_release = false
		_style_nav_buttons()
	if get_viewport().gui_get_focus_owner() == null:
		var target := _default_focus_for_tab()
		if target != null and target.is_visible_in_tree():
			target.grab_focus()


## Retour arrière : bouton B de la manette Xbox (action ui_cancel, aussi liée à
## Échap clavier) — ferme les Paramètres ou revient d'un sous-menu au lobby.
func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo():
		return
	if not event.is_action_pressed("ui_cancel"):
		return
	if _profile_menu_open:
		_close_profile_menu()
		get_viewport().set_input_as_handled()
		return
	if _settings_host != null and _settings_host.visible:
		if _settings_panel != null:
			_settings_panel._on_back_pressed()
			get_viewport().set_input_as_handled()
	elif _active_tab != "play":
		_on_sub_back()
		get_viewport().set_input_as_handled()


func _default_focus_for_tab() -> Control:
	if _nav_buttons.has(_active_tab):
		var nav_btn := _nav_buttons[_active_tab] as Button
		if nav_btn != null and nav_btn.is_visible_in_tree():
			return nav_btn
	if _active_tab == "settings" and _settings_host.visible:
		var s := _settings_panel._first_slider as Control
		if s != null and s.is_visible_in_tree():
			return s
		return _settings_panel._back_button as Control
	if _active_tab != "play":
		return _sub_back as Control
	return _training_button as Control


func _release_focus_for_mouse() -> void:
	if not _pending_mouse_release:
		return
	_pending_mouse_release = false
	# Ne pas interférer avec les contrôles du panneau Paramètres (popup dropdown…).
	if _settings_host != null and _settings_host.visible:
		return
	if not _mouse_mode:
		return
	if get_viewport().gui_get_focus_owner() != null:
		get_viewport().gui_release_focus()


func _build_music() -> void:
	_music = AudioStreamPlayer.new()
	_music.name = "MenuMusic"
	_music.stream = GameData.load_audio("menu_theme")
	GameData.apply_bus(_music, "Music")
	_music.volume_db = -8.0
	add_child(_music)
	if _music.stream != null:
		_music.play()


func _process(dt: float) -> void:
	_rotation_left -= dt
	if _rotation_left <= 0.0:
		_rotation_left += ROTATION_PERIOD
		var idx := MAP_ORDER.find(_maps_selected)
		if idx < 0:
			idx = 0
		_select_map(str(MAP_ORDER[(idx + 1) % MAP_ORDER.size()]))
	_update_rotation_texts()


# ===========================================================================
# Polices / boîtes à outils
# ===========================================================================
func _make_fonts() -> void:
	_font_regular = _make_font(400)
	_font_semi = _make_font(600)
	_font_bold = _make_font(800)
	_font_black = _make_font(900)


func _make_font(weight: int) -> SystemFont:
	var f := SystemFont.new()
	f.font_names = PackedStringArray([
		"Segoe UI", "Segoe UI Symbol", "Segoe UI Emoji", "Noto Sans", "Arial", "sans-serif",
	])
	f.font_weight = weight
	f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	return f


func _sb(bg: Color, border: Color, bw: int, radius: int, mh: float = 0.0, mv: float = 0.0) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(bw)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = mh
	sb.content_margin_right = mh
	sb.content_margin_top = mv
	sb.content_margin_bottom = mv
	sb.anti_aliasing = true
	return sb


func _panel(bg: Color, border: Color, bw: int, radius: int, mh: float, mv: float) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _sb(bg, border, bw, radius, mh, mv))
	return p


func _glass(mh: float = 12.0, mv: float = 10.0) -> PanelContainer:
	var p := _panel(COL_GLASS, COL_BORDER, 1, 10, mh, mv)
	return p


## Cadre de focus manette/clavier bien visible : bord clair 3 px + halo orange
## et léger débord autour du contrôle (cartes à vignette, boutons).
func _focus_glow_sb(bg: Color, radius: int, mh: float = 0.0, mv: float = 0.0,
		border: Color = Color("#ffe2c4"), border_w: int = 3) -> StyleBoxFlat:
	var sb := _sb(bg, border, border_w, radius, mh, mv)
	sb.expand_margin_left = 2.0
	sb.expand_margin_right = 2.0
	sb.expand_margin_top = 2.0
	sb.expand_margin_bottom = 2.0
	sb.shadow_color = Color(1.0, 0.54, 0.16, 0.55)
	sb.shadow_size = 10
	return sb


func _label(text: String, size: int, color: Color, font: Font, align: int = HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var lbl := Label.new()
	lbl.text = text
	lbl.add_theme_font_override("font", font)
	lbl.add_theme_font_size_override("font_size", size)
	lbl.add_theme_color_override("font_color", color)
	lbl.horizontal_alignment = align
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return lbl


func _tr_label(key: String, size: int, color: Color, font: Font,
		align: int = HORIZONTAL_ALIGNMENT_LEFT, register: bool = true) -> Label:
	var lbl := _label(tr(key), size, color, font, align)
	if register:
		_i18n.append([lbl, key])
	return lbl


func _button(text: String, callback: Callable, min_size: Vector2 = Vector2(0.0, 38.0),
		font_size: int = 13, primary: bool = false) -> Button:
	var btn := Button.new()
	btn.text = text
	btn.custom_minimum_size = min_size
	btn.focus_mode = Control.FOCUS_ALL
	btn.add_theme_font_override("font", _font_bold)
	btn.add_theme_font_size_override("font_size", font_size)
	btn.add_theme_color_override("font_color", Color.WHITE if primary else COL_TEXT)
	btn.add_theme_color_override("font_hover_color", Color.WHITE if primary else Color("#14161a"))
	btn.add_theme_color_override("font_pressed_color", Color.WHITE if primary else Color("#14161a"))
	btn.add_theme_color_override("font_focus_color", Color.WHITE if primary else Color("#14161a"))
	var normal := _sb(Color("#ff8a2a") if primary else Color(0.08, 0.10, 0.13, 0.9),
		Color("#ffb066") if primary else COL_ACCENT, 1 if primary else 2, 5, 12.0, 6.0)
	var hover := _sb(Color("#ffa24a") if primary else COL_ACCENT, Color("#ffd9b3") if primary else COL_ACCENT, 1, 5, 12.0, 6.0)
	var pressed := _sb(Color("#c96a20") if primary else Color("#c99a5c"), COL_ACCENT, 1, 5, 12.0, 6.0)
	var focus := _focus_glow_sb(Color("#ff9a3c") if not primary else Color("#ffa24a"), 5, 12.0, 6.0)
	btn.add_theme_stylebox_override("normal", normal)
	btn.add_theme_stylebox_override("hover", hover)
	btn.add_theme_stylebox_override("pressed", pressed)
	btn.add_theme_stylebox_override("focus", focus)
	btn.pressed.connect(callback)
	return btn


func _kicker(key: String, register: bool = true) -> Label:
	return _tr_label(key, 7, COL_ACCENT_LIGHT, _font_bold, HORIZONTAL_ALIGNMENT_LEFT, register)


func _bar(parent_size: Vector2, fill_color: Color, bg_color: Color) -> Control:
	var bg := ColorRect.new()
	bg.color = bg_color
	bg.custom_minimum_size = parent_size
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return bg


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

	# Voile horizontal (bords sombres, centre plus clair) façon .wz-lobby-bg.
	var hgrad := Gradient.new()
	hgrad.offsets = PackedFloat32Array([0.0, 0.28, 0.52, 0.78, 1.0])
	hgrad.colors = PackedColorArray([
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.92),
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.55),
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.12),
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.55),
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.92),
	])
	var htex := GradientTexture2D.new()
	htex.gradient = hgrad
	htex.width = 256
	htex.height = 4
	htex.fill = GradientTexture2D.FILL_LINEAR
	htex.fill_from = Vector2(0.0, 0.0)
	htex.fill_to = Vector2(1.0, 0.0)
	var hrect := TextureRect.new()
	hrect.texture = htex
	hrect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	hrect.stretch_mode = TextureRect.STRETCH_SCALE
	hrect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hrect)
	hrect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	# Voile vertical (bas très sombre, haut modéré).
	var vgrad := Gradient.new()
	vgrad.offsets = PackedFloat32Array([0.0, 0.36, 0.68, 1.0])
	vgrad.colors = PackedColorArray([
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.45),
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.10),
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.22),
		Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.95),
	])
	var vtex := GradientTexture2D.new()
	vtex.gradient = vgrad
	vtex.width = 4
	vtex.height = 256
	vtex.fill = GradientTexture2D.FILL_LINEAR
	vtex.fill_from = Vector2(0.0, 0.0)
	vtex.fill_to = Vector2(0.0, 1.0)
	var vrect := TextureRect.new()
	vrect.texture = vtex
	vrect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	vrect.stretch_mode = TextureRect.STRETCH_SCALE
	vrect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(vrect)
	vrect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func _build_main_vbox() -> void:
	var root := VBoxContainer.new()
	root.name = "Shell"
	root.add_theme_constant_override("separation", 0)
	add_child(root)
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


# ===========================================================================
# Barre supérieure
# ===========================================================================
func _build_topbar() -> void:
	var top := PanelContainer.new()
	top.name = "Topbar"
	top.custom_minimum_size = Vector2(0.0, 64.0)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(12.0 / 255.0, 9.0 / 255.0, 6.0 / 255.0, 0.92)
	sb.border_color = Color(1.0, 1.0, 1.0, 0.12)
	sb.border_width_bottom = 1
	top.add_theme_stylebox_override("panel", sb)
	get_node("Shell").add_child(top)

	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 16)
	margin.add_theme_constant_override("margin_right", 14)
	margin.add_theme_constant_override("margin_top", 6)
	margin.add_theme_constant_override("margin_bottom", 4)
	top.add_child(margin)

	_top_row = HBoxContainer.new()
	_top_row.add_theme_constant_override("separation", 10)
	margin.add_child(_top_row)

	# Marque
	var brand := VBoxContainer.new()
	brand.add_theme_constant_override("separation", 0)
	brand.custom_minimum_size = Vector2(176.0, 0.0)
	brand.alignment = BoxContainer.ALIGNMENT_CENTER
	_top_row.add_child(brand)
	brand.add_child(_tr_label("LOBBY_KICKER", 7, COL_ACCENT_LIGHT, _font_bold))
	brand.add_child(_label("DUSKDROP", 21, COL_TEXT, _font_black))
	brand.add_child(_tr_label("LOBBY_BRAND_SUB", 7, Color("#aebbc9"), _font_bold))

	# Onglets
	var nav := HBoxContainer.new()
	nav.name = "Nav"
	nav.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	nav.alignment = BoxContainer.ALIGNMENT_CENTER
	nav.add_theme_constant_override("separation", 1)
	_top_row.add_child(nav)
	for tab_v in NAV_TABS:
		var tab: Dictionary = tab_v
		var id := str(tab["id"])
		var key := str(tab["label"])
		var btn := Button.new()
		btn.name = "Nav_" + id
		btn.text = tr(key)
		btn.focus_mode = Control.FOCUS_ALL
		btn.custom_minimum_size = Vector2(0.0, 54.0)
		btn.add_theme_font_override("font", _font_bold)
		btn.add_theme_font_size_override("font_size", 9)
		btn.add_theme_color_override("font_color", COL_NAV_IDLE)
		btn.add_theme_color_override("font_hover_color", Color.WHITE)
		btn.add_theme_color_override("font_pressed_color", Color.WHITE)
		btn.add_theme_color_override("font_focus_color", Color.WHITE)
		btn.pressed.connect(_on_nav_pressed.bind(id))
		nav.add_child(btn)
		_nav_buttons[id] = btn
		_i18n.append([btn, key])
	_style_nav_buttons()

	# Portefeuille + joueur
	var wallet := _panel(Color(6.0 / 255.0, 11.0 / 255.0, 17.0 / 255.0, 0.55),
		Color(1.0, 0.54, 0.16, 0.35), 1, 6, 9.0, 5.0)
	var wallet_row := HBoxContainer.new()
	wallet_row.add_theme_constant_override("separation", 6)
	wallet.add_child(wallet_row)
	var coin := Label.new()
	coin.text = "●"
	coin.add_theme_font_size_override("font_size", 13)
	coin.add_theme_color_override("font_color", Color("#ffb066"))
	wallet_row.add_child(coin)
	_credits_label = _label("0", 12, Color("#d9ecff"), _font_black)
	wallet_row.add_child(_credits_label)
	_top_row.add_child(wallet)

	# Chip joueur cliquable : ouvre le menu Profil (profils + QUIT GAME).
	_profile_button = Button.new()
	_profile_button.name = "ProfileButton"
	_profile_button.focus_mode = Control.FOCUS_ALL
	_profile_button.custom_minimum_size = Vector2(188.0, 44.0)
	_profile_button.add_theme_stylebox_override("normal",
		_sb(Color(1.0, 1.0, 1.0, 0.045), COL_BORDER, 1, 6, 5.0, 4.0))
	_profile_button.add_theme_stylebox_override("hover",
		_sb(Color(1.0, 0.54, 0.16, 0.12), COL_ACCENT, 2, 6, 5.0, 4.0))
	_profile_button.add_theme_stylebox_override("pressed",
		_sb(Color(1.0, 0.54, 0.16, 0.2), COL_ACCENT, 2, 6, 5.0, 4.0))
	_profile_button.add_theme_stylebox_override("focus",
		_focus_glow_sb(Color(1.0, 0.54, 0.16, 0.12), 6, 5.0, 4.0))
	_profile_button.pressed.connect(_toggle_profile_menu)
	_top_row.add_child(_profile_button)
	var chip_row := HBoxContainer.new()
	chip_row.add_theme_constant_override("separation", 7)
	chip_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_profile_button.add_child(chip_row)
	chip_row.anchor_right = 1.0
	chip_row.anchor_bottom = 1.0
	chip_row.offset_left = 5.0
	chip_row.offset_top = 4.0
	chip_row.offset_right = -6.0
	chip_row.offset_bottom = -4.0
	var avatar := _panel(Color("#ff8a2a"), Color.TRANSPARENT, 0, 4, 0.0, 0.0)
	avatar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	avatar.custom_minimum_size = Vector2(32.0, 32.0)
	avatar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_avatar_label = _label("OP", 10, Color("#fff8f2"), _font_bold, HORIZONTAL_ALIGNMENT_CENTER)
	avatar.add_child(_avatar_label)
	chip_row.add_child(avatar)
	var info := VBoxContainer.new()
	info.add_theme_constant_override("separation", 1)
	info.alignment = BoxContainer.ALIGNMENT_CENTER
	info.custom_minimum_size = Vector2(112.0, 0.0)
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.mouse_filter = Control.MOUSE_FILTER_IGNORE
	chip_row.add_child(info)
	_player_name_label = _label("", 10, Color("#f3f7fb"), _font_bold)
	_player_name_label.clip_text = true
	info.add_child(_player_name_label)
	var lvl_row := HBoxContainer.new()
	lvl_row.add_theme_constant_override("separation", 6)
	lvl_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	info.add_child(lvl_row)
	_level_label = _label("", 8, COL_ACCENT_SOFT, _font_bold)
	lvl_row.add_child(_level_label)
	_xp_bar = ProgressBar.new()
	_xp_bar.min_value = 0.0
	_xp_bar.max_value = 1000.0
	_xp_bar.show_percentage = false
	_xp_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_xp_bar.custom_minimum_size = Vector2(76.0, 4.0)
	_xp_bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_xp_bar.add_theme_stylebox_override("background", _sb(Color(1.0, 1.0, 1.0, 0.10), Color.TRANSPARENT, 0, 2))
	_xp_bar.add_theme_stylebox_override("fill", _sb(Color("#ff8a2a"), Color.TRANSPARENT, 0, 2))
	lvl_row.add_child(_xp_bar)


func _style_nav_buttons() -> void:
	for tab_v in NAV_TABS:
		var id := str((tab_v as Dictionary)["id"])
		var btn := _nav_buttons.get(id) as Button
		if btn == null:
			continue
		var active := id == _active_tab
		var normal := _sb(Color(1.0, 0.54, 0.16, 0.18) if active else Color.TRANSPARENT,
			Color.TRANSPARENT, 0, 0, 8.0, 2.0)
		normal.border_width_bottom = 2
		normal.border_color = COL_ACCENT if active else Color.TRANSPARENT
		var hover := _sb(Color(1.0, 1.0, 1.0, 0.06), Color.TRANSPARENT, 0, 0, 8.0, 2.0)
		hover.border_width_bottom = 2
		hover.border_color = Color(1.0, 54.0 / 255.0, 0.16, 0.4)
		var pressed := _sb(Color(1.0, 0.54, 0.16, 0.26), COL_ACCENT, 0, 0, 8.0, 2.0)
		pressed.border_width_bottom = 2
		var focus: StyleBoxFlat
		if _mouse_mode:
			# Mode souris : pas de cadre de focus qui reste « collé ».
			focus = _sb(Color.TRANSPARENT, Color.TRANSPARENT, 0, 4, 8.0, 2.0)
			focus.border_width_bottom = 2
			focus.border_color = COL_ACCENT if active else Color.TRANSPARENT
		else:
			focus = _focus_glow_sb(Color(1.0, 0.54, 0.16, 0.34), 5, 8.0, 2.0)
			focus.expand_margin_left = 1.0
			focus.expand_margin_right = 1.0
			focus.expand_margin_top = 1.0
			focus.expand_margin_bottom = 0.0
		btn.add_theme_stylebox_override("normal", normal)
		btn.add_theme_stylebox_override("hover", hover)
		btn.add_theme_stylebox_override("pressed", pressed)
		btn.add_theme_stylebox_override("focus", focus)
		btn.add_theme_color_override("font_color", Color.WHITE if active else COL_NAV_IDLE)


# ===========================================================================
# Corps : onglet LOBBY + sous-menus + hôte Paramètres
# ===========================================================================
func _build_body() -> void:
	var body := MarginContainer.new()
	body.name = "Body"
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	get_node("Shell").add_child(body)

	# --- Onglet LOBBY -------------------------------------------------------
	_play_root = VBoxContainer.new()
	_play_root.name = "LobbyTab"
	_play_root.add_theme_constant_override("separation", 6)
	body.add_child(_play_root)

	# Bandeau rotation de carte
	var banner_wrap := CenterContainer.new()
	banner_wrap.custom_minimum_size = Vector2(0.0, 34.0)
	_play_root.add_child(banner_wrap)
	var banner := _panel(Color(14.0 / 255.0, 9.0 / 255.0, 6.0 / 255.0, 0.88),
		Color(1.0, 0.54, 0.16, 0.48), 1, 6, 16.0, 5.0)
	banner_wrap.add_child(banner)
	var brow := HBoxContainer.new()
	brow.add_theme_constant_override("separation", 8)
	banner.add_child(brow)
	var dot := Label.new()
	dot.text = "●"
	dot.add_theme_font_size_override("font_size", 9)
	dot.add_theme_color_override("font_color", COL_ACCENT)
	brow.add_child(dot)
	brow.add_child(_tr_label("LOBBY_CURRENT_MAP", 7, Color("#f0c9a4"), _font_bold))
	_rotation_map_label = _label("", 12, Color("#fff8f2"), _font_black)
	brow.add_child(_rotation_map_label)
	var sep := _label("•", 12, Color(1.0, 0.69, 0.4, 0.55), _font_bold)
	brow.add_child(sep)
	brow.add_child(_tr_label("LOBBY_CHANGE_IN", 7, Color("#f0c9a4"), _font_bold))
	_rotation_count_label = _label("05:00", 12, Color("#ffb066"), _font_black)
	_rotation_count_label.custom_minimum_size = Vector2(48.0, 0.0)
	_rotation_count_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	brow.add_child(_rotation_count_label)

	# Zone centrale : colonne gauche (DAILY) / héros / colonne droite
	var mid_margin := MarginContainer.new()
	mid_margin.size_flags_vertical = Control.SIZE_EXPAND_FILL
	mid_margin.add_theme_constant_override("margin_left", 20)
	mid_margin.add_theme_constant_override("margin_right", 20)
	_play_root.add_child(mid_margin)
	var mid := HBoxContainer.new()
	mid.add_theme_constant_override("separation", 12)
	mid_margin.add_child(mid)

	# Colonne gauche : DAILY
	var left := VBoxContainer.new()
	left.custom_minimum_size = Vector2(292.0, 0.0)
	left.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	left.add_theme_constant_override("separation", 8)
	mid.add_child(left)
	var daily_panel := _glass(12.0, 10.0)
	left.add_child(daily_panel)
	var daily_box := VBoxContainer.new()
	daily_box.add_theme_constant_override("separation", 8)
	daily_panel.add_child(daily_box)
	var daily_head := HBoxContainer.new()
	daily_box.add_child(daily_head)
	var dh_left := VBoxContainer.new()
	dh_left.add_theme_constant_override("separation", 1)
	daily_head.add_child(dh_left)
	dh_left.add_child(_kicker("LOBBY_DAILY"))
	var daily_timer := _label("00H 00M", 14, Color("#fff8f2"), _font_black)
	dh_left.add_child(daily_timer)
	var dh_spacer := Control.new()
	dh_spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	daily_head.add_child(dh_spacer)
	var days_badge := _panel(Color(1.0, 0.54, 0.16, 0.14), Color(1.0, 0.54, 0.16, 0.35), 1, 4, 7.0, 3.0)
	days_badge.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	days_badge.add_child(_tr_label("LOBBY_DAILY_DAYS", 8, COL_ACCENT_SOFT, _font_bold))
	daily_head.add_child(days_badge)
	_daily_list = VBoxContainer.new()
	_daily_list.add_theme_constant_override("separation", 6)
	daily_box.add_child(_daily_list)
	var view_btn := _button("", _on_view_challenges, Vector2(0.0, 28.0), 8)
	view_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	view_btn.name = "ViewChallengesButton"
	daily_box.add_child(view_btn)
	_reg_button(view_btn, "LOBBY_VIEW_CHALLENGES")

	# Centre : héros / opérateur
	var center := Control.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mid.add_child(center)
	var hero := CenterContainer.new()
	hero.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.add_child(hero)
	hero.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var hero_box := VBoxContainer.new()
	hero_box.alignment = BoxContainer.ALIGNMENT_CENTER
	hero_box.add_theme_constant_override("separation", 0)
	hero_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hero.add_child(hero_box)
	hero_box.add_child(_tr_label("LOBBY_OPERATOR", 11, Color("#fff8f2"), _font_black, HORIZONTAL_ALIGNMENT_CENTER))
	hero_box.add_child(_tr_label("LOBBY_OPERATOR_SUB", 7, COL_ACCENT_LIGHT, _font_bold, HORIZONTAL_ALIGNMENT_CENTER))
	var emblem := _tr_label("◈", 112, Color(1.0, 0.54, 0.16, 0.14), _font_black, HORIZONTAL_ALIGNMENT_CENTER)
	hero_box.add_child(emblem)
	var ghost := _label("DUSKDROP", 40, Color(1.0, 1.0, 1.0, 0.055), _font_black, HORIZONTAL_ALIGNMENT_CENTER)
	hero_box.add_child(ghost)

	# Colonne droite
	var right := VBoxContainer.new()
	right.custom_minimum_size = Vector2(304.0, 0.0)
	right.size_flags_horizontal = Control.SIZE_SHRINK_END
	right.add_theme_constant_override("separation", 7)
	mid.add_child(right)

	# Quête du champion
	var quest := _glass(12.0, 9.0)
	right.add_child(quest)
	var qrow := HBoxContainer.new()
	qrow.add_theme_constant_override("separation", 9)
	quest.add_child(qrow)
	var qico := _tr_label("✦", 15, Color("#ffe4c8"), _font_black, HORIZONTAL_ALIGNMENT_CENTER)
	qico.custom_minimum_size = Vector2(26.0, 26.0)
	qrow.add_child(qico)
	var qmain := VBoxContainer.new()
	qmain.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	qmain.add_theme_constant_override("separation", 1)
	qrow.add_child(qmain)
	qmain.add_child(_kicker("LOBBY_QUEST_KICKER"))
	qmain.add_child(_tr_label("LOBBY_QUEST_TITLE", 11, Color("#fff8f2"), _font_black))
	var qdesc := _tr_label("LOBBY_QUEST_DESC", 8, COL_MUTED, _font_regular)
	qdesc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	qmain.add_child(qdesc)
	var qbar := Control.new()
	qbar.custom_minimum_size = Vector2(0.0, 4.0)
	qbar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	qmain.add_child(qbar)
	var qbg := ColorRect.new()
	qbg.color = Color(1.0, 1.0, 1.0, 0.10)
	qbg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	qbar.add_child(qbg)
	qbg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_quest_fill = ColorRect.new()
	_quest_fill.color = COL_ACCENT
	_quest_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	qbar.add_child(_quest_fill)
	_quest_fill.anchor_bottom = 1.0
	_quest_fill.offset_right = 4.0

	# Carte en rotation
	var map_card := _glass(12.0, 9.0)
	right.add_child(map_card)
	var map_box := VBoxContainer.new()
	map_box.add_theme_constant_override("separation", 1)
	map_card.add_child(map_box)
	map_box.add_child(_kicker("LOBBY_MAP_ROTATION"))
	var map_row := HBoxContainer.new()
	map_box.add_child(map_row)
	_map_card_name = _label("", 13, Color("#fff8f2"), _font_black)
	_map_card_name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	map_row.add_child(_map_card_name)
	var dots := HBoxContainer.new()
	dots.add_theme_constant_override("separation", 4)
	map_row.add_child(dots)
	for i in range(MAP_ORDER.size()):
		var mdot := Label.new()
		mdot.text = "●"
		mdot.add_theme_font_size_override("font_size", 8)
		mdot.add_theme_color_override("font_color", Color("#ff8a2a") if i == 0 else Color(1.0, 1.0, 1.0, 0.22))
		dots.add_child(mdot)
		_map_dots.append(mdot)
	_map_card_desc = _label("", 8, COL_MUTED, _font_regular)
	_map_card_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	map_box.add_child(_map_card_desc)

	# Loadout actif
	var load_card := _glass(12.0, 9.0)
	right.add_child(load_card)
	var load_box := VBoxContainer.new()
	load_box.add_theme_constant_override("separation", 4)
	load_card.add_child(load_box)
	load_box.add_child(_kicker("LOBBY_LOADOUT_KICKER"))
	var load_row := HBoxContainer.new()
	load_row.add_theme_constant_override("separation", 5)
	load_box.add_child(load_row)
	var weapons := GameSettings.weapons()
	var start_loadout := GameData.starting_loadout()
	var primary_name := str((weapons.get(str(start_loadout.get("primary", "")), {}) as Dictionary).get("name", "M4A1"))
	var secondary_name := str((weapons.get(str(start_loadout.get("secondary", "")), {}) as Dictionary).get("name", "USP"))
	load_row.add_child(_loadout_chip("LOBBY_PRIMARY", primary_name))
	load_row.add_child(_loadout_chip("LOBBY_SECONDARY", secondary_name))

	# Opérations
	var ops := _glass(12.0, 9.0)
	right.add_child(ops)
	var ops_box := VBoxContainer.new()
	ops_box.add_theme_constant_override("separation", 5)
	ops.add_child(ops_box)
	ops_box.add_child(_kicker("LOBBY_OPERATIONS"))
	var mode_row := HBoxContainer.new()
	mode_row.add_theme_constant_override("separation", 3)
	ops_box.add_child(mode_row)
	for mk in ["LOBBY_MODE_BR", "LOBBY_MODE_DUO", "LOBBY_MODE_DM", "LOBBY_MODE_CTF", "LOBBY_MODE_TAC"]:
		var mbtn := Button.new()
		mbtn.text = tr(mk)
		mbtn.focus_mode = Control.FOCUS_NONE
		mbtn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		mbtn.add_theme_font_override("font", _font_bold)
		mbtn.add_theme_font_size_override("font_size", 7)
		mbtn.add_theme_color_override("font_color", Color("#a9b8c8"))
		mbtn.add_theme_stylebox_override("normal", _sb(Color(1.0, 1.0, 1.0, 0.035), Color(1.0, 1.0, 1.0, 0.12), 1, 4, 4.0, 3.0))
		mbtn.add_theme_stylebox_override("hover", _sb(Color(1.0, 1.0, 1.0, 0.06), Color(1.0, 1.0, 1.0, 0.12), 1, 4, 4.0, 3.0))
		mbtn.add_theme_stylebox_override("pressed", _sb(Color(1.0, 1.0, 1.0, 0.06), Color(1.0, 1.0, 1.0, 0.12), 1, 4, 4.0, 3.0))
		mode_row.add_child(mbtn)
		_i18n.append([mbtn, mk])
	_gp_badge_label = _label("", 7, Color("#9db4c9"), _font_semi, HORIZONTAL_ALIGNMENT_CENTER)
	_gp_badge_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	ops_box.add_child(_gp_badge_label)

	# --- Bas du lobby : entraînement + vignettes cartes / équipes ------------
	var bottom_margin := MarginContainer.new()
	bottom_margin.add_theme_constant_override("margin_left", 20)
	bottom_margin.add_theme_constant_override("margin_right", 20)
	bottom_margin.add_theme_constant_override("margin_bottom", 4)
	_play_root.add_child(bottom_margin)
	var bottom := HBoxContainer.new()
	bottom.add_theme_constant_override("separation", 16)
	bottom_margin.add_child(bottom)

	var left_bottom := VBoxContainer.new()
	left_bottom.custom_minimum_size = Vector2(380.0, 0.0)
	left_bottom.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	left_bottom.add_theme_constant_override("separation", 6)
	bottom.add_child(left_bottom)

	_training_button = _build_training_card()
	left_bottom.add_child(_training_button)

	var thumbs := HBoxContainer.new()
	thumbs.name = "MapThumbs"
	thumbs.add_theme_constant_override("separation", 6)
	left_bottom.add_child(thumbs)
	for map_id in MAP_ORDER:
		thumbs.add_child(_build_map_thumb(str(map_id)))

	var team_box := VBoxContainer.new()
	team_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	team_box.add_theme_constant_override("separation", 5)
	bottom.add_child(team_box)
	var team_head := HBoxContainer.new()
	team_box.add_child(team_head)
	var team_k := _kicker("LOBBY_TEAM_KICKER")
	team_k.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	team_head.add_child(team_k)
	team_head.add_child(_tr_label("LOBBY_TEAM_HINT", 8, COL_MUTED, _font_semi, HORIZONTAL_ALIGNMENT_RIGHT))
	var team_cards := HBoxContainer.new()
	team_cards.add_theme_constant_override("separation", 9)
	team_cards.size_flags_vertical = Control.SIZE_EXPAND_FILL
	team_box.add_child(team_cards)
	team_cards.add_child(_build_team_card("br", "LOBBY_TEAM_SOLO", "1", false))
	team_cards.add_child(_build_team_card("duo", "LOBBY_TEAM_DUO", "2", false))
	team_cards.add_child(_build_team_card("trios", "LOBBY_TEAM_TRIO", "3", true))
	team_cards.add_child(_build_team_card("quads", "LOBBY_TEAM_QUAD", "4", true))

	# Aide en bas
	var hint_wrap := CenterContainer.new()
	hint_wrap.custom_minimum_size = Vector2(0.0, 20.0)
	_play_root.add_child(hint_wrap)
	hint_wrap.add_child(_tr_label("LOBBY_HINTS", 8, Color(0.72, 0.78, 0.84, 0.85), _font_semi, HORIZONTAL_ALIGNMENT_CENTER))

	# --- Sous-menus ---------------------------------------------------------
	_sub_root = MarginContainer.new()
	_sub_root.name = "Submenu"
	_sub_root.visible = false
	_sub_root.add_theme_constant_override("margin_left", 30)
	_sub_root.add_theme_constant_override("margin_right", 30)
	_sub_root.add_theme_constant_override("margin_top", 18)
	_sub_root.add_theme_constant_override("margin_bottom", 18)
	body.add_child(_sub_root)
	var sub_vb := VBoxContainer.new()
	sub_vb.add_theme_constant_override("separation", 8)
	_sub_root.add_child(sub_vb)
	_sub_kicker = _label(tr("LOBBY_SUB_KICKER"), 8, COL_ACCENT_LIGHT, _font_bold)
	sub_vb.add_child(_sub_kicker)
	_sub_title = _label("", 22, COL_TEXT, _font_black)
	sub_vb.add_child(_sub_title)
	_sub_scroll = ScrollContainer.new()
	_sub_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_sub_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_sub_scroll.follow_focus = true
	sub_vb.add_child(_sub_scroll)
	_sub_content = VBoxContainer.new()
	_sub_content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_sub_content.add_theme_constant_override("separation", 8)
	_sub_scroll.add_child(_sub_content)
	_sub_status_label = _label("", 10, COL_ACCENT_SOFT, _font_bold)
	sub_vb.add_child(_sub_status_label)
	_sub_back = _button("", _on_sub_back, Vector2(190.0, 32.0), 9)
	_sub_back.name = "SubBackButton"
	_sub_back.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	sub_vb.add_child(_sub_back)
	_reg_button(_sub_back, "LOBBY_SUB_BACK")

	# --- Hôte Paramètres (SettingsPanel réutilisé) --------------------------
	_settings_host = CenterContainer.new()
	_settings_host.name = "SettingsHost"
	_settings_host.visible = false
	body.add_child(_settings_host)
	_settings_panel = SettingsPanel.new()
	_settings_panel.name = "SettingsPanel"
	_settings_panel.closed.connect(_on_settings_closed)
	_settings_panel.language_changed.connect(_on_language_changed)
	_settings_host.add_child(_settings_panel)

	# Données dynamiques du lobby
	_select_map("sable")
	_rebuild_daily_rows()
	_refresh_quest()
	_refresh_gamepad_badge()


func _reg_button(btn: Button, key: String) -> void:
	_i18n.append([btn, key])


func _build_training_card() -> Button:
	var btn := Button.new()
	btn.name = "TrainingCard"
	btn.focus_mode = Control.FOCUS_ALL
	btn.custom_minimum_size = Vector2(360.0, 78.0)
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.clip_contents = true
	btn.add_theme_stylebox_override("normal", _sb(Color(0.04, 0.05, 0.06, 0.92), Color(1.0, 0.54, 0.16, 0.55), 2, 8))
	btn.add_theme_stylebox_override("hover", _sb(Color(0.04, 0.05, 0.06, 0.92), COL_ACCENT, 2, 8))
	btn.add_theme_stylebox_override("pressed", _sb(Color(0.06, 0.06, 0.06, 0.95), COL_ACCENT, 2, 8))
	btn.add_theme_stylebox_override("focus", _focus_glow_sb(Color(0.06, 0.06, 0.055, 0.94), 8))
	btn.pressed.connect(_on_training_pressed)

	var tex := TextureRect.new()
	tex.name = "Thumb"
	if ResourceLoader.exists(TRAINING_THUMB_PATH):
		tex.texture = load(TRAINING_THUMB_PATH) as Texture2D
	tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	tex.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(tex)
	tex.anchor_left = 0.0
	tex.anchor_top = 0.0
	tex.anchor_right = 1.0
	tex.anchor_bottom = 1.0
	tex.offset_left = 2.0
	tex.offset_top = 2.0
	tex.offset_right = -2.0
	tex.offset_bottom = -2.0

	var shade := ColorRect.new()
	shade.color = Color(0.02, 0.015, 0.01, 0.52)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(shade)
	shade.anchor_right = 1.0
	shade.anchor_bottom = 1.0
	shade.offset_left = 2.0
	shade.offset_top = 2.0
	shade.offset_right = -2.0
	shade.offset_bottom = -2.0

	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 14)
	margin.add_theme_constant_override("margin_right", 14)
	margin.add_theme_constant_override("margin_top", 8)
	margin.add_theme_constant_override("margin_bottom", 8)
	margin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(margin)
	margin.anchor_right = 1.0
	margin.anchor_bottom = 1.0
	margin.offset_left = 2.0
	margin.offset_top = 2.0
	margin.offset_right = -2.0
	margin.offset_bottom = -2.0
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	margin.add_child(row)
	var text_box := VBoxContainer.new()
	text_box.alignment = BoxContainer.ALIGNMENT_CENTER
	text_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	text_box.add_theme_constant_override("separation", 0)
	text_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(text_box)
	text_box.add_child(_tr_label("LOBBY_PLAY_NOW", 7, COL_ACCENT_LIGHT, _font_bold))
	text_box.add_child(_tr_label("LOBBY_TRAINING_TITLE", 13, Color("#fff8f2"), _font_black))
	text_box.add_child(_tr_label("LOBBY_TRAINING_SUB", 7, Color("#c7d3de"), _font_bold))
	var go_box := VBoxContainer.new()
	go_box.alignment = BoxContainer.ALIGNMENT_CENTER
	go_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(go_box)
	go_box.add_child(_tr_label("▶", 18, COL_ACCENT, _font_black, HORIZONTAL_ALIGNMENT_CENTER))
	go_box.add_child(_tr_label("LOBBY_START_TRAINING", 7, COL_ACCENT_SOFT, _font_bold, HORIZONTAL_ALIGNMENT_CENTER))
	return btn


func _build_map_thumb(map_id: String) -> Button:
	var info: Dictionary = MAP_INFO[map_id]
	var btn := Button.new()
	btn.name = "MapThumb_" + map_id
	btn.focus_mode = Control.FOCUS_ALL
	btn.custom_minimum_size = Vector2(0.0, 52.0)
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.clip_contents = true
	btn.add_theme_stylebox_override("normal", _sb(Color("#140c07"), Color(1.0, 1.0, 1.0, 0.16), 2, 6))
	btn.add_theme_stylebox_override("hover", _sb(Color("#140c07"), Color("#ffbd80"), 2, 6))
	btn.add_theme_stylebox_override("pressed", _sb(Color("#140c07"), COL_ACCENT, 2, 6))
	btn.add_theme_stylebox_override("focus", _focus_glow_sb(Color("#140c07"), 6))
	btn.pressed.connect(_select_map.bind(map_id))
	var tex := TextureRect.new()
	var thumb_path := str(info["thumb"])
	if ResourceLoader.exists(thumb_path):
		tex.texture = load(thumb_path) as Texture2D
	tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	tex.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(tex)
	tex.anchor_right = 1.0
	tex.anchor_bottom = 1.0
	tex.offset_left = 2.0
	tex.offset_top = 2.0
	tex.offset_right = -2.0
	tex.offset_bottom = -2.0
	var shade := ColorRect.new()
	shade.color = Color(0.03, 0.02, 0.01, 0.4)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(shade)
	shade.anchor_right = 1.0
	shade.anchor_bottom = 1.0
	shade.offset_left = 2.0
	shade.offset_top = 2.0
	shade.offset_right = -2.0
	shade.offset_bottom = -2.0
	var name_lbl := _tr_label(str(info["name"]), 6, Color("#fff8f2"), _font_bold, HORIZONTAL_ALIGNMENT_CENTER)
	name_lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.9))
	name_lbl.add_theme_constant_override("outline_size", 4)
	name_lbl.clip_text = true
	btn.add_child(name_lbl)
	name_lbl.anchor_left = 0.0
	name_lbl.anchor_right = 1.0
	name_lbl.anchor_top = 1.0
	name_lbl.anchor_bottom = 1.0
	name_lbl.offset_left = 2.0
	name_lbl.offset_right = -2.0
	name_lbl.offset_top = -18.0
	name_lbl.offset_bottom = -2.0
	var lock_lbl := _tr_label("LOBBY_LOCKED", 6, COL_ACCENT_SOFT, _font_bold, HORIZONTAL_ALIGNMENT_RIGHT)
	lock_lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.9))
	lock_lbl.add_theme_constant_override("outline_size", 3)
	btn.add_child(lock_lbl)
	lock_lbl.anchor_left = 0.0
	lock_lbl.anchor_right = 1.0
	lock_lbl.offset_left = 2.0
	lock_lbl.offset_right = -4.0
	lock_lbl.offset_top = 2.0
	lock_lbl.offset_bottom = 14.0
	_map_thumb_buttons[map_id] = btn
	return btn


func _build_team_card(team_id: String, label_key: String, count: String, locked: bool) -> Button:
	var btn := Button.new()
	btn.name = "TeamCard_" + team_id
	btn.focus_mode = Control.FOCUS_NONE if locked else Control.FOCUS_ALL
	btn.disabled = locked
	btn.custom_minimum_size = Vector2(0.0, 118.0)
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.clip_contents = true
	btn.add_theme_stylebox_override("normal", _sb(Color("#0a121c"), Color(1.0, 1.0, 1.0, 0.16), 2, 8))
	btn.add_theme_stylebox_override("hover", _sb(Color("#0a121c"), Color("#ffbd80"), 2, 8))
	btn.add_theme_stylebox_override("pressed", _sb(Color("#0a121c"), COL_ACCENT, 2, 8))
	btn.add_theme_stylebox_override("focus", _focus_glow_sb(Color("#0a121c"), 8))
	btn.add_theme_stylebox_override("disabled", _sb(Color("#080d13"), Color(1.0, 1.0, 1.0, 0.10), 2, 8))
	if locked:
		btn.modulate = Color(1.0, 1.0, 1.0, 0.62)
	else:
		btn.pressed.connect(_on_team_pressed.bind(team_id))
	var tex := TextureRect.new()
	if ResourceLoader.exists(COVER_PATH):
		tex.texture = load(COVER_PATH) as Texture2D
	tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	tex.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tint_vals := {"br": Color(1.0, 0.93, 0.86), "duo": Color(0.9, 0.95, 1.0), "trios": Color(0.85, 0.9, 0.95), "quads": Color(0.82, 0.85, 0.9)}
	tex.modulate = (tint_vals.get(team_id, Color.WHITE) as Color) * Color(1.0, 1.0, 1.0, 0.88)
	btn.add_child(tex)
	tex.anchor_right = 1.0
	tex.anchor_bottom = 1.0
	tex.offset_left = 2.0
	tex.offset_top = 2.0
	tex.offset_right = -2.0
	tex.offset_bottom = -2.0
	var shade := ColorRect.new()
	shade.color = Color(0.02, 0.03, 0.05, 0.34)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(shade)
	shade.anchor_right = 1.0
	shade.anchor_bottom = 1.0
	shade.offset_left = 2.0
	shade.offset_top = 2.0
	shade.offset_right = -2.0
	shade.offset_bottom = -2.0
	# Compteur dans une petite pastille en haut à droite (comme le lobby web).
	var cnt_badge := _panel(Color(5.0 / 255.0, 10.0 / 255.0, 16.0 / 255.0, 0.66),
		Color(1.0, 1.0, 1.0, 0.28), 1, 11, 0.0, 0.0)
	cnt_badge.custom_minimum_size = Vector2(23.0, 23.0)
	cnt_badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cnt_badge.add_child(_label(count, 10, Color("#ffead6"), _font_black, HORIZONTAL_ALIGNMENT_CENTER))
	btn.add_child(cnt_badge)
	cnt_badge.anchor_left = 1.0
	cnt_badge.anchor_right = 1.0
	cnt_badge.offset_left = -31.0
	cnt_badge.offset_right = -8.0
	cnt_badge.offset_top = 8.0
	cnt_badge.offset_bottom = 31.0
	# Nom du format en bas à gauche.
	var lbl := _tr_label(label_key, 14, Color.WHITE, _font_black)
	lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.85))
	lbl.add_theme_constant_override("outline_size", 4)
	lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(lbl)
	lbl.anchor_top = 1.0
	lbl.anchor_bottom = 1.0
	lbl.anchor_right = 1.0
	lbl.offset_left = 12.0
	lbl.offset_right = -10.0
	lbl.offset_top = -30.0
	lbl.offset_bottom = -8.0
	if locked:
		var lock_panel := _panel(Color(10.0 / 255.0, 7.0 / 255.0, 5.0 / 255.0, 0.72),
			Color(1.0, 1.0, 1.0, 0.25), 1, 3, 5.0, 2.0)
		lock_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
		lock_panel.add_child(_tr_label("LOBBY_LOCKED", 7, Color("#ffeacc"), _font_bold))
		btn.add_child(lock_panel)
		lock_panel.anchor_left = 1.0
		lock_panel.anchor_right = 1.0
		lock_panel.anchor_top = 1.0
		lock_panel.anchor_bottom = 1.0
		lock_panel.offset_left = -76.0
		lock_panel.offset_right = -8.0
		lock_panel.offset_top = -26.0
		lock_panel.offset_bottom = -8.0
	_team_buttons[team_id] = btn
	return btn


func _loadout_chip(label_key: String, weapon_name: String) -> PanelContainer:
	var p := _panel(Color(1.0, 1.0, 1.0, 0.045), Color(1.0, 1.0, 1.0, 0.08), 1, 5, 7.0, 5.0)
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 0)
	p.add_child(vb)
	vb.add_child(_tr_label(label_key, 6, Color("#8fa3b7"), _font_bold))
	vb.add_child(_label(weapon_name, 9, Color("#fff1e2"), _font_bold))
	return p


# ===========================================================================
# Données dynamiques
# ===========================================================================
func _stat_value(key: String) -> int:
	var stats_v: Variant = ProfileStore.get_value("stats", {})
	if stats_v is Dictionary:
		return int((stats_v as Dictionary).get(key, 0))
	return 0


func _rebuild_daily_rows() -> void:
	if _daily_list == null:
		return
	for child in _daily_list.get_children():
		_daily_list.remove_child(child)
		child.queue_free()
	var kills := _stat_value("kills")
	var wins := _stat_value("wins")
	var rows := [
		{"name": "DAILY_1_NAME", "cur": mini(kills, 10), "max": 10, "xp": 150},
		{"name": "DAILY_2_NAME", "cur": mini(wins, 1), "max": 1, "xp": 200},
		{"name": "DAILY_3_NAME", "cur": 0, "max": 1, "xp": 50},
	]
	for r_v in rows:
		var r: Dictionary = r_v
		var row := _panel(Color(1.0, 1.0, 1.0, 0.035), Color(1.0, 1.0, 1.0, 0.08), 1, 6, 8.0, 6.0)
		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 8)
		row.add_child(hb)
		var ico := _panel(Color(1.0, 0.54, 0.16, 0.16), Color(1.0, 0.54, 0.16, 0.30), 1, 10, 0.0, 0.0)
		ico.custom_minimum_size = Vector2(20.0, 20.0)
		ico.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		ico.add_child(_label("✧", 10, Color("#ffd6ad"), _font_bold, HORIZONTAL_ALIGNMENT_CENTER))
		hb.add_child(ico)
		var main := VBoxContainer.new()
		main.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		main.add_theme_constant_override("separation", 2)
		hb.add_child(main)
		main.add_child(_tr_label(str(r["name"]), 9, Color("#f1f6fb"), _font_bold, HORIZONTAL_ALIGNMENT_LEFT, false))
		var cur := int(r["cur"])
		var mx := int(r["max"])
		var bar_bg := ColorRect.new()
		bar_bg.color = Color(1.0, 1.0, 1.0, 0.10)
		bar_bg.custom_minimum_size = Vector2(0.0, 3.0)
		bar_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
		main.add_child(bar_bg)
		var fill := ColorRect.new()
		fill.color = COL_ACCENT
		fill.anchor_bottom = 1.0
		fill.anchor_right = clampf(float(cur) / float(mx), 0.04, 1.0)
		fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
		bar_bg.add_child(fill)
		var rw := VBoxContainer.new()
		rw.alignment = BoxContainer.ALIGNMENT_CENTER
		rw.add_theme_constant_override("separation", 0)
		hb.add_child(rw)
		rw.add_child(_label("%d/%d" % [cur, mx], 7, Color("#7f92a5"), _font_bold, HORIZONTAL_ALIGNMENT_RIGHT))
		rw.add_child(_label("+%d XP" % int(r["xp"]), 8, COL_ACCENT_SOFT, _font_bold, HORIZONTAL_ALIGNMENT_RIGHT))
		_daily_list.add_child(row)


func _refresh_quest() -> void:
	var kills := _stat_value("kills")
	if _quest_fill != null and _quest_fill.get_parent() != null:
		_quest_fill.anchor_right = clampf(float(kills) / 10.0, 0.04, 1.0)


func _refresh_player_info() -> void:
	var name_s := ProfileStore.active_name()
	if name_s == "":
		name_s = "Player"
	_player_name_label.text = name_s.to_upper()
	var level := int(ProfileStore.get_value("level", 1))
	_level_label.text = str(TranslationServer.translate("LOBBY_LVL")) % level
	var xp := int(ProfileStore.get_value("xp", 0))
	_xp_bar.value = float(xp % 1000)
	_credits_label.text = "%d" % int(ProfileStore.get_value("credits", 0))
	_avatar_label.text = name_s.substr(0, 2).to_upper()


func _on_joy_connection_changed(_device: int, _connected: bool) -> void:
	_refresh_gamepad_badge()


## Texte du badge manette selon les manettes connectées (nom du modèle).
func _gamepad_badge_text(names: Array) -> String:
	if names.is_empty():
		return "🎮 " + tr("LOBBY_GP_NONE")
	var first_name := str(names[0]).strip_edges()
	if first_name == "":
		first_name = tr("LOBBY_GP_GENERIC")
	var text := tr("LOBBY_GP_CONNECTED") % first_name
	if names.size() > 1:
		text += " (+%d)" % (names.size() - 1)
	return "🎮 " + text


func _refresh_gamepad_badge() -> void:
	if _gp_badge_label == null:
		return
	var names: Array = []
	for dev_v in Input.get_connected_joypads():
		var dev := int(dev_v)
		var nm := Input.get_joy_name(dev)
		names.append(nm)
	_gp_badge_label.text = _gamepad_badge_text(names)
	_gp_badge_label.add_theme_color_override("font_color",
		Color("#8fe08f") if not names.is_empty() else Color("#9db4c9"))


func _select_map(map_id: String) -> void:
	if not MAP_INFO.has(map_id):
		return
	_maps_selected = map_id
	var info: Dictionary = MAP_INFO[map_id]
	_map_card_name.text = tr(str(info["name"]))
	_map_card_desc.text = tr(str(info["desc"]))
	for i in range(MAP_ORDER.size()):
		if i < _map_dots.size():
			var dot := _map_dots[i] as Label
			dot.add_theme_color_override("font_color",
				COL_ACCENT if str(MAP_ORDER[i]) == map_id else Color(1.0, 1.0, 1.0, 0.22))
	for id_v in _map_thumb_buttons:
		var id := str(id_v)
		var btn := _map_thumb_buttons[id_v] as Button
		if btn == null:
			continue
		var active := id == map_id
		btn.add_theme_stylebox_override("normal", _sb(Color("#140c07"),
			COL_ACCENT if active else Color(1.0, 1.0, 1.0, 0.16), 2, 6))
	_update_rotation_texts()


func _update_rotation_texts() -> void:
	if _rotation_map_label != null and MAP_INFO.has(_maps_selected):
		_rotation_map_label.text = tr(str((MAP_INFO[_maps_selected] as Dictionary)["name"]))
	if _rotation_count_label != null:
		var secs := maxi(0, int(ceil(_rotation_left)))
		_rotation_count_label.text = "%02d:%02d" % [secs / 60, secs % 60]


# ===========================================================================
# Navigation / onglets
# ===========================================================================
func _on_nav_pressed(tab_id: String) -> void:
	if not _mouse_mode and _nav_buttons.has(tab_id):
		var btn := _nav_buttons[tab_id] as Button
		if btn != null:
			btn.grab_focus()
	_show_tab(tab_id)


## Onglets parcourus par LT / RT, dans l'ordre du lobby web : LOBBY → … → PROFIL →
## RÉGLAGES (RT depuis PROFIL atteint donc les Paramètres). Pour éviter que LT
## depuis LOBBY ne rouvre le panneau juste après B, le bouclage arrière saute
## RÉGLAGES (LOBBY --LT--> PROFIL). Dans les Paramètres, LT/RT gèrent les onglets
## internes du panneau (SettingsPanel._input).
const PARENT_TABS := ["play", "loadout", "operators", "customize", "pass", "challenges", "shop", "profile", "settings"]


## Change d'onglet avec LT (-1) / RT (+1).
func _cycle_tab(dir: int) -> void:
	var ids: Array = PARENT_TABS
	var idx := ids.find(_active_tab)
	if idx < 0:
		idx = 0
	var next_idx := (idx + dir + ids.size()) % ids.size()
	if dir < 0 and str(ids[next_idx]) == "settings":
		# Bouclage arrière vers RÉGLAGES interdit (rouvrirait le panneau après B).
		next_idx = (next_idx - 1 + ids.size()) % ids.size()
	var target := str(ids[next_idx])
	_show_tab(target)
	if target != "settings" and not _mouse_mode and _nav_buttons.has(target):
		var btn := _nav_buttons[target] as Button
		if btn != null:
			btn.grab_focus()


func _show_tab(tab_id: String, move_focus: bool = true) -> void:
	if _profile_menu_open:
		_close_profile_menu(false)
	_active_tab = tab_id
	_style_nav_buttons()
	if tab_id == "settings":
		_play_root.visible = false
		_sub_root.visible = false
		_settings_host.visible = true
		_settings_panel.open()
		if _mouse_mode:
			get_viewport().gui_release_focus.call_deferred()
		return
	_settings_host.visible = false
	if tab_id == "play":
		_play_root.visible = true
		_sub_root.visible = false
		_refresh_player_info()
		_rebuild_daily_rows()
		_refresh_quest()
		_update_rotation_texts()
		_fade_in_ctrl(_play_root)
	else:
		_play_root.visible = false
		_sub_root.visible = true
		_build_sub_tab(tab_id)
		_fade_in_ctrl(_sub_root)
		if move_focus and _sub_back != null:
			_sub_back.focus_neighbor_top = _sub_back.get_path_to(_nav_buttons[tab_id])
	_wire_top_nav_focus()


## Fondu d'apparition subtil d'un onglet / panneau du lobby.
func _fade_in_ctrl(ctrl: Control, duration: float = 0.16) -> void:
	if ctrl == null:
		return
	ctrl.modulate.a = 0.0
	var tw := ctrl.create_tween()
	tw.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	tw.tween_property(ctrl, "modulate:a", 1.0, duration)


func _wire_top_nav_focus() -> void:
	var nav_ids: Array = []
	for t in NAV_TABS:
		nav_ids.append(str((t as Dictionary)["id"]))
	for i in range(nav_ids.size()):
		var btn := _nav_buttons[nav_ids[i]] as Button
		if btn == null:
			continue
		# Gauche/droite déplacent le focus sur la barre (sans changer d'onglet,
		# A pour ouvrir l'onglet focalisé — comme le lobby web). LT/RT parcourent
		# directement les onglets principaux.
		var prev_id := str(nav_ids[(i - 1 + nav_ids.size()) % nav_ids.size()])
		var next_id := str(nav_ids[(i + 1) % nav_ids.size()])
		btn.focus_neighbor_left = btn.get_path_to(_nav_buttons[prev_id])
		btn.focus_neighbor_right = btn.get_path_to(_nav_buttons[next_id])
		var target: Control = _training_button
		if _active_tab == "settings":
			target = _settings_panel._first_slider as Control
			if target == null:
				target = _settings_panel._back_button as Control
		elif _active_tab != "play":
			target = _sub_back
		if target != null:
			btn.focus_neighbor_bottom = btn.get_path_to(target)
	# Chip Profil cliquable : s'insère dans la barre après le dernier onglet.
	if _profile_button != null and not nav_ids.is_empty():
		var first_btn := _nav_buttons[str(nav_ids[0])] as Button
		var last_btn := _nav_buttons[str(nav_ids[nav_ids.size() - 1])] as Button
		if first_btn != null:
			_profile_button.focus_neighbor_right = _profile_button.get_path_to(first_btn)
			first_btn.focus_neighbor_left = first_btn.get_path_to(_profile_button)
		if last_btn != null:
			_profile_button.focus_neighbor_left = _profile_button.get_path_to(last_btn)
			last_btn.focus_neighbor_right = last_btn.get_path_to(_profile_button)
		var below_profile: Control = _training_button
		if _active_tab == "settings":
			below_profile = _settings_panel._first_slider as Control
			if below_profile == null:
				below_profile = _settings_panel._back_button as Control
		elif _active_tab != "play":
			below_profile = _sub_back
		if below_profile != null:
			_profile_button.focus_neighbor_bottom = _profile_button.get_path_to(below_profile)
	if _training_button != null:
		_training_button.focus_neighbor_top = _training_button.get_path_to(_nav_buttons["play"])
		_training_button.focus_neighbor_bottom = _training_button.get_path_to(_map_thumb_buttons["sable"])


func _build_sub_tab(tab_id: String) -> void:
	for child in _sub_content.get_children():
		_sub_content.remove_child(child)
		child.queue_free()
	_sub_status_label.text = ""
	var info: Dictionary = SUB_INFO.get(tab_id, {})
	var title_key := str(info.get("title", "LOBBY_SUB_SOON"))
	var desc_key := str(info.get("desc", "LOBBY_SUB_SOON"))
	_sub_title.text = tr(title_key)
	var desc := _tr_label(desc_key, 10, COL_MUTED, _font_regular, HORIZONTAL_ALIGNMENT_LEFT, false)
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_sub_content.add_child(desc)
	if tab_id == "profile":
		_build_profile_tab()
	elif tab_id == "challenges":
		_build_challenges_tab()
	else:
		var card := _glass(18.0, 16.0)
		_sub_content.add_child(card)
		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 6)
		card.add_child(vb)
		var soon := _label(tr("LOBBY_SUB_SOON"), 16, COL_ACCENT_SOFT, _font_black)
		vb.add_child(soon)
		var line := _label(tr(desc_key), 10, COL_MUTED, _font_regular)
		line.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vb.add_child(line)


# ===========================================================================
# Menu Profil (chip joueur cliquable) : liste des profils + QUIT GAME
# ===========================================================================
func _build_profile_menu() -> void:
	_profile_menu_layer = Control.new()
	_profile_menu_layer.name = "ProfileMenuLayer"
	_profile_menu_layer.mouse_filter = Control.MOUSE_FILTER_STOP
	_profile_menu_layer.visible = false
	add_child(_profile_menu_layer)
	_profile_menu_layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var dim := ColorRect.new()
	dim.name = "Dim"
	dim.color = Color(0.0, 0.0, 0.0, 0.28)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	dim.gui_input.connect(_on_profile_menu_dim_input)
	_profile_menu_layer.add_child(dim)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	_profile_menu_panel = PanelContainer.new()
	_profile_menu_panel.name = "ProfileMenuPanel"
	_profile_menu_panel.add_theme_stylebox_override("panel",
		_sb(Color(12.0 / 255.0, 9.0 / 255.0, 6.0 / 255.0, 0.97),
			Color(1.0, 0.54, 0.16, 0.55), 1, 8, 12.0, 10.0))
	_profile_menu_panel.custom_minimum_size = Vector2(292.0, 0.0)
	_profile_menu_layer.add_child(_profile_menu_panel)
	_profile_menu_panel.anchor_left = 1.0
	_profile_menu_panel.anchor_right = 1.0
	_profile_menu_panel.anchor_top = 0.0
	_profile_menu_panel.anchor_bottom = 0.0
	_profile_menu_panel.offset_left = -306.0
	_profile_menu_panel.offset_right = -14.0
	_profile_menu_panel.offset_top = 68.0
	_profile_menu_panel.offset_bottom = 68.0
	_profile_menu_panel.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_profile_menu_panel.grow_vertical = Control.GROW_DIRECTION_END

	var vb := VBoxContainer.new()
	vb.name = "List"
	vb.add_theme_constant_override("separation", 6)
	_profile_menu_panel.add_child(vb)
	_profile_menu_list = vb

	var head := HBoxContainer.new()
	head.add_theme_constant_override("separation", 8)
	vb.add_child(head)
	head.add_child(_tr_label("LOBBY_SUB_PROFILE_TITLE", 9, COL_ACCENT_LIGHT, _font_bold))
	_profile_menu_status = _label("", 8, COL_ACCENT_SOFT, _font_bold, HORIZONTAL_ALIGNMENT_RIGHT)
	_profile_menu_status.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_profile_menu_status.clip_text = true
	head.add_child(_profile_menu_status)
	_profile_menu_name = _label(ProfileStore.active_name(), 14, COL_TEXT, _font_black)
	_profile_menu_name.clip_text = true
	vb.add_child(_profile_menu_name)
	var sep := ColorRect.new()
	sep.color = COL_BORDER
	sep.custom_minimum_size = Vector2(0.0, 1.0)
	sep.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vb.add_child(sep)

	_profile_menu_dynamic = VBoxContainer.new()
	_profile_menu_dynamic.name = "Dynamic"
	_profile_menu_dynamic.add_theme_constant_override("separation", 5)
	vb.add_child(_profile_menu_dynamic)


func _refresh_profile_menu() -> void:
	if _profile_menu_dynamic == null:
		return
	for child in _profile_menu_dynamic.get_children():
		_profile_menu_dynamic.remove_child(child)
		child.queue_free()
	_profile_menu_buttons.clear()
	_profile_menu_name.text = ProfileStore.active_name()
	_profile_menu_status.text = tr("LOBBY_PROFILE_ACTIVE")
	# Liste des profils locaux (bascule immédiate).
	for entry_v in ProfileStore.profile_list():
		var entry: Dictionary = entry_v
		var pid := str(entry["id"])
		var pname := str(entry["name"])
		var active := pid == ProfileStore.active_id
		var pbtn := _button(pname + ("  ·  " + tr("LOBBY_PROFILE_ACTIVE") if active else ""),
			_on_profile_menu_select.bind(pid), Vector2(0.0, 32.0), 10)
		pbtn.name = "ProfileEntry_" + pid
		pbtn.alignment = HORIZONTAL_ALIGNMENT_LEFT
		pbtn.disabled = active
		pbtn.focus_mode = Control.FOCUS_NONE if active else Control.FOCUS_ALL
		if active:
			pbtn.add_theme_stylebox_override("disabled",
				_sb(Color(1.0, 0.54, 0.16, 0.14), COL_ACCENT, 1, 5, 10.0, 5.0))
			pbtn.add_theme_color_override("font_disabled_color", COL_ACCENT_SOFT)
		_profile_menu_dynamic.add_child(pbtn)
		if not active:
			_profile_menu_buttons.append(pbtn)
	var new_btn := _button(tr("LOBBY_PROFILE_NEW"), _on_profile_menu_new, Vector2(0.0, 32.0), 10)
	new_btn.name = "ProfileMenuNew"
	_profile_menu_dynamic.add_child(new_btn)
	_profile_menu_buttons.append(new_btn)
	var sep2 := ColorRect.new()
	sep2.color = COL_BORDER
	sep2.custom_minimum_size = Vector2(0.0, 1.0)
	sep2.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_profile_menu_dynamic.add_child(sep2)
	# QUIT GAME : quitte proprement le jeu après fondu.
	_quit_game_button = _button(tr("LOBBY_PROFILE_QUIT"), _on_quit_game, Vector2(0.0, 34.0), 10)
	_quit_game_button.name = "ProfileMenuQuit"
	_quit_game_button.add_theme_stylebox_override("normal",
		_sb(Color(0.42, 0.10, 0.08, 0.75), Color("#e2523f"), 1, 5, 12.0, 6.0))
	_quit_game_button.add_theme_stylebox_override("hover",
		_sb(Color("#c8352a"), Color("#ffd9b3"), 1, 5, 12.0, 6.0))
	_quit_game_button.add_theme_color_override("font_hover_color", Color.WHITE)
	_quit_game_button.add_theme_stylebox_override("focus",
		_focus_glow_sb(Color("#c8352a"), 5, 12.0, 6.0))
	_profile_menu_dynamic.add_child(_quit_game_button)
	_profile_menu_buttons.append(_quit_game_button)
	# Navigation manette verticale : premier ↔ chip profil, dernier ↔ premier.
	for i in range(_profile_menu_buttons.size()):
		var ctrl := _profile_menu_buttons[i] as Control
		if i == 0:
			ctrl.focus_neighbor_top = ctrl.get_path_to(_profile_button)
		else:
			ctrl.focus_neighbor_top = ctrl.get_path_to(_profile_menu_buttons[i - 1] as Control)
		if i == _profile_menu_buttons.size() - 1:
			ctrl.focus_neighbor_bottom = ctrl.get_path_to(_profile_menu_buttons[0] as Control)
		else:
			ctrl.focus_neighbor_bottom = ctrl.get_path_to(_profile_menu_buttons[i + 1] as Control)


func _toggle_profile_menu() -> void:
	if _profile_menu_open:
		_close_profile_menu()
	else:
		_open_profile_menu()


func _open_profile_menu() -> void:
	_refresh_profile_menu()
	if _profile_button != null and not _profile_menu_buttons.is_empty():
		var first_ctrl := _profile_menu_buttons[0] as Control
		_profile_button.focus_neighbor_bottom = _profile_button.get_path_to(first_ctrl)
	_profile_menu_open = true
	_profile_menu_layer.visible = true
	_fade_in_ctrl(_profile_menu_panel)
	if not _mouse_mode and not _profile_menu_buttons.is_empty():
		(_profile_menu_buttons[0] as Control).grab_focus.call_deferred()


func _close_profile_menu(restore_focus: bool = true) -> void:
	if not _profile_menu_open:
		return
	_profile_menu_open = false
	if _profile_menu_layer != null:
		_profile_menu_layer.visible = false
	if restore_focus and not _mouse_mode and _profile_button != null:
		_profile_button.grab_focus.call_deferred()


func _on_profile_menu_dim_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and (event as InputEventMouseButton).pressed \
			and (event as InputEventMouseButton).button_index == MOUSE_BUTTON_LEFT:
		_close_profile_menu()


func _on_profile_menu_select(pid: String) -> void:
	if ProfileStore.switch_profile(pid):
		_refresh_player_info()
		if _active_tab == "profile":
			_build_sub_tab("profile")
	_close_profile_menu()


func _on_profile_menu_new() -> void:
	var new_id := ProfileStore.create_profile("")
	if new_id != "" and ProfileStore.switch_profile(new_id):
		_refresh_player_info()
		if _active_tab == "profile":
			_build_sub_tab("profile")
	_close_profile_menu()


## Quitte le jeu depuis le menu Profil (fondu sortant puis arrêt propre).
func _on_quit_game() -> void:
	if _music != null:
		_music.stop()
	_close_profile_menu(false)
	await ScreenFade.fade_out()
	get_tree().quit()


func _build_profile_tab() -> void:
	var list := ProfileStore.profile_list()
	for entry_v in list:
		var entry: Dictionary = entry_v
		var pid := str(entry["id"])
		var pname := str(entry["name"])
		var active := pid == ProfileStore.active_id
		var row := _panel(Color(1.0, 0.54, 0.16, 0.10) if active else Color(1.0, 1.0, 1.0, 0.035),
			COL_ACCENT if active else Color(1.0, 1.0, 1.0, 0.10), 1, 7, 12.0, 8.0)
		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 10)
		row.add_child(hb)
		hb.add_child(_label(pname, 12, Color("#f5f8fb"), _font_bold))
		var sp := Control.new()
		sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		hb.add_child(sp)
		if active:
			hb.add_child(_label(tr("LOBBY_PROFILE_ACTIVE"), 9, COL_ACCENT_SOFT, _font_bold))
		var btn := _button(tr("LOBBY_PROFILE_ACTIVE") if active else "SELECT", _on_profile_selected.bind(pid),
			Vector2(108.0, 30.0), 9)
		btn.disabled = active
		btn.focus_mode = Control.FOCUS_NONE if active else Control.FOCUS_ALL
		hb.add_child(btn)
		_sub_content.add_child(row)
	var new_btn := _button(tr("LOBBY_PROFILE_NEW"), _on_profile_new, Vector2(210.0, 34.0), 10, true)
	new_btn.name = "NewProfileButton"
	_sub_content.add_child(new_btn)


func _build_challenges_tab() -> void:
	var card := _glass(16.0, 12.0)
	_sub_content.add_child(card)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 6)
	card.add_child(vb)
	vb.add_child(_label(tr("LOBBY_DAILY"), 10, COL_ACCENT_LIGHT, _font_bold))
	var kills := _stat_value("kills")
	var wins := _stat_value("wins")
	for line_v in [
		"%s — %d/10" % [tr("DAILY_1_NAME"), mini(kills, 10)],
		"%s — %d/1" % [tr("DAILY_2_NAME"), mini(wins, 1)],
		"%s — 0/1" % tr("DAILY_3_NAME"),
	]:
		vb.add_child(_label(str(line_v), 13, COL_TEXT, _font_semi))


func _on_profile_selected(pid: String) -> void:
	if ProfileStore.switch_profile(pid):
		_refresh_player_info()
		_build_sub_tab("profile")
		_sub_status_label.text = ProfileStore.active_name()


func _on_profile_new() -> void:
	var new_id := ProfileStore.create_profile("")
	if new_id == "":
		return
	ProfileStore.switch_profile(new_id)
	_refresh_player_info()
	_build_sub_tab("profile")
	_sub_status_label.text = str(TranslationServer.translate("LOBBY_PROFILE_CREATED")) % ProfileStore.active_name()


func _on_sub_back() -> void:
	_show_tab("play")
	if not _mouse_mode and _nav_buttons.has("play"):
		(_nav_buttons["play"] as Button).grab_focus.call_deferred()


func _on_settings_closed() -> void:
	_show_tab("play", false)
	if not _mouse_mode and _nav_buttons.has("settings"):
		(_nav_buttons["settings"] as Button).grab_focus.call_deferred()


func _on_language_changed() -> void:
	for entry_v in _i18n:
		var entry: Array = entry_v
		var ctrl := entry[0] as Control
		var key := str(entry[1])
		if ctrl != null and is_instance_valid(ctrl) and key != "":
			ctrl.set("text", tr(key))
	_refresh_player_info()
	_rebuild_daily_rows()
	_refresh_quest()
	_select_map(_maps_selected)
	_refresh_gamepad_badge()
	if _profile_menu_open:
		_refresh_profile_menu()


func _on_view_challenges() -> void:
	_show_tab("challenges")


func _on_team_pressed(team_id: String) -> void:
	if not _team_buttons.has(team_id):
		return
	_selected_team = team_id
	for id_v in _team_buttons:
		var id := str(id_v)
		var btn := _team_buttons[id_v] as Button
		if btn == null or btn.disabled:
			continue
		var active := id == team_id
		btn.add_theme_stylebox_override("normal",
			_sb(Color("#0a121c"), COL_ACCENT if active else Color(1.0, 1.0, 1.0, 0.16), 2, 8))


func _on_training_pressed() -> void:
	if _starting:
		return
	_starting = true
	if _training_button != null:
		_training_button.disabled = true
	ScreenFade.change_scene(LOADING_SCENE)
