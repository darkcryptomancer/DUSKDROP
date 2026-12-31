class_name SettingsPanel
extends PanelContainer
## Panneau Paramètres — onglets CONTRÔLES, AFFICHAGE et AUDIO. Réutilisable :
## intégré à la pause de l'arène d'entraînement aujourd'hui, au menu principal
## plus tard. Toute modification est appliquée immédiatement (UserSettings +
## apply_display/apply_audio) et enregistrée dans settings.cfg.
## Navigation manette : croix/stick haut-bas pour les lignes, gauche/droite pour
## régler, haut depuis la 1re ligne pour la barre d'onglets (gauche/droite pour
## changer d'onglet, A pour l'ouvrir), bas jusqu'aux boutons (A valider),
## B / Échap pour revenir (signal closed géré par l'appelant ou la barre d'onglets).

signal closed
signal language_changed

const COL_TEXT := Color("#f4f1e8")
const COL_ACCENT := Color("#e6b87f")
const COL_MUTED := Color(0.85, 0.87, 0.90, 0.85)
## Libellés/sous-titres = clés de traduction (localization/strings.csv).
const SECTION_TABS := [
	{"id": "controls", "label": "SETTINGS_TAB_CONTROLS", "subtitle": "SETTINGS_SUB_CONTROLS"},
	{"id": "display", "label": "SETTINGS_TAB_DISPLAY", "subtitle": "SETTINGS_SUB_DISPLAY"},
	{"id": "audio", "label": "SETTINGS_TAB_AUDIO", "subtitle": "SETTINGS_SUB_AUDIO"},
	{"id": "general", "label": "SETTINGS_TAB_LANGUAGE", "subtitle": "SETTINGS_SUB_LANGUAGE"},
	{"id": "keybinds", "label": "SETTINGS_TAB_KEYBINDS", "subtitle": "SETTINGS_SUB_KEYBINDS"},
]

var _sliders: Dictionary = {}
var _value_labels: Dictionary = {}
var _row_labels: Dictionary = {}
var _bind_buttons: Dictionary = {}
var _focus_rows: Array = []
var _first_slider: Control
var _last_row: Control
var _reset_button: Button
var _back_button: Button
var _refreshing := false
var _active_section := "controls"
var _tab_buttons: Dictionary = {}
var _tab_box: HBoxContainer
var _rows_box: VBoxContainer
var _page_scroll: ScrollContainer
var _box: VBoxContainer
var _subtitle: Label
var _title_label: Label
var _hint_label: Label
var _status_label: Label
var _status_text := ""
var _capturing := false
var _capture_action := ""
var _fade_tween: Tween
## Gâchette LT (-1) / RT (+1) pour changer d'onglet du panneau (anti-répétition).
var _tab_axis_dir := 0


func _init() -> void:
	_build()


func _ready() -> void:
	UserSettings.ensure_loaded()
	refresh()
	_wire_focus()


## Affiche le panneau avec les valeurs à jour et donne le focus à la première ligne.
func open() -> void:
	_cancel_capture()
	_retranslate()
	refresh()
	visible = true
	# Apparition en fondu subtil.
	if _fade_tween != null and _fade_tween.is_valid():
		_fade_tween.kill()
	modulate.a = 0.0
	_fade_tween = create_tween()
	_fade_tween.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	_fade_tween.tween_property(self, "modulate:a", 1.0, 0.16)
	if _first_slider != null and is_inside_tree():
		_first_slider.grab_focus.call_deferred()


