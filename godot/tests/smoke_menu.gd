extends SceneTree
## Test headless de la navigation manette dans le menu principal :
## godot --headless --path godot -s res://tests/smoke_menu.gd

var _fails: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _send_button(button: int, pressed: bool) -> void:
	var ev := InputEventJoypadButton.new()
	ev.device = 0
	ev.button_index = button
	ev.pressed = pressed
	Input.parse_input_event(ev)


func _send_axis(axis: int, value: float) -> void:
	var ev := InputEventJoypadMotion.new()
	ev.device = 0
	ev.axis = axis
	ev.axis_value = value
	Input.parse_input_event(ev)


func _press_button(button: int) -> void:
	_send_button(button, true)
	await process_frame
	_send_button(button, false)
	for i in range(2):
		await process_frame


func _run() -> void:
	GameSettings.register_inputs()
	var menu: Control = (load("res://scenes/main_menu.tscn") as PackedScene).instantiate()
	root.add_child(menu)
	for i in range(3):
		await process_frame

	var focus := root.gui_get_focus_owner()
	var focus_play := focus is Button and (focus as Button).text.begins_with("JOUER")
	await _press_button(JOY_BUTTON_DPAD_DOWN)
	focus = root.gui_get_focus_owner()
	var down_ok := focus is Button and (focus as Button).text == "QUITTER"
	await _press_button(JOY_BUTTON_DPAD_UP)
	focus = root.gui_get_focus_owner()
	var up_ok := focus is Button and (focus as Button).text.begins_with("JOUER")

	# Stick gauche vers le bas puis vers le haut
	_send_axis(JOY_AXIS_LEFT_Y, 1.0)
	for i in range(3):
		await process_frame
	_send_axis(JOY_AXIS_LEFT_Y, 0.0)
	for i in range(2):
		await process_frame
	focus = root.gui_get_focus_owner()
	var stick_down := focus is Button and (focus as Button).text == "QUITTER"
	_send_axis(JOY_AXIS_LEFT_Y, -1.0)
	for i in range(3):
		await process_frame
	_send_axis(JOY_AXIS_LEFT_Y, 0.0)
	for i in range(2):
		await process_frame
	focus = root.gui_get_focus_owner()
	var stick_up := focus is Button and (focus as Button).text.begins_with("JOUER")

	print("[SMOKE MENU] focus JOUER=%s · croix bas=%s haut=%s · stick bas=%s haut=%s" % [
		str(focus_play), str(down_ok), str(up_ok), str(stick_down), str(stick_up)])
	if not focus_play:
		_fails.append("focus initial absent sur JOUER")
	if not down_ok or not up_ok:
		_fails.append("navigation croix directionnelle incorrecte")
	if not stick_down or not stick_up:
		_fails.append("navigation stick gauche incorrecte")

	if _fails.is_empty():
		print("[SMOKE MENU] OK")
	else:
		for f in _fails:
			printerr("[SMOKE MENU] ÉCHEC : ", f)
	await _cleanup()
	quit(0 if _fails.is_empty() else 1)


func _cleanup() -> void:
	# Libère la musique avant la sortie (évite les avertissements de fuite)
	for child in root.get_children():
		var player := child.get_node_or_null("MenuMusic") as AudioStreamPlayer
		if player != null:
			player.stop()
			player.stream = null
		child.queue_free()
	await process_frame
	await process_frame
	# Laisse au serveur audio le temps de libérer les lectures OGG arrêtées.
	await create_timer(0.25).timeout
