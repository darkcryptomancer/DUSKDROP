class_name TrainingShop
extends CanvasLayer
## Boutique d'entraînement : ouverte près d'un comptoir (F / Y), elle permet
## de choisir l'arme principale (slot 1) et secondaire (slot 2) du loadout
## pour les essayer immédiatement, et d'activer les munitions infinies.

signal weapon_selected(id: String)
signal lethal_selected(id: String)
signal tactical_selected(id: String)
signal infinite_toggled(enabled: bool)
signal silencer_toggled(enabled: bool)
signal closed()

const COL_BG := Color(10.0 / 255.0, 14.0 / 255.0, 19.0 / 255.0, 0.95)
const COL_CARD := Color(14.0 / 255.0, 18.0 / 255.0, 24.0 / 255.0, 0.97)
const COL_BORDER := Color(1.0, 1.0, 1.0, 0.16)
const COL_TEXT := Color("#eef3f8")
const COL_MUTED := Color("#98a6b5")
const COL_GOLD := Color("#e5a93c")
const COL_OK := Color("#7ee787")

var player: Player = null
var _root: Control
var _card: PanelContainer
var _primary_grid: GridContainer
var _secondary_list: VBoxContainer
var _weapon_buttons: Dictionary = {}
var _equip_buttons: Dictionary = {}
var _equip_label: Label
var _slot_labels: Dictionary = {}
var _infinite_btn: Button
var _silencer_btn: Button
var _subtitle: Label
var _title_label: Label
var _hint_label: Label
var _close_btn: Button
var _font_bold: Font
var _font_semi: Font
var _font_regular: Font


func _ready() -> void:
	layer = 25
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	_font_bold = _make_font(800)
	_font_semi = _make_font(600)
	_font_regular = _make_font(400)
	_build_ui()


func _make_font(weight: int) -> SystemFont:
	var f := SystemFont.new()
	f.font_names = PackedStringArray([
		"Segoe UI", "Segoe UI Symbol", "Segoe UI Emoji", "Noto Sans", "Arial", "sans-serif",
	])
	f.font_weight = weight
	f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	return f


func _style(bg: Color, border: Color, bw: int, radius: int, mh: float, mv: float) -> StyleBoxFlat:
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


