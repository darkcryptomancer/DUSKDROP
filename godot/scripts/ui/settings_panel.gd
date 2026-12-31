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
var _scroll: ScrollContainer
var _subtitle: Label
var _title_label: Label
var _hint_label: Label
var _status_label: Label
var _status_text := ""
var _capturing := false
var _capture_action := ""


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
		var def := UserSettings.setting_def(_active_section, str(key))
		var choices: Array = def.get("choices", [])
		for i in range(choices.size()):
			if i < opt.item_count:
				opt.set_item_text(i, tr(str(choices[i])))
		opt.select(clampi(roundi(UserSettings.get_setting(_active_section, str(key))),
			0, maxi(opt.item_count - 1, 0)))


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
			opt.select(clampi(roundi(value), 0, maxi(opt.item_count - 1, 0)))
		var lbl := _value_labels.get(key) as Label
		if lbl != null:
			lbl.text = UserSettings.format_setting(_active_section, k, value)
	_refreshing = false
	_refresh_bindings()


## Change d'onglet ("controls", "display", "audio") et reconstruit ses lignes.
func _select_section(section: String) -> void:
	if section != "keybinds" and UserSettings.section_defs(section).is_empty():
		return
	_cancel_capture()
	_clear_status()
	_active_section = section
	_rebuild_rows()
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
	sb.content_margin_left = 34.0
	sb.content_margin_right = 34.0
	sb.content_margin_top = 26.0
	sb.content_margin_bottom = 26.0
	add_theme_stylebox_override("panel", sb)
	custom_minimum_size = Vector2(820.0, 0.0)

	var box := VBoxContainer.new()
	box.name = "SettingsBox"
	box.add_theme_constant_override("separation", 12)
	add_child(box)

	_title_label = Label.new()
	_title_label.name = "Title"
	_title_label.text = tr("SETTINGS_TITLE")
	_title_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_title_label.add_theme_font_size_override("font_size", 40)
	_title_label.add_theme_color_override("font_color", COL_TEXT)
	_title_label.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	_title_label.add_theme_constant_override("outline_size", 8)
	box.add_child(_title_label)

	_subtitle = Label.new()
	_subtitle.name = "Subtitle"
	_subtitle.text = tr("SETTINGS_SUB_CONTROLS")
	_subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_subtitle.add_theme_font_size_override("font_size", 15)
	_subtitle.add_theme_color_override("font_color", COL_ACCENT)
	box.add_child(_subtitle)

	_tab_box = HBoxContainer.new()
	_tab_box.name = "Tabs"
	_tab_box.alignment = BoxContainer.ALIGNMENT_CENTER
	_tab_box.add_theme_constant_override("separation", 14)
	box.add_child(_tab_box)
	for tab_v in SECTION_TABS:
		var tab: Dictionary = tab_v
		var tab_id := str(tab["id"])
		var tab_btn := _make_button(tr(str(tab["label"])), _on_tab_pressed.bind(tab_id), false, Vector2(190.0, 42.0))
		tab_btn.name = "Tab_" + tab_id
		_tab_buttons[tab_id] = tab_btn
		_tab_box.add_child(tab_btn)

	var gap_top := Control.new()
	gap_top.custom_minimum_size = Vector2(0.0, 4.0)
	box.add_child(gap_top)

	_scroll = ScrollContainer.new()
	_scroll.name = "RowsScroll"
	_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_scroll.follow_focus = true
	box.add_child(_scroll)

	_rows_box = VBoxContainer.new()
	_rows_box.name = "Rows"
	_rows_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_rows_box.add_theme_constant_override("separation", 10)
	_scroll.add_child(_rows_box)

	_status_label = Label.new()
	_status_label.name = "Status"
	_status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_status_label.add_theme_font_size_override("font_size", 13)
	_status_label.add_theme_color_override("font_color", COL_ACCENT)
	box.add_child(_status_label)

	_hint_label = Label.new()
	_hint_label.name = "Hint"
	_hint_label.text = tr("SETTINGS_HINT")
	_hint_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hint_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_hint_label.add_theme_font_size_override("font_size", 12)
	_hint_label.add_theme_color_override("font_color", COL_MUTED)
	box.add_child(_hint_label)

	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0.0, 4.0)
	box.add_child(gap)

	var buttons := HBoxContainer.new()
	buttons.name = "Buttons"
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 18)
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
	_scroll.scroll_vertical = 0
	if _active_section == "keybinds":
		_scroll.custom_minimum_size = Vector2(0.0, 336.0)
		for def_v in KeybindSettings.ACTIONS:
			_rows_box.add_child(_build_binding_row(def_v as Dictionary))
	else:
		for def_v in UserSettings.section_defs(_active_section):
			var def: Dictionary = def_v
			_rows_box.add_child(_build_row(def, _active_section))
		_scroll.custom_minimum_size = Vector2(0.0, _rows_box.get_combined_minimum_size().y + 4.0)