## Réapplique les libellés traduits (langue changée ou onglet reconstruit).
func _retranslate() -> void:
	if _title_label != null:
		_title_label.text = tr("SETTINGS_TITLE")
	if _hint_label != null:
		_hint_label.text = tr("SETTINGS_HINT")
	if _reset_button != null:
		_reset_button.text = tr("SETTINGS_RESET")
	if _back_button != null:
		_back_button.text = tr("SETTINGS_BACK")
	_update_tab_styles()
	_update_subtitle()
	for key in _row_labels:
		var lbl := _row_labels[key] as Label
		if lbl != null:
			var label_key := ""
			if _active_section == "keybinds":
				label_key = str(KeybindSettings.action_def(str(key)).get("label", ""))
			else:
				label_key = str(UserSettings.setting_def(_active_section, str(key)).get("label", ""))
			lbl.text = tr(label_key)
	_status_text = ""
	if _status_label != null:
		_status_label.text = ""
	_refresh_bindings()
	for key in _value_labels:
		var val := _value_labels[key] as Label
		if val != null:
			val.text = UserSettings.format_setting(_active_section, str(key),
				UserSettings.get_setting(_active_section, str(key)))
	for key in _sliders:
		var opt := _sliders[key] as OptionButton
		if opt == null:
			continue
		var key_s := str(key)
		var def := UserSettings.setting_def(_active_section, key_s)
		var choices: Array = def.get("choices", [])
		for i in range(choices.size()):
			if i < opt.item_count:
				opt.set_item_text(i, tr(str(choices[i])))
		if not def.is_empty():
			opt.select(_option_select_index(def, UserSettings.get_setting(_active_section, key_s)))


## Recharge les curseurs, menus déroulants et libellés de l'onglet actif.
func refresh() -> void:
	_refreshing = true
	for key in _sliders:
		var ctrl := _sliders[key] as Control
		var k := str(key)
		var value := UserSettings.get_setting(_active_section, k)
		if ctrl is HSlider:
			(ctrl as HSlider).set_value_no_signal(value)
		elif ctrl is OptionButton:
			var opt := ctrl as OptionButton
			var def := UserSettings.setting_def(_active_section, k)
			opt.select(_option_select_index(def, value))
		var lbl := _value_labels.get(key) as Label
		if lbl != null:
			lbl.text = UserSettings.format_setting(_active_section, k, value)
	_refreshing = false
	_refresh_bindings()


## Change d'onglet ("controls", "display", "audio") et reconstruit ses lignes.
## Change d'onglet du panneau avec LT (-1) / RT (+1), en bouclant.
func _cycle_section(dir: int) -> void:
	var ids: Array = []
	for tab_v in SECTION_TABS:
		ids.append(str((tab_v as Dictionary)["id"]))
	var idx := ids.find(_active_section)
	if idx < 0:
		idx = 0
	_select_section(str(ids[(idx + dir + ids.size()) % ids.size()]))


func _select_section(section: String) -> void:
	if section != "keybinds" and UserSettings.section_defs(section).is_empty():
		return
	_cancel_capture()
	_clear_status()
	_active_section = section
	_rebuild_rows()
	# Les lignes reconstruites naissent avec les valeurs par défaut : il faut
	# recharger les valeurs courantes (mémoire chargée depuis settings.cfg)
	# pour que curseurs/dropdowns affichent bien les réglages sauvegardés.
	refresh()
	_retranslate()
	if is_inside_tree():
		_wire_focus()
	_focus_first_row.call_deferred()


func _focus_first_row() -> void:
	if visible and _first_slider != null and is_inside_tree():
		_first_slider.grab_focus()