func _label(text: String, fsize: int, col: Color, font: Font,
		align: int = HORIZONTAL_ALIGNMENT_LEFT) -> Label:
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
	_root = Control.new()
	_root.name = "ShopRoot"
	_root.mouse_filter = Control.MOUSE_FILTER_STOP
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_root)

	var dim := ColorRect.new()
	dim.color = Color(0.015, 0.02, 0.03, 0.74)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	_root.add_child(dim)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var center := CenterContainer.new()
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(center)
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	_card = PanelContainer.new()
	_card.name = "ShopCard"
	var sb := StyleBoxFlat.new()
	sb.bg_color = COL_CARD
	sb.border_color = Color(COL_GOLD.r, COL_GOLD.g, COL_GOLD.b, 0.55)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(10)
	sb.content_margin_left = 26.0
	sb.content_margin_right = 26.0
	sb.content_margin_top = 20.0
	sb.content_margin_bottom = 18.0
	sb.shadow_color = Color(0.0, 0.0, 0.0, 0.6)
	sb.shadow_size = 26
	sb.anti_aliasing = true
	_card.add_theme_stylebox_override("panel", sb)
	_card.custom_minimum_size = Vector2(1080.0, 0.0)
	center.add_child(_card)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	_card.add_child(box)

	# En-tête : titre + sous-titre + bouton munitions infinies
	var header := HBoxContainer.new()
	header.add_theme_constant_override("separation", 18)
	box.add_child(header)
	var title_box := VBoxContainer.new()
	title_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_box.add_theme_constant_override("separation", 2)
	header.add_child(title_box)
	_title_label = _label(tr("SHOP_TITLE"), 26, COL_GOLD, _font_bold)
	title_box.add_child(_title_label)
	_subtitle = _label(tr("SHOP_SUBTITLE"), 13, COL_MUTED, _font_regular)
	title_box.add_child(_subtitle)

	_infinite_btn = Button.new()
	_infinite_btn.name = "InfiniteAmmoButton"
	_infinite_btn.toggle_mode = true
	_infinite_btn.focus_mode = Control.FOCUS_ALL
	_infinite_btn.custom_minimum_size = Vector2(250.0, 44.0)
	_infinite_btn.add_theme_font_override("font", _font_bold)
	_infinite_btn.add_theme_font_size_override("font_size", 13)
	_infinite_btn.add_theme_color_override("font_color", COL_TEXT)
	_infinite_btn.add_theme_color_override("font_pressed_color", Color("#0f1c12"))
	_infinite_btn.add_theme_color_override("font_focus_color", COL_TEXT)
	_infinite_btn.add_theme_stylebox_override("normal", _style(Color(1.0, 1.0, 1.0, 0.06), COL_BORDER, 1, 5, 14, 8))
	_infinite_btn.add_theme_stylebox_override("hover", _style(Color(1.0, 1.0, 1.0, 0.12), COL_GOLD, 1, 5, 14, 8))
	_infinite_btn.add_theme_stylebox_override("focus", _style(Color(1.0, 1.0, 1.0, 0.10), COL_GOLD, 2, 5, 14, 8))
	_infinite_btn.add_theme_stylebox_override("pressed", _style(Color(COL_OK.r, COL_OK.g, COL_OK.b, 0.85), COL_OK, 1, 5, 14, 8))
	_infinite_btn.toggled.connect(_on_infinite_toggled)
	header.add_child(_infinite_btn)

	# Bouton SILENCIEUX : remplace les sons de tir par les versions silencieuses
	# (assaut / PM / sniper / pistolet / fusil à pompe) — pour les tester en jeu.
	_silencer_btn = Button.new()
	_silencer_btn.name = "SilencerButton"
	_silencer_btn.toggle_mode = true
	_silencer_btn.focus_mode = Control.FOCUS_ALL
	_silencer_btn.custom_minimum_size = Vector2(200.0, 44.0)
	_silencer_btn.add_theme_font_override("font", _font_bold)
	_silencer_btn.add_theme_font_size_override("font_size", 13)
	_silencer_btn.add_theme_color_override("font_color", COL_TEXT)
	_silencer_btn.add_theme_color_override("font_pressed_color", Color("#0f1c12"))
	_silencer_btn.add_theme_color_override("font_focus_color", COL_TEXT)
	_silencer_btn.add_theme_stylebox_override("normal", _style(Color(1.0, 1.0, 1.0, 0.06), COL_BORDER, 1, 5, 14, 8))
	_silencer_btn.add_theme_stylebox_override("hover", _style(Color(1.0, 1.0, 1.0, 0.12), COL_GOLD, 1, 5, 14, 8))
	_silencer_btn.add_theme_stylebox_override("focus", _style(Color(1.0, 1.0, 1.0, 0.10), COL_GOLD, 2, 5, 14, 8))
	_silencer_btn.add_theme_stylebox_override("pressed", _style(Color(COL_OK.r, COL_OK.g, COL_OK.b, 0.85), COL_OK, 1, 5, 14, 8))
	_silencer_btn.toggled.connect(_on_silencer_toggled)
	header.add_child(_silencer_btn)

	var sep := ColorRect.new()
	sep.color = COL_BORDER
	sep.custom_minimum_size = Vector2(0.0, 1.0)
	box.add_child(sep)

	# Deux colonnes : primaires (slot 1) et secondaires (slot 2)
	var cols := HBoxContainer.new()
	cols.add_theme_constant_override("separation", 22)
	cols.size_flags_vertical = Control.SIZE_EXPAND_FILL
	box.add_child(cols)

	var primary_col := VBoxContainer.new()
	primary_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	primary_col.add_theme_constant_override("separation", 8)
	cols.add_child(primary_col)
	_slot_labels["primary"] = _label(tr("SHOP_PRIMARY_SLOT"), 13, COL_GOLD, _font_bold)
	primary_col.add_child(_slot_labels["primary"])
	# Liste défilante (29 primaires) : la molette/le focus manette fait défiler.
	var primary_scroll := ScrollContainer.new()
	primary_scroll.name = "PrimaryScroll"
	primary_scroll.custom_minimum_size = Vector2(0.0, 300.0)
	primary_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	primary_scroll.follow_focus = true
	primary_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	primary_col.add_child(primary_scroll)
	_primary_grid = GridContainer.new()
	_primary_grid.columns = 3
	_primary_grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_primary_grid.add_theme_constant_override("h_separation", 8)
	_primary_grid.add_theme_constant_override("v_separation", 8)
	primary_scroll.add_child(_primary_grid)

	var secondary_col := VBoxContainer.new()
	secondary_col.custom_minimum_size = Vector2(340.0, 0.0)
	secondary_col.add_theme_constant_override("separation", 8)
	cols.add_child(secondary_col)
	_slot_labels["secondary"] = _label(tr("SHOP_SECONDARY_SLOT"), 13, COL_GOLD, _font_bold)
	secondary_col.add_child(_slot_labels["secondary"])
	var secondary_scroll := ScrollContainer.new()
	secondary_scroll.name = "SecondaryScroll"
	secondary_scroll.custom_minimum_size = Vector2(340.0, 300.0)
	secondary_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	secondary_scroll.follow_focus = true
	secondary_col.add_child(secondary_scroll)
	_secondary_list = VBoxContainer.new()
	_secondary_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_secondary_list.add_theme_constant_override("separation", 8)
	secondary_scroll.add_child(_secondary_list)

	# Remplit les listes depuis le catalogue d'armes
	var ws: Dictionary = GameSettings.weapons()
	for wid in GameData.weapon_ids():
		var id := str(wid)
		var w: Dictionary = ws.get(id, {})
		if w.is_empty():
			continue
		var btn := _make_weapon_button(w)
		btn.pressed.connect(_on_weapon_pressed.bind(id))
		_weapon_buttons[id] = btn
		if int(w.get("slot", 1)) == 1:
			_primary_grid.add_child(btn)
		else:
			_secondary_list.add_child(btn)

	# Équipements explosifs (pack Guns & Explosives) : clic pour essayer en jeu.
	var eq_box := VBoxContainer.new()
	eq_box.name = "EquipmentSection"
	eq_box.add_theme_constant_override("separation", 4)
	box.add_child(eq_box)
	_equip_label = _label(tr("SHOP_EQUIPMENT"), 12, COL_GOLD, _font_bold)
	eq_box.add_child(_equip_label)
	for slot_rows in [["lethal", ExplosivesData.LETHAL_IDS], ["tactical", ExplosivesData.TACTICAL_IDS]]:
		var srow := HBoxContainer.new()
		srow.add_theme_constant_override("separation", 6)
		srow.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		eq_box.add_child(srow)
		for eid_v in (slot_rows[1] as Array):
			var eid := str(eid_v)
			srow.add_child(_make_equipment_button(str(slot_rows[0]), eid))

	# Pied : aides + fermer
	var sep2 := ColorRect.new()
	sep2.color = COL_BORDER
	sep2.custom_minimum_size = Vector2(0.0, 1.0)
	box.add_child(sep2)
	var footer := HBoxContainer.new()
	footer.add_theme_constant_override("separation", 12)
	box.add_child(footer)
	_hint_label = _label(tr("SHOP_HINT"), 12, COL_MUTED, _font_regular)
	_hint_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	footer.add_child(_hint_label)
	var close_btn := Button.new()
	close_btn.name = "CloseButton"
	close_btn.text = tr("SHOP_CLOSE")
	_close_btn = close_btn
	close_btn.custom_minimum_size = Vector2(130.0, 38.0)
	close_btn.add_theme_font_override("font", _font_bold)
	close_btn.add_theme_font_size_override("font_size", 13)
	close_btn.add_theme_color_override("font_color", COL_TEXT)
	close_btn.add_theme_color_override("font_hover_color", Color("#14161a"))
	close_btn.add_theme_color_override("font_focus_color", COL_TEXT)
	close_btn.add_theme_stylebox_override("normal", _style(Color(1.0, 1.0, 1.0, 0.06), COL_BORDER, 1, 5, 14, 7))
	close_btn.add_theme_stylebox_override("hover", _style(COL_GOLD, COL_GOLD, 1, 5, 14, 7))
	close_btn.add_theme_stylebox_override("focus", _style(Color(1.0, 1.0, 1.0, 0.10), COL_GOLD, 2, 5, 14, 7))
	close_btn.add_theme_stylebox_override("pressed", _style(Color("#c99a5c"), COL_GOLD, 1, 5, 14, 7))
	close_btn.pressed.connect(func() -> void: closed.emit())
	footer.add_child(close_btn)


