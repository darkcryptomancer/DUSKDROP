extends SceneTree
## Test objectif du placement des bras/mains FPS (man-casual) :
## pour chaque arme, le poignet droit doit tomber sur le repère « poignée »
## (AABB/nœud Magazine de l'arme) et le poignet gauche près du garde-main.
## Usage : godot --headless --path godot -s res://tests/test_viewmodel_arms.gd

var _fails: Array[String] = []


func _check(ok: bool, msg: String) -> void:
	if not ok:
		_fails.append(msg)
		print("[TEST ARMS] ÉCHEC : ", msg)


func _initialize() -> void:
	_run.call_deferred()


func _wait_frames(count: int) -> void:
	for i in range(count):
		await process_frame


func _wait_physics(count: int) -> void:
	for i in range(count):
		await physics_frame


func _bone_local(sk: Skeleton3D, bone: String) -> Vector3:
	var bi := sk.find_bone(bone)
	if bi < 0:
		return Vector3(1e9, 1e9, 1e9)
	var xf := sk.get_bone_pose(bi)
	var p := sk.get_bone_parent(bi)
	while p >= 0:
		xf = sk.get_bone_pose(p) * xf
		p = sk.get_bone_parent(p)
	return xf.origin


func _run() -> void:
	var scene := (load("res://scenes/arena.tscn") as PackedScene).instantiate()
	root.add_child(scene)
	await _wait_physics(8)
	var player = scene.get("player")
	if player == null:
		print("[TEST ARMS] ÉCHEC : joueur absent")
		quit(1)
		return
	var ids: Array[String] = GameSettings.weapon_ids()
	var report: Array = []
	for wid in ids:
		scene._open_shop()
		await _wait_frames(2)
		scene._on_shop_weapon_selected(wid)
		await _wait_frames(2)
		scene._close_shop()
		await _wait_physics(6)
		player.fire_cooldown = 0.0
		var arms: Node = player.get("gun_arms")
		if arms == null or not is_instance_valid(arms):
			_check(false, "%s : ViewmodelArms absent" % wid)
			continue
		var sk: Skeleton3D = (arms as Node).get_node_or_null("CasualMan/Armature/Skeleton3D") as Skeleton3D
		if sk == null:
			_check(false, "%s : squelette bras absent" % wid)
			continue
		var arm_mi_l: MeshInstance3D = (arms as Node).get_node_or_null("CasualMan/Armature/Skeleton3D/Arm_L") as MeshInstance3D
		var arm_mi_r: MeshInstance3D = (arms as Node).get_node_or_null("CasualMan/Armature/Skeleton3D/Arm_R") as MeshInstance3D
		_check(arm_mi_l != null and arm_mi_l.visible, "%s : bras gauche non affiché" % wid)
		_check(arm_mi_r != null and arm_mi_r.visible, "%s : bras droit non affiché" % wid)
		# Poignets dans le repère de gun_root : local bras * transform du rig.
		var rig := arms as Node3D
		var wrist_r := rig.transform * _bone_local(sk, "RightHand")
		var wrist_l := rig.transform * _bone_local(sk, "LeftHand")
		var tr: Vector3 = rig.get("last_target_r")
		var tl: Vector3 = rig.get("last_target_l")
		var dr := wrist_r.distance_to(tr)
		var dl := wrist_l.distance_to(tl)
		report.append("%-14s dR=%.3f dL=%.3f R=(%.2f,%.2f,%.2f) L=(%.2f,%.2f,%.2f)" % [
			wid, dr, dl, wrist_r.x, wrist_r.y, wrist_r.z, wrist_l.x, wrist_l.y, wrist_l.z])
		_check(dr < 0.16, "%s : poignet droit loin de la poignée (dR=%.3f)" % [wid, dr])
		_check(dl < 0.16, "%s : poignet gauche loin du garde-main (dL=%.3f)" % [wid, dl])
		# Orientation naturelle : main droite à droite et en arrière de la gauche.
		_check(wrist_r.x > wrist_l.x - 0.005, "%s : poignet droit pas à droite du gauche" % wid)
		_check(wrist_r.z > wrist_l.z - 0.005, "%s : poignet droit pas en arrière du gauche" % wid)
	for line in report:
		print("[TEST ARMS] ", line)
	if _fails.is_empty():
		print("[TEST ARMS] OK — %d armes, poignets sur les repères poignée/garde-main" % ids.size())
		quit(0)
	else:
		print("[TEST ARMS] ÉCHEC : %d" % _fails.size())
		quit(1)