func _build() -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.05, 0.065, 0.085, 0.95)
	sb.border_color = COL_ACCENT
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(6)
	sb.content_margin_left = 28.0
	sb.content_margin_right = 28.0
	sb.content_margin_top = 20.0
	sb.content_margin_bottom = 20.0
	add_theme_stylebox_override("panel", sb)
	custom_minimum_size = Vector2(800.0, 0.0)

	# Scroll « normal » de toute la page Paramètres (titre, onglets, lignes, boutons) :
	# la hauteur du panneau s'adapte au contenu jusqu'à 640 px, puis c'est la page
	# entière qui défile (plus de petite zone de scroll limitée aux lignes).
	_page_scroll = ScrollContainer.new()
	_page_scroll.name = "PageScroll"
	_page_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_page_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	_page_scroll.follow_focus = true
	_page_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_page_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_page_scroll.resized.connect(_update_page_scroll_mode)
	add_child(_page_scroll)

	var box := VBoxContainer.new()
	box.name = "SettingsBox"
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation", 8)
	_page_scroll.add_child(box)
	_box = box

	_title_label = Label.new()
	_title_label.name = "Title"
	_title_label.text = tr("SETTINGS_TITLE")
	_title_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_title_label.add_theme_font_size_override("font_size", 26)
	_title_label.add_theme_color_override("font_color", COL_TEXT)
	_title_label.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	_title_label.add_theme_constant_override("outline_size", 6)
	box.add_child(_title_label)

	_subtitle = Label.new()
	_subtitle.name = "Subtitle"
	_subtitle.text = tr("SETTINGS_SUB_CONTROLS")
	_subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_subtitle.add_theme_font_size_override("font_size", 11)
	_subtitle.add_theme_color_override("font_color", COL_ACCENT)
	box.add_child(_subtitle)

	_tab_box = HBoxContainer.new()
	_tab_box.name = "Tabs"
	_tab_box.alignment = BoxContainer.ALIGNMENT_CENTER
	_tab_box.add_theme_constant_override("separation", 8)
	box.add_child(_tab_box)
	for tab_v in SECTION_TABS:
		var tab: Dictionary = tab_v
		var tab_id := str(tab["id"])
		var tab_btn := _make_button(tr(str(tab["label"])), _on_tab_pressed.bind(tab_id), false, Vector2(150.0, 34.0), 11)
		tab_btn.name = "Tab_" + tab_id
		_tab_buttons[tab_id] = tab_btn
		_tab_box.add_child(tab_btn)

	var gap_top := Control.new()
	gap_top.custom_minimum_size = Vector2(0.0, 2.0)
	box.add_child(gap_top)

	_rows_box = VBoxContainer.new()
	_rows_box.name = "Rows"
	_rows_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_rows_box.add_theme_constant_override("separation", 8)
	box.add_child(_rows_box)

	_status_label = Label.new()
	_status_label.name = "Status"
	_status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_status_label.add_theme_font_size_override("font_size", 10)
	_status_label.add_theme_color_override("font_color", COL_ACCENT)
	box.add_child(_status_label)

	_hint_label = Label.new()
	_hint_label.name = "Hint"
	_hint_label.text = tr("SETTINGS_HINT")
	_hint_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hint_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_hint_label.add_theme_font_size_override("font_size", 10)
	_hint_label.add_theme_color_override("font_color", COL_MUTED)
	box.add_child(_hint_label)

	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0.0, 2.0)
	box.add_child(gap)

	var buttons := HBoxContainer.new()
	buttons.name = "Buttons"
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 12)
	box.add_child(buttons)

	_reset_button = _make_button(tr("SETTINGS_RESET"), _on_reset_pressed, false)
	_reset_button.name = "ResetButton"
	buttons.add_child(_reset_button)

	_back_button = _make_button(tr("SETTINGS_BACK"), _on_back_pressed, true)
	_back_button.name = "BackButton"
	buttons.add_child(_back_button)

	_rebuild_rows()
	_update_subtitle()
	_update_tab_styles()


func _rebuild_rows() -> void:
	for child in _rows_box.get_children():
		_rows_box.remove_child(child)
		child.queue_free()
	_sliders.clear()
	_value_labels.clear()
	_row_labels.clear()
	_bind_buttons.clear()
	_focus_rows.clear()
	_first_slider = null
	_last_row = null
	if _active_section == "keybinds":
		for def_v in KeybindSettings.ACTIONS:
			_rows_box.add_child(_build_binding_row(def_v as Dictionary))
	else:
		for def_v in UserSettings.section_defs(_active_section):
			var def: Dictionary = def_v
			_rows_box.add_child(_build_row(def, _active_section))
	_update_page_layout.call_deferred()


## Ajuste la hauteur du panneau au contenu (420–640 px) et remet le scroll en haut.
func _update_page_layout() -> void:
	if _box == null or _page_scroll == null:
		return
	# Hauteur = lignes de l'onglet + chrome fixe (titre, sous-titre, onglets, aide,
	# boutons, marges), plafonnée à 560 px pour que la page entière défile au-delà.
	var rows_h := _rows_box.get_combined_minimum_size().y
	custom_minimum_size.y = clampf(rows_h + 262.0, 360.0, 560.0)
	_page_scroll.scroll_vertical = 0
	_schedule_page_scroll_mode()