func _build_row(def: Dictionary, section: String) -> HBoxContainer:
	var key := str(def["key"])
	var row := HBoxContainer.new()
	row.name = "Row_" + key
	row.add_theme_constant_override("separation", 14)

	var lbl := Label.new()
	lbl.text = tr(str(def["label"]))
	lbl.custom_minimum_size = Vector2(270.0, 0.0)
	lbl.add_theme_font_size_override("font_size", 16)
	lbl.add_theme_color_override("font_color", COL_TEXT)
	lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	lbl.add_theme_constant_override("outline_size", 3)
	row.add_child(lbl)

	var is_choice := str(def.get("kind", "float")) == "choice"
	# Choix de langue : menu déroulant (OptionButton), pas un curseur.
	if is_choice and section == UserSettings.SECTION_GENERAL and key == "language":
		var opt := _make_dropdown(def, section, key)
		row.add_child(opt)
		_sliders[key] = opt
		_row_labels[key] = lbl
		_focus_rows.append(opt)
		if _first_slider == null:
			_first_slider = opt
		_last_row = opt
		return row
	var slider := HSlider.new()
	slider.name = "Slider_" + key
	if is_choice:
		var choices: Array = def.get("choices", [])
		slider.min_value = 0.0
		slider.max_value = float(maxi(choices.size() - 1, 0))
		slider.step = 1.0
	else:
		slider.min_value = float(def["min"])
		slider.max_value = float(def["max"])
		slider.step = float(def["step"])
	slider.value = float(def["default"])
	slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	slider.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	slider.custom_minimum_size = Vector2(220.0, 22.0)
	slider.focus_mode = Control.FOCUS_ALL
	slider.value_changed.connect(_on_slider_changed.bind(section, key))
	row.add_child(slider)

	var val := Label.new()
	val.name = "Value_" + key
	val.custom_minimum_size = Vector2(112.0, 0.0)
	val.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	val.add_theme_font_size_override("font_size", 18)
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
	return row


func _build_binding_row(def: Dictionary) -> HBoxContainer:
	var action := str(def["action"])
	var row := HBoxContainer.new()
	row.name = "Row_bind_" + action
	row.add_theme_constant_override("separation", 14)

	var lbl := Label.new()
	lbl.text = tr(str(def["label"]))
	lbl.custom_minimum_size = Vector2(270.0, 0.0)
	lbl.add_theme_font_size_override("font_size", 15)
	lbl.add_theme_color_override("font_color", COL_TEXT)
	lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	lbl.add_theme_constant_override("outline_size", 3)
	row.add_child(lbl)

	var btn := _make_button(KeybindSettings.binding_text(action),
		_on_bind_pressed.bind(action), false, Vector2(300.0, 38.0))
	btn.name = "Bind_" + action
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.add_theme_font_size_override("font_size", 15)
	row.add_child(btn)

	_row_labels[action] = lbl
	_bind_buttons[action] = btn
	_focus_rows.append(btn)
	if _first_slider == null:
		_first_slider = btn
	_last_row = btn
	return row


func _make_dropdown(def: Dictionary, section: String, key: String) -> OptionButton:
	var opt := OptionButton.new()
	opt.name = "Option_" + key
	var choices: Array = def.get("choices", [])
	for c in choices:
		opt.add_item(tr(str(c)))
	opt.select(clampi(roundi(UserSettings.get_setting(section, key)), 0, maxi(choices.size() - 1, 0)))
	opt.custom_minimum_size = Vector2(260.0, 40.0)
	opt.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	opt.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	opt.focus_mode = Control.FOCUS_ALL
	opt.add_theme_font_size_override("font_size", 17)

	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.08, 0.10, 0.13, 0.92)
	normal.border_color = COL_ACCENT
	normal.set_border_width_all(2)
	normal.set_corner_radius_all(4)
	normal.content_margin_left = 14.0
	normal.content_margin_right = 12.0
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


func _make_button(text: String, callback: Callable, primary: bool, min_size: Vector2 = Vector2(230.0, 48.0)) -> Button:
	var btn := Button.new()
	btn.text = text
	btn.custom_minimum_size = min_size
	btn.add_theme_font_size_override("font_size", 19 if primary else 17)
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
	_commit_setting(section, key, float(index))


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
		var idx := clampi(roundi(applied), 0, maxi(opt.item_count - 1, 0))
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
	if not _capturing or not visible:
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
