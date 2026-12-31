class_name SettingsPanel
extends PanelContainer
## Panneau Paramètres — contrôles (sensibilité souris, sensibilité manette,
## zones mortes des sticks). Réutilisable : intégré à la pause de l'arène
## d'entraînement aujourd'hui, au menu principal plus tard. Toute modification
## est appliquée immédiatement (UserSettings) et enregistrée dans settings.cfg.
## Navigation : croix/stick pour passer d'une ligne à l'autre, gauche/droite
## pour régler, A / clic pour les boutons, B / Échap pour revenir (signal closed).

signal closed

const COL_TEXT := Color("#f4f1e8")
const COL_ACCENT := Color("#e6b87f")
const COL_MUTED := Color(0.85, 0.87, 0.90, 0.85)

var _sliders: Dictionary = {}
var _value_labels: Dictionary = {}
var _first_slider: HSlider
var _reset_button: Button
var _back_button: Button
var _refreshing := false


func _init() -> void:
	_build()


func _ready() -> void:
	_wire_focus()
	UserSettings.ensure_loaded()
	refresh()


## Affiche le panneau avec les valeurs à jour et donne le focus au premier curseur.
func open() -> void:
	refresh()
	visible = true
	if _first_slider != null and is_inside_tree():
		_first_slider.grab_focus.call_deferred()


## Recharge les curseurs et libellés depuis UserSettings (sans réécrire le fichier).
func refresh() -> void:
	_refreshing = true
	for key in _sliders:
		var slider := _sliders[key] as HSlider
		var value := UserSettings.get_control(key)
		slider.set_value_no_signal(value)
		var lbl := _value_labels[key] as Label
		if lbl != null:
			lbl.text = UserSettings.format_control(key, value)
	_refreshing = false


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
	custom_minimum_size = Vector2(760.0, 0.0)

	var box := VBoxContainer.new()
	box.name = "SettingsBox"
	box.add_theme_constant_override("separation", 12)
	add_child(box)

	var title := Label.new()
	title.name = "Title"
	title.text = "PARAMÈTRES"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 40)
	title.add_theme_color_override("font_color", COL_TEXT)
	title.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	title.add_theme_constant_override("outline_size", 8)
	box.add_child(title)

	var sub := Label.new()
	sub.name = "Subtitle"
	sub.text = "CONTRÔLES — SOURIS & MANETTE"
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.add_theme_font_size_override("font_size", 15)
	sub.add_theme_color_override("font_color", COL_ACCENT)
	box.add_child(sub)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0.0, 6.0)
	box.add_child(spacer)

	for def_v in UserSettings.CONTROLS:
		var def: Dictionary = def_v
		var key := str(def["key"])
		box.add_child(_build_row(def))

	var hint := Label.new()
	hint.name = "Hint"
	hint.text = "Croix / stick : choisir une ligne · Gauche / droite : régler · A / clic : bouton · B / Échap : retour"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint.add_theme_font_size_override("font_size", 12)
	hint.add_theme_color_override("font_color", COL_MUTED)
	box.add_child(hint)

	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0.0, 4.0)
	box.add_child(gap)

	var buttons := HBoxContainer.new()
	buttons.name = "Buttons"
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 18)
	box.add_child(buttons)

	_reset_button = _make_button("RÉINITIALISER", _on_reset_pressed, false)
	_reset_button.name = "ResetButton"
	buttons.add_child(_reset_button)

	_back_button = _make_button("RETOUR", _on_back_pressed, true)
	_back_button.name = "BackButton"
	buttons.add_child(_back_button)


func _build_row(def: Dictionary) -> HBoxContainer:
	var key := str(def["key"])
	var row := HBoxContainer.new()
	row.name = "Row_" + key
	row.add_theme_constant_override("separation", 14)

	var lbl := Label.new()
	lbl.text = str(def["label"])
	lbl.custom_minimum_size = Vector2(270.0, 0.0)
	lbl.add_theme_font_size_override("font_size", 16)
	lbl.add_theme_color_override("font_color", COL_TEXT)
	lbl.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	lbl.add_theme_constant_override("outline_size", 3)
	row.add_child(lbl)

	var slider := HSlider.new()
	slider.name = "Slider_" + key
	slider.min_value = float(def["min"])
	slider.max_value = float(def["max"])
	slider.step = float(def["step"])
	slider.value = float(def["default"])
	slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	slider.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	slider.custom_minimum_size = Vector2(220.0, 22.0)
	slider.focus_mode = Control.FOCUS_ALL
	slider.value_changed.connect(_on_slider_changed.bind(key))
	row.add_child(slider)

	var val := Label.new()
	val.name = "Value_" + key
	val.custom_minimum_size = Vector2(76.0, 0.0)
	val.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	val.add_theme_font_size_override("font_size", 18)
	val.add_theme_color_override("font_color", COL_ACCENT)
	val.text = UserSettings.format_control(key, float(def["default"]))
	row.add_child(val)

	_sliders[key] = slider
	_value_labels[key] = val
	if _first_slider == null:
		_first_slider = slider
	return row


func _make_button(text: String, callback: Callable, primary: bool) -> Button:
	var btn := Button.new()
	btn.text = text
	btn.custom_minimum_size = Vector2(230.0, 48.0)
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


## Navigation manette déterministe : curseurs de haut en bas puis boutons.
func _wire_focus() -> void:
	var keys: Array = _sliders.keys()
	for i in range(keys.size()):
		var slider := _sliders[keys[i]] as HSlider
		var above: Control = _back_button
		if i > 0:
			above = _sliders[keys[i - 1]] as Control
		var below: Control = _reset_button
		if i < keys.size() - 1:
			below = _sliders[keys[i + 1]] as Control
		slider.focus_neighbor_top = slider.get_path_to(above)
		slider.focus_neighbor_bottom = slider.get_path_to(below)
	if not keys.is_empty():
		var last_slider := _sliders[keys[keys.size() - 1]] as Control
		_reset_button.focus_neighbor_top = _reset_button.get_path_to(last_slider)
		_back_button.focus_neighbor_top = _back_button.get_path_to(last_slider)
	_reset_button.focus_neighbor_right = _reset_button.get_path_to(_back_button)
	_back_button.focus_neighbor_left = _back_button.get_path_to(_reset_button)


func _on_slider_changed(value: float, key: String) -> void:
	if _refreshing:
		return
	var applied := UserSettings.set_control(key, value)
	var lbl := _value_labels.get(key) as Label
	if lbl != null:
		lbl.text = UserSettings.format_control(key, applied)
	UserSettings.save_settings()


func _on_reset_pressed() -> void:
	UserSettings.reset_controls()
	UserSettings.save_settings()
	refresh()


func _on_back_pressed() -> void:
	closed.emit()