## Masque la barre de défilement si le contenu dépasse de quelques pixels
## seulement (évite un ascenseur parasite dans les Paramètres).
func _schedule_page_scroll_mode() -> void:
	_update_page_scroll_mode.call_deferred()
	await get_tree().process_frame
	await get_tree().process_frame
	if is_inside_tree() and _page_scroll != null:
		_update_page_scroll_mode()


func _update_page_scroll_mode() -> void:
	if _page_scroll == null or _box == null:
		return
	var view_h := _page_scroll.size.y
	if view_h <= 1.0:
		return
	var overflow := _box.get_combined_minimum_size().y - view_h
	if overflow <= 24.0:
		# Barre masquée mais scroll conservé (DISABLED ferait grandir le panneau
		# à la taille du contenu dans le menu pause de l'arène).
		if _page_scroll.vertical_scroll_mode != ScrollContainer.SCROLL_MODE_SHOW_NEVER:
			_page_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
			_page_scroll.scroll_vertical = 0
	else:
		if _page_scroll.vertical_scroll_mode != ScrollContainer.SCROLL_MODE_AUTO:
			_page_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO


func _build_row(def: Dictionary, section: String) -> PanelContainer:
	var key := str(def["key"])
	var row := HBoxContainer.new()
	row.name = "Row_" + key
	row.add_theme_constant_override("separation", 14)

	var lbl := Label.new()
	lbl.text = tr(str(def["label"]))
	lbl.custom_minimum_size = Vector2(220.0, 0.0)
	lbl.add_theme_font_size_override("font_size", 12)
	lbl.add_theme_color_override("font_color", COL_TEXT)
	lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	lbl.add_theme_constant_override("outline_size", 3)
	row.add_child(lbl)

	# Tous les réglages à choix/presets (qualité d'affichage, mode fenêtre,
	# résolution, MSAA, anisotrope, ombres, textures, accélération matérielle,
	# VSync, filtre daltonien, mute, langue) sont des menus déroulants, pas des
	# curseurs. Seuls les réglages continus (sensibilités, zones mortes, échelle
	# 3D/distance d'ombres en paliers, volumes) restent des curseurs.
	var is_dropdown := UserSettings.is_dropdown(section, key)
	if is_dropdown:
		var opt := _make_dropdown(def, section, key)
		row.add_child(opt)
		var opt_val: Label = null
		if not (section == UserSettings.SECTION_GENERAL and key == "language"):
			opt_val = Label.new()
			opt_val.name = "Value_" + key
			opt_val.custom_minimum_size = Vector2(96.0, 0.0)
			opt_val.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
			opt_val.add_theme_font_size_override("font_size", 13)
			opt_val.add_theme_color_override("font_color", COL_ACCENT)
			opt_val.text = UserSettings.format_setting(section, key, UserSettings.get_setting(section, key))
			row.add_child(opt_val)
			_value_labels[key] = opt_val
		_sliders[key] = opt
		_row_labels[key] = lbl
		_focus_rows.append(opt)
		if _first_slider == null:
			_first_slider = opt
		_last_row = opt
		return _wrap_focus_row(row, opt, key)
	var slider := HSlider.new()
	slider.name = "Slider_" + key
	slider.min_value = float(def["min"])
	slider.max_value = float(def["max"])
	slider.step = float(def["step"])
	slider.value = float(def["default"])
	slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	slider.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	slider.custom_minimum_size = Vector2(220.0, 18.0)
	slider.focus_mode = Control.FOCUS_ALL
	slider.value_changed.connect(_on_slider_changed.bind(section, key))
	row.add_child(slider)

	var val := Label.new()
	val.name = "Value_" + key
	val.custom_minimum_size = Vector2(96.0, 0.0)
	val.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	val.add_theme_font_size_override("font_size", 13)
	val.add_theme_color_override("font_color", COL_ACCENT)
	val.text = UserSettings.format_setting(section, key, UserSettings.get_setting(section, key))
	row.add_child(val)

	_sliders[key] = slider
	_value_labels[key] = val
	_row_labels[key] = lbl
	_focus_rows.append(slider)
	if _first_slider == null:
		_first_slider = slider
	_last_row = slider
	return _wrap_focus_row(row, slider, key)


