class_name ViewmodelArms
extends Node3D
## Bras et mains du personnage Vinish « Casual Man » en vue FPS.
## Seuls Arm_L / Arm_R sont affichés ; les poignets (os RightHand / LeftHand)
## servent de repères : la main droite est ancrée sur la poignée de l'arme
## (AABB réelle de l'arme dans gun_root) et la main gauche sur le garde-main.

const CASUAL_PATH := "res://assets/models/vinish/premium-heroes-and-creatures/man-casual.glb"
const COMBAT_PATH := "res://assets/models/vinish/animation-library/a8-weapon-combat.glb"
const LIB_NAME := "combat"

static var _combat_library: AnimationLibrary

var _ap: AnimationPlayer
var _skeleton: Skeleton3D
var _base_clip := "combat/Rifle Aim"
var _shoot_clip := "combat/Rifle Shoot"
var _reload_clip := "combat/Rifle Reload"
## Repères de pose (poignée / garde-main) dans le repère de gun_root,
## exposés pour les tests objectifs (tests/test_viewmodel_arms.gd).
var last_target_r := Vector3.ZERO
var last_target_l := Vector3.ZERO


static func _find_node3d(root: Node, name_lower: String) -> Node3D:
	if root == null:
		return null
	var stack: Array = [root]
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		if n is Node3D and str(n.name).to_lower() == name_lower:
			return n as Node3D
		for c in n.get_children():
			stack.append(c)
	return null


func _node_local_in_gun_root(node: Node3D) -> Vector3:
	var gr := get_parent() as Node3D
	if gr == null or node == null or not is_inside_tree():
		return Vector3(1e9, 1e9, 1e9)
	return gr.global_transform.affine_inverse() * node.global_position


static func _get_combat_library() -> AnimationLibrary:
	if _combat_library == null:
		if not ResourceLoader.exists(COMBAT_PATH):
			return null
		var packed := load(COMBAT_PATH) as PackedScene
		if packed == null:
			return null
		var tmp := packed.instantiate() as Node3D
		if tmp == null:
			return null
		var src_ap := tmp.get_node_or_null("AnimationPlayer") as AnimationPlayer
		if src_ap != null:
			_combat_library = src_ap.get_animation_library("")
		tmp.queue_free()
	return _combat_library


## Position globale d'un os (os.locale * parents) à partir des poses locales,
## sans dépendre du cache de rendu du Skeleton3D.
static func _bone_global_origin(sk: Skeleton3D, bi: int) -> Vector3:
	if sk == null or bi < 0:
		return Vector3.ZERO
	var xf := sk.get_bone_pose(bi)
	var p := sk.get_bone_parent(bi)
	while p >= 0:
		xf = sk.get_bone_pose(p) * xf
		p = sk.get_bone_parent(p)
	return xf.origin