func _make_weapon_button(w: Dictionary) -> Button:
	var btn := Button.new()
	btn.name = "Weapon_" + str(w["id"])
	btn.focus_mode = Control.FOCUS_ALL
	btn.custom_minimum_size = Vector2(0.0, 58.0)
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.add_theme_font_override("font", _font_semi)
	btn.add_theme_font_size_override("font_size", 13)
	# Contenu deux lignes : nom + classe / stats (enfants non interactifs)
	var margin := MarginContainer.new()
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	margin.add_theme_constant_override("margin_left", 12)
	margin.add_theme_constant_override("margin_right", 8)
	margin.add_theme_constant_override("margin_top", 5)
	margin.add_theme_constant_override("margin_bottom", 5)
	margin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(margin)
	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 0)
	vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	margin.add_child(vb)
	var name_lbl := _label(str(w["name"]), 14, COL_TEXT, _font_bold)
	name_lbl.clip_text = true
	vb.add_child(name_lbl)
	var sub_lbl := _label(tr("SHOP_STATS_SUB") % [
		str(w.get("weapon_class", "")), int(round(float(w["damage"]))),
		int(w["mag_size"]), int(w["reserve_ammo"]),
	], 11, COL_MUTED, _font_regular)
	sub_lbl.clip_text = true
	vb.add_child(sub_lbl)
	btn.set_meta("name_label", name_lbl)
	btn.set_meta("sub_label", sub_lbl)
	# Style par défaut ; la surbrillance d'équipement est appliquée par _refresh_buttons
	btn.add_theme_color_override("font_color", COL_TEXT)
	btn.add_theme_color_override("font_hover_color", COL_TEXT)
	btn.add_theme_color_override("font_focus_color", COL_TEXT)
	btn.add_theme_color_override("font_pressed_color", COL_TEXT)
	btn.add_theme_stylebox_override("normal", _style(Color(1.0, 1.0, 1.0, 0.05), COL_BORDER, 1, 5, 12, 6))
	btn.add_theme_stylebox_override("hover", _style(Color(1.0, 1.0, 1.0, 0.11), COL_GOLD, 1, 5, 12, 6))
	btn.add_theme_stylebox_override("focus", _style(Color(1.0, 1.0, 1.0, 0.10), COL_GOLD, 2, 5, 12, 6))
	btn.add_theme_stylebox_override("pressed", _style(Color(COL_GOLD.r, COL_GOLD.g, COL_GOLD.b, 0.25), COL_GOLD, 1, 5, 12, 6))
	return btn