func _build_binding_row(def: Dictionary) -> PanelContainer:
	var action := str(def["action"])
	var row := HBoxContainer.new()
	row.name = "Row_bind_" + action
	row.add_theme_constant_override("separation", 14)

	var lbl := Label.new()
	lbl.text = tr(str(def["label"]))
	lbl.custom_minimum_size = Vector2(220.0, 0.0)
	lbl.add_theme_font_size_override("font_size", 12)
	lbl.add_theme_color_override("font_color", COL_TEXT)
	lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	lbl.add_theme_constant_override("outline_size", 3)
	row.add_child(lbl)

	var btn := _make_button(KeybindSettings.binding_text(action),
		_on_bind_pressed.bind(action), false, Vector2(280.0, 32.0), 12)
	btn.name = "Bind_" + action
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.add_theme_font_size_override("font_size", 12)
	row.add_child(btn)

	_row_labels[action] = lbl
	_bind_buttons[action] = btn
	_focus_rows.append(btn)
	if _first_slider == null:
		_first_slider = btn
	_last_row = btn
	return _wrap_focus_row(row, btn, "bind_" + action)


## Enveloppe une ligne dans un panneau dont le contour s'illumine quand le
## contrôle de la ligne a le focus (focus manette/clavier bien visible).
func _wrap_focus_row(row: HBoxContainer, ctrl: Control, key: String) -> PanelContainer:
	row.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var wrap := PanelContainer.new()
	wrap.name = "RowWrap_" + key
	_style_row_focus(wrap, false)
	wrap.add_child(row)
	if ctrl != null:
		ctrl.focus_entered.connect(_style_row_focus.bind(wrap, true))
		ctrl.focus_exited.connect(_style_row_focus.bind(wrap, false))
	return wrap


func _style_row_focus(wrap: PanelContainer, focused: bool) -> void:
	if wrap == null or not is_instance_valid(wrap):
		return
	var sb := StyleBoxFlat.new()
	sb.set_corner_radius_all(6)
	sb.content_margin_left = 6.0
	sb.content_margin_right = 6.0
	sb.content_margin_top = 4.0
	sb.content_margin_bottom = 4.0
	sb.anti_aliasing = true
	if focused:
		sb.bg_color = Color(1.0, 0.54, 0.16, 0.16)
		sb.border_color = Color("#ffd9b3")
		sb.set_border_width_all(2)
		sb.shadow_color = Color(1.0, 0.54, 0.16, 0.45)
		sb.shadow_size = 8
	else:
		sb.bg_color = Color(1.0, 1.0, 1.0, 0.015)
		sb.border_color = Color(1.0, 1.0, 1.0, 0.05)
		sb.set_border_width_all(1)
	wrap.add_theme_stylebox_override("panel", sb)


## Index d'option sélectionné pour un réglage (choice = index, preset = valeur
## réelle la plus proche).
func _option_select_index(def: Dictionary, value: float) -> int:
	var kind := str(def.get("kind", "float"))
	if kind == "preset":
		return UserSettings.preset_index(def, value)
	var choices: Array = def.get("choices", [])
	return clampi(roundi(value), 0, maxi(choices.size() - 1, 0))


## Valeur réelle d'une option sélectionnée (choice → index, preset → valeur).
func _option_value_at(def: Dictionary, index: int) -> float:
	var kind := str(def.get("kind", "float"))
	if kind == "preset":
		var vals: Array = def.get("values", [])
		if not vals.is_empty():
			return float(vals[clampi(index, 0, vals.size() - 1)])
		return float(def.get("default", 0.0))
	return float(index)