## Construit les bras pour une arme et les place dans le repère de gun_root.
## catégorie, preset d'arme, AABB réelle de l'arme dans gun_root, id d'arme.
func setup(cat: String, preset_pos: Vector3, preset_len: float, gun_aabb: AABB, weapon_id := "") -> void:
	if not ResourceLoader.exists(CASUAL_PATH):
		return
	var packed := load(CASUAL_PATH) as PackedScene
	if packed == null:
		return
	var man := packed.instantiate() as Node3D
	if man == null:
		return
	man.name = "CasualMan"
	# On ne garde que les bras/mains (Arm_L, Arm_R).
	for n in man.find_children("*", "MeshInstance3D", true, false):
		var mi := n as MeshInstance3D
		var keep := mi.name == "Arm_L" or mi.name == "Arm_R"
		mi.visible = keep
		if keep:
			mi.layers = 2
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.extra_cull_margin = 4.0
	add_child(man)
	_skeleton = man.get_node_or_null("Armature/Skeleton3D") as Skeleton3D
	# Animation library de combat (même squelette 65 os).
	_ap = man.get_node_or_null("AnimationPlayer") as AnimationPlayer
	if _ap != null:
		var lib := _get_combat_library()
		if lib != null and not _ap.has_animation_library(LIB_NAME):
			_ap.add_animation_library(LIB_NAME, lib)
		_ap.active = true
		_ap.animation_finished.connect(_on_anim_finished)

	var is_pistol := cat == "pistol"
	_base_clip = "combat/Rifle Aim"
	_shoot_clip = "combat/Rifle Shoot"
	_reload_clip = "combat/Rifle Reload"
	if is_pistol:
		_base_clip = "combat/Pistol Aim"
		_shoot_clip = "combat/Pistol Shoot"
		_reload_clip = "combat/Pistol Reload"

	# Repères de prise calculés depuis l'AABB réelle de l'arme dans gun_root
	# (l'arme pointe vers -Z : la crosse est du côté +Z, le canon vers -Z).
	var rear_z := gun_aabb.position.z + gun_aabb.size.z
	var front_z := gun_aabb.position.z
	var cx := gun_aabb.position.x + gun_aabb.size.x * 0.5
	var by := gun_aabb.position.y
	var bh := gun_aabb.size.y
	var bl := gun_aabb.size.z
	var target_r: Vector3
	var target_l: Vector3
	# Repères tirés du modèle lui-même quand ils existent : le nœud Magazine
	# (pistolets : chargeur dans la poignée ; fusils : puits de chargeur) et le
	# nœud Fore_End (fusils à pompe : garde-main/pompe).
	var mag_node := _find_node3d(self, "magazine")
	var fore_node := _find_node3d(self, "fore_end")
	var mag_pos := _node_local_in_gun_root(mag_node) if mag_node != null else Vector3(1e9, 1e9, 1e9)
	var fore_pos := _node_local_in_gun_root(fore_node) if fore_node != null else Vector3(1e9, 1e9, 1e9)
	var is_bullpup := weapon_id.begins_with("bp_")
	if is_pistol:
		# Pistolet / revolver : main droite sur la poignée (chargeur = poignée),
		# main gauche qui enveloppe la droite.
		if mag_pos.x < 1e8:
			target_r = Vector3(mag_pos.x, mag_pos.y + bh * 0.02, mag_pos.z)
		else:
			target_r = Vector3(cx, by + bh * 0.30, rear_z - bl * 0.35)
		target_l = target_r + Vector3(-bl * 0.05, bh * 0.02, bl * 0.08)
	else:
		var fore_frac := 0.60 if bl >= 0.70 else 0.78
		# Fusil / PM : poignet droit sur la poignée, juste derrière le puits de
		# chargeur (conventionnel) ou juste devant (bullpup, chargeur en arrière).
		if mag_pos.x < 1e8 and cat in ["rifle", "smg"]:
			var grip_shift := 0.05 if not is_bullpup else -0.05
			target_r = Vector3(mag_pos.x, by + bh * 0.30, mag_pos.z + grip_shift)
		else:
			target_r = Vector3(cx, by + bh * 0.30, rear_z - bl * 0.30)
		# Fusil à pompe : garde-main réel (nœud Fore_End) sinon fraction avant.
		if fore_pos.x < 1e8:
			target_l = Vector3(cx, by + bh * 0.54, fore_pos.z)
		else:
			target_l = Vector3(cx, by + bh * 0.54, rear_z - bl * fore_frac)
		if not (cat in ["rifle", "smg", "shotgun", "sniper"]):
			target_r = Vector3(cx, by + bh * 0.30, rear_z - bl * 0.30)
			target_l = Vector3(cx, by + bh * 0.50, rear_z - bl * 0.62)
	last_target_r = target_r
	last_target_l = target_l

	# Repères poignets lus dans l'animation de visée (os LeftHand / RightHand)
	# au temps 0 : évite toute position de main codée en dur.
	var clip_r := Vector3(-0.170, 1.312, 0.228)
	var clip_l := Vector3(-0.039, 1.296, 0.450)
	if _ap != null and _ap.has_animation(_base_clip):
		_ap.play(_base_clip, 0.0)
		_ap.seek(0.0, true)
		if _skeleton != null:
			var ri := _skeleton.find_bone("RightHand")
			var li := _skeleton.find_bone("LeftHand")
			if ri >= 0:
				clip_r = _bone_global_origin(_skeleton, ri)
			if li >= 0:
				clip_l = _bone_global_origin(_skeleton, li)

	# Rotation de base : personnage tourné vers -Z (canon de l'arme), puis
	# rotation minimale alignant le vecteur poignet droit -> poignet gauche du
	# clip sur le vecteur de prise de l'arme. Le poignet droit est posé
	# exactement sur target_r (poignée), le gauche sur le garde-main.
	var b0 := Basis(Vector3.UP, PI)
	var v0 := b0 * (clip_l - clip_r)
	var vt := target_l - target_r
	var rot := Basis(Quaternion(v0.normalized(), vt.normalized())) * b0
	var sc := clampf(vt.length() / (clip_l - clip_r).length(), 0.78, 1.06)
	if is_pistol:
		sc = clampf(sc, 0.80, 0.95)
	transform = Transform3D(rot.scaled(Vector3.ONE * sc), target_r - rot * (clip_r * sc))
	_play_base()


func _play_clip(clip: String, blend: float, loop: bool) -> void:
	if _ap == null or not _ap.has_animation(clip):
		return
	var a := _ap.get_animation(clip)
	if a != null:
		a.loop_mode = Animation.LOOP_LINEAR if loop else Animation.LOOP_NONE
	_ap.play(clip, blend)


func _play_base() -> void:
	if _ap != null:
		_ap.speed_scale = 1.0
	_play_clip(_base_clip, 0.10, true)


func play_shoot() -> void:
	if _ap == null:
		return
	_ap.speed_scale = 1.0
	_play_clip(_shoot_clip, 0.03, false)


func play_reload(duration: float) -> void:
	if _ap == null:
		return
	var a := _ap.get_animation(_reload_clip)
	var clip_len := a.length if a != null else 2.5
	_ap.speed_scale = clampf(clip_len / maxf(0.4, duration), 0.55, 1.8)
	_play_clip(_reload_clip, 0.08, false)


func _on_anim_finished(anim_name: StringName) -> void:
	var nm := str(anim_name)
	var base_name := nm.get_slice("/", nm.get_slice_count("/") - 1)
	var shoot_name := _shoot_clip.get_slice("/", _shoot_clip.get_slice_count("/") - 1)
	var reload_name := _reload_clip.get_slice("/", _reload_clip.get_slice_count("/") - 1)
	if base_name == shoot_name or base_name == reload_name:
		_play_base()