func _make_equipment_button(slot: String, id: String) -> Button:
	var btn := Button.new()
	btn.name = "Equip_%s_%s" % [slot, id]
	btn.text = tr(ExplosivesData.short_key(id))
	btn.focus_mode = Control.FOCUS_ALL
	btn.custom_minimum_size = Vector2(0.0, 30.0)
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.add_theme_font_override("font", _font_bold)
	btn.add_theme_font_size_override("font_size", 11)
	btn.add_theme_color_override("font_color", COL_TEXT)
	btn.add_theme_color_override("font_hover_color", COL_TEXT)
	btn.add_theme_color_override("font_focus_color", COL_TEXT)
	btn.add_theme_color_override("font_pressed_color", COL_TEXT)
	btn.add_theme_stylebox_override("normal", _style(Color(1.0, 1.0, 1.0, 0.05), COL_BORDER, 1, 5, 8, 4))
	btn.add_theme_stylebox_override("hover", _style(Color(1.0, 1.0, 1.0, 0.11), COL_GOLD, 1, 5, 8, 4))
	btn.add_theme_stylebox_override("focus", _style(Color(1.0, 1.0, 1.0, 0.10), COL_GOLD, 2, 5, 8, 4))
	btn.add_theme_stylebox_override("pressed", _style(Color(COL_GOLD.r, COL_GOLD.g, COL_GOLD.b, 0.25), COL_GOLD, 1, 5, 8, 4))
	btn.pressed.connect(_on_equipment_pressed.bind(slot, id))
	_equip_buttons[id] = btn
	return btn