func _make_dropdown(def: Dictionary, section: String, key: String) -> OptionButton:
	var opt := OptionButton.new()
	opt.name = "Option_" + key
	var choices: Array = def.get("choices", [])
	for c in choices:
		opt.add_item(tr(str(c)))
	opt.select(_option_select_index(def, UserSettings.get_setting(section, key)))
	opt.custom_minimum_size = Vector2(220.0, 34.0)
	opt.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	opt.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	opt.focus_mode = Control.FOCUS_ALL
	opt.add_theme_font_size_override("font_size", 12)

	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.08, 0.10, 0.13, 0.92)
	normal.border_color = COL_ACCENT
	normal.set_border_width_all(2)
	normal.set_corner_radius_all(4)
	normal.content_margin_left = 10.0
	normal.content_margin_right = 8.0
	var hover := normal.duplicate() as StyleBoxFlat
	hover.bg_color = COL_ACCENT
	var pressed := normal.duplicate() as StyleBoxFlat
	pressed.bg_color = Color("#c99a5c")
	opt.add_theme_stylebox_override("normal", normal)
	opt.add_theme_stylebox_override("hover", hover)
	opt.add_theme_stylebox_override("pressed", pressed)
	opt.add_theme_stylebox_override("focus", hover)
	opt.add_theme_color_override("font_color", COL_TEXT)
	opt.add_theme_color_override("font_hover_color", Color("#14161a"))
	opt.add_theme_color_override("font_pressed_color", Color("#14161a"))
	opt.add_theme_color_override("font_focus_color", Color("#14161a"))
	opt.item_selected.connect(_on_option_selected.bind(section, key))
	return opt


func _make_button(text: String, callback: Callable, primary: bool, min_size: Vector2 = Vector2(190.0, 38.0), font_size: int = 0) -> Button:
	var btn := Button.new()
	btn.text = text
	btn.custom_minimum_size = min_size
	btn.add_theme_font_size_override("font_size", font_size if font_size > 0 else (13 if primary else 12))
	btn.add_theme_color_override("font_color", COL_TEXT)
	btn.add_theme_color_override("font_hover_color", Color("#14161a"))
	btn.add_theme_color_override("font_pressed_color", Color("#14161a"))
	btn.add_theme_color_override("font_focus_color", Color("#14161a"))

	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.08, 0.10, 0.13, 0.92)
	normal.border_color = COL_ACCENT
	normal.set_border_width_all(2)
	normal.set_corner_radius_all(4)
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


func _update_subtitle() -> void:
	for tab_v in SECTION_TABS:
		var tab: Dictionary = tab_v
		if str(tab["id"]) == _active_section:
			_subtitle.text = tr(str(tab["subtitle"]))
			return


func _update_tab_styles() -> void:
	for tab_v in SECTION_TABS:
		var tab: Dictionary = tab_v
		var tab_id := str(tab["id"])
		var btn := _tab_buttons.get(tab_id) as Button
		if btn == null:
			continue
		btn.text = tr(str(tab["label"]))
		var active := tab_id == _active_section
		var normal := StyleBoxFlat.new()
		normal.bg_color = COL_ACCENT if active else Color(0.08, 0.10, 0.13, 0.92)
		normal.border_color = COL_ACCENT
		normal.set_border_width_all(2)
		normal.set_corner_radius_all(4)
		var hover := normal.duplicate() as StyleBoxFlat
		hover.bg_color = Color("#f0c890") if active else COL_ACCENT
		var pressed := normal.duplicate() as StyleBoxFlat
		pressed.bg_color = Color("#c99a5c")
		btn.add_theme_stylebox_override("normal", normal)
		btn.add_theme_stylebox_override("hover", hover)
		btn.add_theme_stylebox_override("pressed", pressed)
		btn.add_theme_stylebox_override("focus", hover)
		btn.add_theme_color_override("font_color", Color("#14161a") if active else COL_TEXT)


