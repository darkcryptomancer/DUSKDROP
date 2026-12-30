extends SceneTree
## Capture des rendus (hanche, ADS point rouge, rechargement, tir, douille,
## carte tactique, scoreboard, widgets HUD, boutique, mur/impacts, menu)
## pour contrôle visuel.
## Usage : godot --path godot -s res://tests/capture_shots.gd

const OUT_DIR := "C:/Users/Diplo/AppData/Local/Temp/opencode/"


func _initialize() -> void:
	_run.call_deferred()


func _save(shot_name: String) -> void:
	await RenderingServer.frame_post_draw
	var img := root.get_viewport().get_texture().get_image()
	if img != null:
		img.save_png(OUT_DIR + shot_name + ".png")
		print("[SHOT] ", shot_name, " ", img.get_size())


func _wait_frames(count: int) -> void:
	for i in range(count):
		await process_frame


func _wait_physics(count: int) -> void:
	for i in range(count):
		await physics_frame


func _run() -> void:
	var scene := (load("res://scenes/arena.tscn") as PackedScene).instantiate()
	root.add_child(scene)
	await _wait_frames(12)
	await _save("arena_hip")

	var player = scene.get("player")
	var hud = scene.get("hud")
	if player != null:
		var spawn_pos: Vector3 = player.global_position
		var spawn_yaw: float = player.yaw

		# ADS (touche maintenue simulée) : viseur point rouge centré
		Input.action_press("aim")
		await _wait_frames(26)
		await _save("arena_ads")
		Input.action_release("aim")
		await _wait_frames(18)

		# Boutique d'entraînement : sélection du loadout + munitions infinies
		scene._open_shop()
		await _wait_frames(4)
		await _save("arena_shop_menu")
		scene._on_shop_weapon_selected("awp")
		await _wait_frames(2)
		scene._close_shop()
		await _wait_frames(6)
		# Lunette AWP (scope HUD) en ADS
		Input.action_press("aim")
		await _wait_frames(24)
		await _save("arena_awp_scope")
		Input.action_release("aim")
		await _wait_frames(16)
		# AK-47 à la hanche (finition bois/acier, culasse)
		scene._on_shop_weapon_selected("ak47")
		await _wait_frames(10)
		await _save("arena_ak47")
		# Retour M4A1 + plein de munitions
		scene._on_shop_weapon_selected("ar_m4a1")
		await _wait_frames(8)
		player.mag = int(player.weapon["mag_size"])
		player.reserve = int(player.weapon["reserve_ammo"])

		# Ciel : nuages + oiseaux
		player.pitch = 0.42
		await _wait_frames(8)
		await _save("arena_sky")
		player.pitch = 0.0
		await _wait_frames(4)

		# Carte tactique plein écran (M / R3)
		if hud != null:
			hud.toggle_tacmap()
			await _wait_frames(4)
			await _save("arena_tacmap")
			hud.set_tacmap_open(false)
			await _wait_frames(2)

		# Rechargement (phase d'inclinaison / sortie du chargeur)
		player.mag = 12
		player.start_reload()
		await _wait_frames(26)
		await _save("arena_reload")
		player.reload_timer = 0.0
		await _wait_frames(6)

		# Tir : éclair de bouche + douille + impact de balle
		Input.action_press("shoot")
		await physics_frame
		await _save("arena_fire")
		await process_frame
		Input.action_release("shoot")
		await _wait_frames(6)
		await _save("arena_shell")

		# Tableau des scores (Tab maintenu)
		Input.action_press("scoreboard")
		await _wait_frames(4)
		await _save("arena_scoreboard")
		Input.action_release("scoreboard")
		await _wait_frames(2)

		# Widgets HUD centraux : bannière, confirmation d'élimination,
		# direction des dégâts et prompt d'action
		if hud != null:
			hud.show_banner("BATTLE ROYALE", "30 joueurs — dernier survivant", 4.0)
			hud.show_kill_confirm("BOT_07", "M4A1", true, 150)
			hud.show_action_prompt("RÉANIMER", 0.45)
			hud.show_damage(0.7, player.global_position + Vector3(10.0, 0.0, 2.0))
			await _wait_frames(8)
			await _save("arena_hud_extras")
			hud.clear_transients()
			hud.hide_action_prompt()
			await _wait_frames(2)

		# Boutique (comptoir, écran vert, auvent, panneau SHOP) au nord
		player.global_position = Vector3(20.0, 0.05, -43.2)
		player.velocity = Vector3.ZERO
		player.yaw = 0.0
		player.pitch = 0.0
		await _wait_physics(14)
		await _save("arena_shop")

		# Cibles d'entraînement dans la salle du Site A (20, 0) : debout puis tombée
		player.global_position = Vector3(13.9, 0.05, -2.1)
		player.velocity = Vector3.ZERO
		player.yaw = -1.285
		player.pitch = -0.20
		await _wait_physics(14)
		await _save("arena_targets")
		var builder = scene.get("builder")
		if builder != null and builder.targets.size() > 0:
			var t0: Dictionary = builder.targets[0]
			builder.hit_target(0, t0["center"], Vector3(1.0, 0.0, 0.0), 33.0)
			await _wait_frames(3)
			await _save("arena_targets_hit")
			await _wait_physics(34)
			await _save("arena_targets_down")
		# Affiche murale décorative (wall_target.jpeg / wall_target_2.jpeg)
		if builder != null and builder.posters.size() > 0:
			var poster: MeshInstance3D = builder.posters[0]
			var ppos: Vector3 = poster.global_position
			var pn: Vector3 = poster.global_transform.basis.z.normalized()
			player.global_position = Vector3(ppos.x + pn.x * 2.4, 0.05, ppos.z + pn.z * 2.4)
			player.velocity = Vector3.ZERO
			player.yaw = atan2(pn.x, pn.z)
			player.pitch = -0.02
			await _wait_physics(10)
			await _save("arena_poster")

		# Blocage d'arme contre un mur (mur extérieur à 0,7 m) + impacts rapprochés
		player.global_position = Vector3(0.0, 0.05, -47.3)
		player.velocity = Vector3.ZERO
		player.yaw = 0.0
		player.pitch = -0.05
		await _wait_physics(16)
		await _save("arena_wall")
		Input.action_press("shoot")
		await _wait_physics(8)
		Input.action_release("shoot")
		# Décalage du regard pour voir les impacts sans le réticule par-dessus
		player.yaw = 0.22
		await _wait_physics(2)
		await _save("arena_impacts")

		# Retour au spawn pour la suite
		player.global_position = spawn_pos
		player.velocity = Vector3.ZERO
		player.yaw = spawn_yaw
		player.pitch = 0.0
		await _wait_physics(6)

	# Menu principal (sans le HUD de l'arène)
	scene.queue_free()
	await _wait_frames(4)
	var menu := (load("res://scenes/main_menu.tscn") as PackedScene).instantiate()
	root.add_child(menu)
	await _wait_frames(10)
	await _save("menu")
	quit(0)