func _on_equipment_pressed(slot: String, id: String) -> void:
	if slot == "tactical":
		tactical_selected.emit(id)
	else:
		lethal_selected.emit(id)


func _refresh_equipment_buttons() -> void:
	if player == null or not is_instance_valid(player):
		return
	for eid_v in _equip_buttons:
		var eid := str(eid_v)
		var btn: Button = _equip_buttons[eid]
		var d := ExplosivesData.def(eid)
		var active := (str(d.get("slot", "lethal")) == "tactical" and player.tactical_id == eid) \
			or (str(d.get("slot", "lethal")) == "lethal" and player.lethal_id == eid)
		if active:
			btn.add_theme_stylebox_override("normal",
				_style(Color(COL_GOLD.r, COL_GOLD.g, COL_GOLD.b, 0.26), COL_GOLD, 2, 5, 8, 4))
			btn.add_theme_color_override("font_color", Color.WHITE)
		else:
			btn.add_theme_stylebox_override("normal", _style(Color(1.0, 1.0, 1.0, 0.05), COL_BORDER, 1, 5, 8, 4))
			btn.add_theme_color_override("font_color", COL_TEXT)


func _on_weapon_pressed(id: String) -> void:
	weapon_selected.emit(id)


func _on_infinite_toggled(pressed: bool) -> void:
	infinite_toggled.emit(pressed)
	_refresh_infinite()


func _on_silencer_toggled(pressed: bool) -> void:
	silencer_toggled.emit(pressed)
	_refresh_silencer()


func _refresh_silencer() -> void:
	if _silencer_btn == null:
		return
	var on := _silencer_btn.button_pressed
	_silencer_btn.text = tr("SHOP_SILENCER_ON") if on else tr("SHOP_SILENCER_OFF")
	_silencer_btn.add_theme_color_override("font_pressed_color", Color("#0f1c12"))
	_silencer_btn.add_theme_color_override("font_color", COL_OK if on else COL_TEXT)


func _refresh_infinite() -> void:
	if _infinite_btn == null:
		return
	var on := _infinite_btn.button_pressed
	_infinite_btn.text = tr("SHOP_INFINITE_ON") if on else tr("SHOP_INFINITE_OFF")
	_infinite_btn.add_theme_color_override("font_pressed_color", Color("#0f1c12"))
	_infinite_btn.add_theme_color_override("font_color", COL_OK if on else COL_TEXT)