## Navigation manette déterministe : onglets → lignes de l'onglet actif → boutons.
func _wire_focus() -> void:
	var tab_list: Array = []
	for tab_v in SECTION_TABS:
		tab_list.append(_tab_buttons[str(tab_v["id"])])
	var tab_count := tab_list.size()
	for i in range(tab_count):
		var tab_btn := tab_list[i] as Button
		tab_btn.focus_neighbor_left = tab_btn.get_path_to(tab_list[(i - 1 + tab_count) % tab_count])
		tab_btn.focus_neighbor_right = tab_btn.get_path_to(tab_list[(i + 1) % tab_count])
		tab_btn.focus_neighbor_bottom = tab_btn.get_path_to(_first_slider if _first_slider != null else _reset_button)
		tab_btn.focus_neighbor_top = tab_btn.get_path_to(_last_row if _last_row != null else _reset_button)
	var count := _focus_rows.size()
	for i in range(count):
		var row_ctrl := _focus_rows[i] as Control
		var above: Control = _reset_button
		if i > 0:
			above = _focus_rows[i - 1] as Control
		elif _tab_buttons.has(_active_section):
			above = _tab_buttons[_active_section] as Control
		var below: Control = _reset_button
		if i < count - 1:
			below = _focus_rows[i + 1] as Control
		row_ctrl.focus_neighbor_top = row_ctrl.get_path_to(above)
		row_ctrl.focus_neighbor_bottom = row_ctrl.get_path_to(below)
	if count > 0:
		var last_ctrl := _focus_rows[count - 1] as Control
		_reset_button.focus_neighbor_top = _reset_button.get_path_to(last_ctrl)
		_back_button.focus_neighbor_top = _back_button.get_path_to(last_ctrl)
	_reset_button.focus_neighbor_right = _reset_button.get_path_to(_back_button)
	_reset_button.focus_neighbor_left = _reset_button.get_path_to(_back_button)
	_back_button.focus_neighbor_left = _back_button.get_path_to(_reset_button)
	_back_button.focus_neighbor_right = _back_button.get_path_to(_reset_button)


func _on_tab_pressed(section: String) -> void:
	_select_section(section)


func _on_slider_changed(value: float, section: String, key: String) -> void:
	if _refreshing:
		return
	_commit_setting(section, key, value)


func _on_option_selected(index: int, section: String, key: String) -> void:
	if _refreshing:
		return
	var def := UserSettings.setting_def(section, key)
	_commit_setting(section, key, _option_value_at(def, index))


## Applique une valeur de ligne (curseur ou menu déroulant), met à jour l'UI,
## les réglages en direct et le fichier.
func _commit_setting(section: String, key: String, value: float) -> void:
	var applied := UserSettings.set_setting(section, key, value)
	var ctrl := _sliders.get(key) as Control
	if ctrl is HSlider:
		var slider := ctrl as HSlider
		if absf(slider.value - applied) > 1e-5:
			slider.set_value_no_signal(applied)
	elif ctrl is OptionButton:
		var opt := ctrl as OptionButton
		var def := UserSettings.setting_def(section, key)
		var idx := _option_select_index(def, applied)
		if opt.selected != idx:
			opt.select(idx)
	var lbl := _value_labels.get(key) as Label
	if lbl != null:
		lbl.text = UserSettings.format_setting(section, key, applied)
	if section == UserSettings.SECTION_DISPLAY:
		UserSettings.apply_display()
	elif section == UserSettings.SECTION_AUDIO:
		UserSettings.apply_audio()
	elif section == UserSettings.SECTION_GENERAL:
		UserSettings.apply_language()
		_retranslate()
		language_changed.emit()
	UserSettings.save_settings()


func _on_reset_pressed() -> void:
	_cancel_capture()
	_clear_status()
	UserSettings.reset_all()
	KeybindSettings.reset_defaults()
	UserSettings.apply_display()
	UserSettings.apply_audio()
	UserSettings.apply_language()
	UserSettings.save_settings()
	_retranslate()
	refresh()
	language_changed.emit()


func _on_back_pressed() -> void:
	_cancel_capture()
	# Sécurité : les changements sont déjà enregistrés à chaque modification,
	# on réécrit le fichier à la fermeture pour garantir la persistance.
	UserSettings.save_settings()
	closed.emit()


# ===========================================================================
# Capture clavier / souris / manette (onglet TOUCHES)
# ===========================================================================
func _on_bind_pressed(action: String) -> void:
	if _capturing and _capture_action == action:
		_cancel_capture()
		return
	_capturing = true
	_capture_action = action
	_set_status("SETTINGS_CAPTURE_HINT")
	_refresh_bindings()


func _refresh_bindings() -> void:
	for action_v in _bind_buttons:
		var action := str(action_v)
		var btn := _bind_buttons[action_v] as Button
		if btn == null:
			continue
		if _capturing and action == _capture_action:
			btn.text = tr("SETTINGS_PRESS_KEY")
		else:
			btn.text = KeybindSettings.binding_text(action)


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree():
		_tab_axis_dir = 0
		return
	if not _capturing:
		# LT / RT : changement d'onglet du panneau Paramètres (même seuil bas
		# que le lobby, hystérésis anti-répétition).
		if event is InputEventJoypadMotion:
			var tm := event as InputEventJoypadMotion
			if tm.axis == JOY_AXIS_TRIGGER_LEFT or tm.axis == JOY_AXIS_TRIGGER_RIGHT:
				var tab_dir := 1 if tm.axis == JOY_AXIS_TRIGGER_RIGHT else -1
				if tm.axis_value >= 0.2:
					if _tab_axis_dir == 0:
						_tab_axis_dir = tab_dir
						_cycle_section(tab_dir)
						get_viewport().set_input_as_handled()
				elif _tab_axis_dir == tab_dir or tm.axis_value < 0.1:
					_tab_axis_dir = 0
		return
	if event is InputEventKey:
		var k := event as InputEventKey
		if not k.pressed or k.echo:
			return
		get_viewport().set_input_as_handled()
		if k.is_action_pressed("ui_cancel") or int(k.physical_keycode) == KEY_ESCAPE:
			_cancel_capture()
			return
		_attempt_bind("kb", event)
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if not mb.pressed:
			return
		get_viewport().set_input_as_handled()
		_attempt_bind("kb", event)
	elif event is InputEventJoypadButton:
		var jb := event as InputEventJoypadButton
		if not jb.pressed:
			return
		get_viewport().set_input_as_handled()
		if int(jb.button_index) == JOY_BUTTON_B:
			_cancel_capture()
			return
		_attempt_bind("pad", event)
	elif event is InputEventJoypadMotion:
		var jm := event as InputEventJoypadMotion
		if absf(jm.axis_value) < 0.5:
			return
		get_viewport().set_input_as_handled()
		_attempt_bind("pad", event)


func _attempt_bind(family: String, event: InputEvent) -> void:
	var action := _capture_action
	var res := KeybindSettings.try_bind(action, family, event)
	_end_capture()
	if bool(res.get("ok", false)):
		UserSettings.save_settings()
		_set_status("SETTINGS_BOUND_OK", KeybindSettings.event_label(res.get("desc", {}) as Dictionary))
		return
	var err := str(res.get("error", ""))
	if err == "conflict":
		var other := str(res.get("conflict", ""))
		var other_label := tr(str(KeybindSettings.action_def(other).get("label", "")))
		_set_status("SETTINGS_CONFLICT", other_label)
	elif err == "unsupported":
		_set_status("SETTINGS_SLOT_UNSUPPORTED",
			tr("SETTINGS_SLOT_KB" if family == "kb" else "SETTINGS_SLOT_PAD"))
	else:
		_clear_status()


func _end_capture() -> void:
	_capturing = false
	_capture_action = ""
	_refresh_bindings()


func _cancel_capture() -> void:
	if _capturing:
		_capturing = false
		_capture_action = ""
		_refresh_bindings()
	_clear_status()


func _set_status(key: String, arg: String = "") -> void:
	_status_text = tr(key)
	if arg != "":
		_status_text = _status_text % arg
	if _status_label != null:
		_status_label.text = _status_text


func _clear_status() -> void:
	_status_text = ""
	if _status_label != null:
		_status_label.text = ""