func _refresh_buttons() -> void:
	if player == null or not is_instance_valid(player):
		return
	var ws: Dictionary = GameSettings.weapons()
	for id in _weapon_buttons:
		var btn: Button = _weapon_buttons[id]
		var w: Dictionary = ws.get(id, {})
		var slot_name := "primary" if int(w.get("slot", 1)) == 1 else "secondary"
		var equipped: bool = str(player.slots.get(slot_name, "")) == id
		var active: bool = str(player.weapon.get("id", "")) == id
		var name_lbl: Label = btn.get_meta("name_label")
		var sub_lbl: Label = btn.get_meta("sub_label")
		if not w.is_empty():
			sub_lbl.text = tr("SHOP_STATS_SUB") % [
				str(w.get("weapon_class", "")), int(round(float(w["damage"]))),
				int(w["mag_size"]), int(w["reserve_ammo"]),
			]
		if equipped:
			var sb_bg := Color(COL_GOLD.r, COL_GOLD.g, COL_GOLD.b, 0.26 if active else 0.16)
			btn.add_theme_stylebox_override("normal", _style(sb_bg, COL_GOLD, 2 if active else 1, 5, 12, 6))
			name_lbl.add_theme_color_override("font_color", Color.WHITE if active else Color("#ffe6b8"))
			sub_lbl.add_theme_color_override("font_color", Color("#f1e2c4") if active else COL_MUTED)
		else:
			btn.add_theme_stylebox_override("normal", _style(Color(1.0, 1.0, 1.0, 0.05), COL_BORDER, 1, 5, 12, 6))
			name_lbl.add_theme_color_override("font_color", COL_TEXT)
			sub_lbl.add_theme_color_override("font_color", COL_MUTED)
	# Libellés de slots avec arme équipée
	for slot_name in ["primary", "secondary"]:
		var lbl: Label = _slot_labels.get(slot_name)
		if lbl == null:
			continue
		var wid := str(player.slots.get(slot_name, ""))
		var wname := str(ws.get(wid, {}).get("name", "—"))
		var prefix := tr("SHOP_PRIMARY_SLOT") if slot_name == "primary" else tr("SHOP_SECONDARY_SLOT")
		lbl.text = "%s   ·   %s" % [prefix, wname.to_upper()]
	if _subtitle != null and player != null:
		_subtitle.text = tr("SHOP_CURRENT_LOADOUT") % [
			str(ws.get(str(player.slots.get("primary", "")), {}).get("name", "-")),
			str(ws.get(str(player.slots.get("secondary", "")), {}).get("name", "-")),
		]
	_refresh_equipment_buttons()


## Réapplique les libellés traduits (changement de langue en pause).
func retranslate() -> void:
	if _title_label != null:
		_title_label.text = tr("SHOP_TITLE")
	if _hint_label != null:
		_hint_label.text = tr("SHOP_HINT")
	if _close_btn != null:
		_close_btn.text = tr("SHOP_CLOSE")
	if _equip_label != null:
		_equip_label.text = tr("SHOP_EQUIPMENT")
	for eid_v in _equip_buttons:
		var ebtn: Button = _equip_buttons[eid_v]
		ebtn.text = tr(ExplosivesData.short_key(str(eid_v)))
	if _subtitle != null and player == null:
		_subtitle.text = tr("SHOP_SUBTITLE")
	_refresh_silencer()
	_refresh_infinite()
	_refresh_buttons()


func open(p: Player) -> void:
	player = p
	visible = true
	if _infinite_btn != null:
		_infinite_btn.set_pressed_no_signal(player.infinite_ammo)
		_refresh_infinite()
	if _silencer_btn != null:
		_silencer_btn.set_pressed_no_signal(player.silencer)
		_refresh_silencer()
	_refresh_buttons()
	# Focus sur l'arme active (ou la première) pour la navigation clavier/manette
	if player != null:
		var active_id := str(player.weapon.get("id", ""))
		var btn: Button = _weapon_buttons.get(active_id)
		if btn != null:
			btn.grab_focus.call_deferred()
		elif _infinite_btn != null:
			_infinite_btn.grab_focus.call_deferred()


func refresh() -> void:
	if player == null or not is_instance_valid(player):
		return
	if _infinite_btn != null:
		_infinite_btn.set_pressed_no_signal(player.infinite_ammo)
		_refresh_infinite()
	if _silencer_btn != null:
		_silencer_btn.set_pressed_no_signal(player.silencer)
		_refresh_silencer()
	_refresh_buttons()


func close() -> void:
	visible = false
