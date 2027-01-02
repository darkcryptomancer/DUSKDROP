class_name ViewmodelArms
extends Node3D
## Bras et mains du personnage Vinish « Casual Man » en vue FPS.
## Seuls Arm_L / Arm_R sont affichés ; les poignets (os RightHand / LeftHand)
## servent de repères : la main droite est ancrée sur la poignée de l'arme
## (AABB réelle de l'arme dans gun_root) et la main gauche sur le garde-main.

const CASUAL_PATH := "res://assets/models/vinish/premium-heroes-and-creatures/man-casual.glb"
const COMBAT_PATH := "res://assets/models/vinish/animation-library/a8-weapon-combat.glb"
const LIB_NAME := "combat"

class HandPoseModifier extends SkeletonModifier3D:
	## Applique après l'animation : rotation du poignet (main seule, le bras
	## reste en place) et ouverture/fermeture des doigts de chaque main.
	var arms: ViewmodelArms

	func _process_modification() -> void:
		var sk := get_skeleton()
		if sk != null and arms != null:
			arms._apply_hand_pose_modifier(sk)


static var _combat_library: AnimationLibrary
static var _simple_arm_mat: StandardMaterial3D

var _ap: AnimationPlayer
var _skeleton: Skeleton3D
var _base_clip := "combat/Rifle Aim"
var _shoot_clip := "combat/Rifle Shoot"
var _reload_clip := "combat/Rifle Reload"
## Repères de pose (poignée / garde-main) dans le repère de gun_root,
## exposés pour les tests objectifs (tests/test_viewmodel_arms.gd).
var last_target_r := Vector3.ZERO
var last_target_l := Vector3.ZERO
# Base de résolution des poignets (pour le réglage en direct + hot-reload JSON).
var _base_wrist_r := Vector3.ZERO
var _base_wrist_l := Vector3.ZERO
var _clip_r := Vector3.ZERO
var _clip_l := Vector3.ZERO
var _base_rot := Basis.IDENTITY
var _base_sc := 1.0
var _off_r := Vector3.ZERO
var _off_l := Vector3.ZERO
var _arm_scale_mult := 1.0
var _is_pistol := false
var _arm_l_mesh: MeshInstance3D
var _arm_r_mesh: MeshInstance3D
var _hand_mod: HandPoseModifier
# Réglage main seule (degrés) : rotation du poignet et ouverture des doigts.
var _hand_l_rot_deg := Vector3.ZERO
var _hand_r_rot_deg := Vector3.ZERO
var _hand_l_open_deg := 0.0
var _hand_r_open_deg := 0.0
# Déplacement du bras (gauche/droite, haut/bas, avant/arrière) dans gun_root :
# le bras bouge, la main reste ancrée sur l'arme (compensée sur l'os du poignet).
var _arm_l_offset := Vector3.ZERO
var _arm_r_offset := Vector3.ZERO
var _arm_anchor_local_l := Vector3.ZERO
var _arm_anchor_local_r := Vector3.ZERO


static func _simple_arm_material() -> StandardMaterial3D:
	if _simple_arm_mat == null:
		var m := StandardMaterial3D.new()
		m.resource_name = "Lab_Simple_Skin"
		m.albedo_color = Color(0.72, 0.55, 0.44)
		m.metallic = 0.0
		m.roughness = 0.72
		_simple_arm_mat = m
	return _simple_arm_mat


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


## Godot 4.8 : l'import glTF ne renseigne plus le NodePath `skeleton` des
## MeshInstance3D skinés (Arm_L/Arm_R restent alors en pose de repos, décalés
## par rapport aux os/repères du tuner). On relie explicitement les maillages
## au Skeleton3D du personnage.
static func _bind_skinned_meshes(root_node: Node, skeleton: Skeleton3D) -> void:
	if root_node == null or skeleton == null:
		return
	for n in root_node.find_children("*", "MeshInstance3D", true, false):
		var mi := n as MeshInstance3D
		if mi == null or mi.skin == null:
			continue
		if not mi.skeleton.is_empty() and mi.is_inside_tree() \
				and mi.get_node_or_null(mi.skeleton) == skeleton:
			continue
		mi.skeleton = mi.get_path_to(skeleton)


static func _is_finger_bone(bone: String) -> bool:
	return bone.contains("HandIndex") or bone.contains("HandMiddle") \
		or bone.contains("HandRing") or bone.contains("HandPinky") or bone.contains("HandThumb")


## Corrige la prise de main dans une copie d'animation :
## - main gauche des fusils : paume vers le haut par défaut (soutien sous le
##   garde-main) -> roulis de base de l'avant-bras (-90° autour de son axe X
##   local), appliqué à l'os LeftForeArm pour que main + poignet tournent
##   ensemble sans se tordre ;
## - doigts gauche/droite : léger curl supplémentaire pour fermer la prise.
static func _apply_hand_grip_offsets(anim: Animation, clip_name: String) -> void:
	var is_rifle := clip_name.begins_with("Rifle")
	var is_pistol := clip_name.begins_with("Pistol")
	if not (is_rifle or is_pistol):
		return
	var q_curl_l := Quaternion(Vector3(0.0, 0.0, 1.0), deg_to_rad(-24.0))
	var q_curl_r := Quaternion(Vector3(0.0, 0.0, 1.0), deg_to_rad(10.0))
	var q_fore_roll := Quaternion(Vector3(1.0, 0.0, 0.0), deg_to_rad(-90.0))
	for t in range(anim.get_track_count()):
		if anim.track_get_type(t) != Animation.TYPE_ROTATION_3D:
			continue
		var path := str(anim.track_get_path(t))
		var cut := path.rfind(":")
		var bone := path.substr(cut + 1) if cut >= 0 else ""
		if bone == "":
			continue
		if is_rifle and bone == "LeftForeArm":
			var fkeys := anim.track_get_key_count(t)
			for fk in range(fkeys):
				var fq_v: Variant = anim.track_get_key_value(t, fk)
				if not (fq_v is Quaternion):
					continue
				var fq: Quaternion = fq_v as Quaternion
				anim.track_set_key_value(t, fk, (fq * q_fore_roll).normalized())
			continue
		var is_finger_l := bone.begins_with("LeftHand") and _is_finger_bone(bone) and not bone.begins_with("LeftHandThumb")
		var is_finger_r := bone.begins_with("RightHand") and _is_finger_bone(bone)
		if not (is_finger_l or is_finger_r):
			continue
		var keys := anim.track_get_key_count(t)
		for k in range(keys):
			var q_v: Variant = anim.track_get_key_value(t, k)
			if not (q_v is Quaternion):
				continue
			var q: Quaternion = q_v as Quaternion
			var nq := q * (q_curl_l if is_finger_l else q_curl_r)
			anim.track_set_key_value(t, k, nq)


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
			var src_lib := src_ap.get_animation_library("")
			var out_lib := AnimationLibrary.new()
			for an in src_lib.get_animation_list():
				var src_anim := src_lib.get_animation(an)
				if src_anim == null:
					continue
				var anim := src_anim.duplicate(true) as Animation
				_apply_hand_grip_offsets(anim, str(an))
				out_lib.add_animation(an, anim)
			_combat_library = out_lib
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
func setup(cat: String, preset_pos: Vector3, preset_len: float, gun_aabb: AABB, weapon_id := "", simplified := false) -> void:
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
		if mi.name == "Arm_L":
			_arm_l_mesh = mi
		elif mi.name == "Arm_R":
			_arm_r_mesh = mi
		if keep:
			mi.layers = 2
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.extra_cull_margin = 4.0
			if simplified and mi.mesh != null:
				# Lab : peau unie sans textures (même gain de compilation shaders).
				for surf in range(mi.mesh.get_surface_count()):
					mi.set_surface_override_material(surf, _simple_arm_material())
	add_child(man)
	_skeleton = man.get_node_or_null("Armature/Skeleton3D") as Skeleton3D
	if _skeleton != null:
		_bind_skinned_meshes(man, _skeleton)
		_hand_mod = HandPoseModifier.new()
		_hand_mod.name = "HandPoseModifier"
		_hand_mod.arms = self
		_skeleton.add_child(_hand_mod)
	# Animation library de combat (même squelette 65 os).
	_ap = man.get_node_or_null("AnimationPlayer") as AnimationPlayer
	if _ap != null:
		var lib := _get_combat_library()
		if lib != null and not _ap.has_animation_library(LIB_NAME):
			_ap.add_animation_library(LIB_NAME, lib)
		_ap.active = true
		_ap.animation_finished.connect(_on_anim_finished)

	var is_pistol := cat == "pistol"
	_is_pistol = is_pistol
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
	# nœud Fore_End (fusils à pompe : garde-main/pompe). Recherche dans l'arme
	# (gun_root = parent), pas dans le rig des bras.
	var weapon_root := get_parent()
	var mag_node := _find_node3d(weapon_root, "magazine")
	var fore_node := _find_node3d(weapon_root, "fore_end")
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
	elif cat in ["rifle", "smg", "shotgun", "sniper"]:
		# Fusils / PM / pompes / snipers :
		# - main droite sur la POIGNÉE (juste derrière le puits de chargeur pour
		#   un fusil classique, juste devant pour un bullpup dont le chargeur est
		#   en arrière ; sinon 32 % depuis la crosse, partie basse de l'arme),
		# - main gauche sur la CARCASSE / garde-main (nœud Fore_End pour une
		#   pompe, sinon ~60 % depuis la crosse sur le milieu du boîtier).
		if mag_pos.x < 1e8 and cat in ["rifle", "smg"]:
			var grip_shift := 0.065 if not is_bullpup else -0.065
			target_r = Vector3(cx, by + bh * 0.28, mag_pos.z + grip_shift)
		else:
			target_r = Vector3(cx, by + bh * 0.28, rear_z - bl * 0.32)
		if fore_pos.x < 1e8:
			target_l = Vector3(cx, by + bh * 0.50, fore_pos.z)
		else:
			var fore_frac := 0.62 if not is_bullpup else 0.66
			if bl < 0.60:
				fore_frac = 0.76
			target_l = Vector3(cx, by + bh * 0.50, rear_z - bl * fore_frac)
	else:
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

	# Orientation naturelle : personnage tourné vers -Z (canon de l'arme) sans
	# twist ; les poignets du clip sont naturellement décalés (droit à droite
	# et en arrière, gauche à gauche et en avant). On cale le **milieu des deux
	# poignets** sur le milieu poignée / garde-main de l'arme : chaque main
	# enveloppe alors l'arme de part et d'autre, sans paume retournée.
	var b0 := Basis(Vector3.UP, PI)
	var clip_mid := (clip_r + clip_l) * 0.5
	var mid_rot := b0 * clip_mid
	var sc := 0.90
	if is_pistol:
		sc = 0.88
	else:
		var z_sep := absf(target_r.z - target_l.z)
		sc = clampf(z_sep / 0.222, 0.80, 1.05)
	# Point de tenue : milieu poignée / garde-main, légèrement au-dessus du
	# milieu des repères (les poignets sont au-dessus de la prise).
	var hold := (target_r + target_l) * 0.5
	if is_pistol:
		hold = target_r + Vector3(0.0, bh * 0.02, 0.0)
	else:
		hold += Vector3(0.0, bh * 0.03, 0.0)
	var base_t := Transform3D(b0.scaled(Vector3.ONE * sc), hold - mid_rot * sc)
	# Cibles de poignets par défaut (repère gun_root) : point de départ du
	# réglage souris ; les offsets JSON (wrist_r_offset / wrist_l_offset) s'y
	# ajoutent.
	_base_rot = b0
	_base_sc = sc
	_clip_r = clip_r
	_clip_l = clip_l
	_base_wrist_r = base_t * clip_r
	_base_wrist_l = base_t * clip_l
	_off_r = Vector3.ZERO
	_off_l = Vector3.ZERO
	apply_tuning({})
	_play_base()


static func _vec3_from(v: Variant) -> Vector3:
	if v is Array and (v as Array).size() >= 3:
		var a: Array = v as Array
		return Vector3(float(a[0]), float(a[1]), float(a[2]))
	if v is Vector3:
		return v as Vector3
	return Vector3.ZERO


## Applique un réglage (fusion defaults + overrides arme) aux bras :
## wrist_r_offset / wrist_l_offset (m, repère gun_root), arm_scale,
## arm_pitch_deg / arm_yaw_deg / arm_roll_deg, hold_offset.
## Résolution deux points : les poignets droit et gauche sont posés exactement
## sur leurs cibles (quand arm_scale = 1), la main droite restant à droite et
## en arrière de la gauche.
func apply_tuning(t: Dictionary) -> void:
	var scale_mult := float(t.get("arm_scale", 1.0))
	if scale_mult <= 0.05:
		scale_mult = 1.0
	_arm_scale_mult = scale_mult
	var hold_off := _vec3_from(t.get("hold_offset", null))
	var target_r := _base_wrist_r + _vec3_from(t.get("wrist_r_offset", null)) + hold_off
	var target_l := _base_wrist_l + _vec3_from(t.get("wrist_l_offset", null)) + hold_off
	_off_r = target_r - _base_wrist_r
	_off_l = target_l - _base_wrist_l
	last_target_r = target_r
	last_target_l = target_l
	# Main seule : rotation du poignet (axe gun_root : X = tangage, Y = lacet,
	# Z = roulis) et ouverture des doigts (+ = ouvrir, - = fermer).
	_hand_l_rot_deg = Vector3(
		float(t.get("hand_l_pitch_deg", 0.0)),
		float(t.get("hand_l_yaw_deg", 0.0)),
		float(t.get("hand_l_roll_deg", 0.0)))
	_hand_r_rot_deg = Vector3(
		float(t.get("hand_r_pitch_deg", 0.0)),
		float(t.get("hand_r_yaw_deg", 0.0)),
		float(t.get("hand_r_roll_deg", 0.0)))
	_hand_l_open_deg = clampf(float(t.get("hand_l_open_deg", 0.0)), -80.0, 120.0)
	_hand_r_open_deg = clampf(float(t.get("hand_r_open_deg", 0.0)), -80.0, 120.0)
	_arm_l_offset = _vec3_from(t.get("arm_l_offset", null))
	_arm_r_offset = _vec3_from(t.get("arm_r_offset", null))
	var pitch := deg_to_rad(float(t.get("arm_pitch_deg", 0.0)))
	var yaw := deg_to_rad(float(t.get("arm_yaw_deg", 0.0)))
	var roll := deg_to_rad(float(t.get("arm_roll_deg", 0.0)))
	var base_rot := Basis.from_euler(Vector3(pitch, yaw, roll)) * _base_rot
	var v_clip := _clip_l - _clip_r
	var v0 := base_rot * v_clip
	var vt := target_l - target_r
	var rot := base_rot
	if v0.length() > 1e-5 and vt.length() > 1e-5:
		rot = Basis(Quaternion(v0.normalized(), vt.normalized())) * base_rot
	var sc := clampf((vt.length() / maxf(1e-5, v_clip.length())) * scale_mult, 0.35, 1.8)
	transform = Transform3D(rot.scaled(Vector3.ONE * sc), target_r - rot * (_clip_r * sc))


func get_hold_local() -> Vector3:
	return (last_target_r + last_target_l) * 0.5


## Appelé par HandPoseModifier après l'AnimationPlayer (à chaque frame) :
## modifie le bras (déplacement), la main (poignet + doigts) et compense le
## poignet quand le bras est déplacé pour que la main reste sur l'arme.
func _apply_hand_pose_modifier(sk: Skeleton3D) -> void:
	if sk == null or not is_inside_tree():
		return
	_apply_hand_side_modifier(sk, "left", _hand_l_rot_deg, _hand_l_open_deg, _arm_l_offset)
	_apply_hand_side_modifier(sk, "right", _hand_r_rot_deg, _hand_r_open_deg, _arm_r_offset)


## Transform de la chaîne parente d'un os en espace squelette (sans l'os).
func _parent_skeleton_pose(sk: Skeleton3D, bi: int) -> Transform3D:
	var xf := Transform3D.IDENTITY
	var chain: Array[int] = []
	var p := sk.get_bone_parent(bi)
	while p >= 0:
		chain.append(p)
		p = sk.get_bone_parent(p)
	chain.reverse()
	for idx in chain:
		xf = xf * sk.get_bone_pose(idx)
	return xf


func _apply_hand_side_modifier(sk: Skeleton3D, side: String, rot_deg: Vector3, open_deg: float,
		arm_offset: Vector3) -> void:
	var hand_name := "LeftHand" if side == "left" else "RightHand"
	var fore_name := "LeftForeArm" if side == "left" else "RightForeArm"
	var arm_name := "LeftArm" if side == "left" else "RightArm"
	var hi := sk.find_bone(hand_name)
	if hi < 0:
		return
	var fi := sk.find_bone(fore_name)
	var ai := sk.find_bone(arm_name)
	var gr := get_parent() as Node3D
	# Les animations de combat ne keyent pas les positions des bras/mains :
	# on repart chaque frame des origines de repos pour éviter toute accumulation.
	if ai >= 0:
		var ap0 := sk.get_bone_pose(ai)
		if ap0.origin != sk.get_bone_rest(ai).origin:
			ap0.origin = sk.get_bone_rest(ai).origin
			sk.set_bone_pose(ai, ap0)
	var hp0 := sk.get_bone_pose(hi)
	if hp0.origin != sk.get_bone_rest(hi).origin:
		hp0.origin = sk.get_bone_rest(hi).origin
		sk.set_bone_pose(hi, hp0)
	# Repère de base (avant déplacement du bras) pour le marqueur BRAS et
	# l'axe de roulis de la paume (coude -> poignet).
	var base_wrist := _bone_global_origin(sk, hi)
	var base_elbow := _bone_global_origin(sk, fi) if fi >= 0 else base_wrist
	if gr != null:
		var anchor_bone := base_elbow.lerp(base_wrist, 0.55)
		var anchor_local := gr.global_transform.affine_inverse() * (sk.global_transform * anchor_bone)
		if side == "left":
			_arm_anchor_local_l = anchor_local
		else:
			_arm_anchor_local_r = anchor_local
	var has_roll := absf(rot_deg.z) > 0.001
	var has_py := absf(rot_deg.x) > 0.001 or absf(rot_deg.y) > 0.001
	# Paume vers le haut/bas (pronation/supination) : on fait rouler
	# l'AVANT-BRAS autour de son axe (coude -> poignet) ; la main suit
	# rigidement, donc le poignet ne se tord pas et ne se raccourcit pas.
	if has_roll and fi >= 0 and gr != null:
		var axis := Vector3(0.0, 0.0, 1.0)
		var ax := base_wrist - base_elbow
		if ax.length() > 1e-5:
			axis = ax.normalized()
		var roll_rad := deg_to_rad(rot_deg.z)
		if side == "right":
			roll_rad = -roll_rad
		var r_roll := Basis(axis, roll_rad)
		var pf := _parent_skeleton_pose(sk, fi)
		var lf := sk.get_bone_pose(fi)
		var new_fore := pf.basis.inverse() * r_roll * pf.basis * lf.basis
		sk.set_bone_pose_rotation(fi, new_fore.orthonormalized().get_rotation_quaternion())
	# Tangage / lacet de la main autour du poignet (axes viewmodel).
	if has_py and gr != null:
		var skel_to_gun := (gr.global_transform.basis.inverse() * sk.global_transform.basis).orthonormalized()
		var r_gun := Basis.from_euler(Vector3(
			deg_to_rad(rot_deg.x), deg_to_rad(rot_deg.y), 0.0))
		var r_skel := skel_to_gun.inverse() * r_gun * skel_to_gun
		var p_basis := Basis.IDENTITY
		var chain: Array[int] = []
		var p := sk.get_bone_parent(hi)
		while p >= 0:
			chain.append(p)
			p = sk.get_bone_parent(p)
		chain.reverse()
		for bi in chain:
			p_basis = p_basis * sk.get_bone_pose(bi).basis
		var l := sk.get_bone_pose(hi)
		var new_basis := p_basis.inverse() * r_skel * p_basis * l.basis
		sk.set_bone_pose_rotation(hi, new_basis.orthonormalized().get_rotation_quaternion())
	# Déplacement du bras : on translate l'os du bras et on compense le poignet
	# (la main garde exactement sa place sur l'arme).
	if arm_offset.length_squared() > 1e-10 and gr != null and ai >= 0:
		var delta_skel := sk.global_transform.basis.inverse() * gr.global_transform.basis * arm_offset
		var p_arm := _parent_skeleton_pose(sk, ai)
		var arm_pose := sk.get_bone_pose(ai)
		arm_pose.origin = sk.get_bone_rest(ai).origin + p_arm.basis.inverse() * delta_skel
		sk.set_bone_pose(ai, arm_pose)
		var p_hand := _parent_skeleton_pose(sk, hi)
		var hand_pose := sk.get_bone_pose(hi)
		hand_pose.origin = sk.get_bone_rest(hi).origin - p_hand.basis.inverse() * delta_skel
		sk.set_bone_pose(hi, hand_pose)
	if absf(open_deg) > 0.001:
		# Ouvre (+) ou ferme (-) les doigts autour de leur axe de pliure local Z
		# (même axe que le curl de prise dans _apply_hand_grip_offsets).
		var sign := 1.0 if side == "left" else -1.0
		var q_open := Quaternion(Vector3(0.0, 0.0, 1.0), deg_to_rad(open_deg) * sign)
		for i in range(sk.get_bone_count()):
			var bn := sk.get_bone_name(i)
			if not bn.begins_with(hand_name) or not _is_finger_bone(bn):
				continue
			var q := sk.get_bone_pose_rotation(i)
			sk.set_bone_pose_rotation(i, (q * q_open).normalized())


## Point d'ancrage du bras (milieu de l'avant-bras) dans gun_root, suit le
## déplacement arm_l_offset / arm_r_offset.
func get_arm_anchor_local(side: String) -> Vector3:
	var base := _arm_anchor_local_r if side == "right" else _arm_anchor_local_l
	var off := _arm_r_offset if side == "right" else _arm_l_offset
	if base == Vector3.ZERO:
		base = last_target_r if side == "right" else last_target_l
	return base + off


func get_wrist_offset(side: String) -> Vector3:
	return _off_r if side == "right" else _off_l


func get_arm_scale_mult() -> float:
	return _arm_scale_mult


## Pistolet : en hip seule la main droite tient la poignée (bras gauche masqué),
## en ADS les deux mains se rejoignent sur la poignée.
## Fusils : visibles en hip (droite sur poignée, gauche sur carcasse) ; en ADS
## la main droite passe hors champ (masquée) et seule la main gauche reste
## visible sous la carcasse.
func set_arms_mode(aiming: bool) -> void:
	if _is_pistol:
		if _arm_l_mesh != null and is_instance_valid(_arm_l_mesh):
			_arm_l_mesh.visible = aiming
		if _arm_r_mesh != null and is_instance_valid(_arm_r_mesh):
			_arm_r_mesh.visible = true
	else:
		if _arm_l_mesh != null and is_instance_valid(_arm_l_mesh):
			_arm_l_mesh.visible = true
		if _arm_r_mesh != null and is_instance_valid(_arm_r_mesh):
			_arm_r_mesh.visible = not aiming


func is_hand_visible(side: String) -> bool:
	if side == "left" and _arm_l_mesh != null:
		return _arm_l_mesh.visible
	if side == "right" and _arm_r_mesh != null:
		return _arm_r_mesh.visible
	return true


## Point d'ancrage visuel de la main (entre poignet et paume) dans gun_root.
func get_hand_anchor_local(side: String) -> Vector3:
	if _skeleton == null or not is_inside_tree():
		return global_position
	var wrist_name := "RightHand" if side == "right" else "LeftHand"
	var palm_name := "RightHandMiddle1" if side == "right" else "LeftHandMiddle1"
	var wi := _skeleton.find_bone(wrist_name)
	var pi := _skeleton.find_bone(palm_name)
	if wi < 0:
		return last_target_r if side == "right" else last_target_l
	var wpt := _bone_global_origin(_skeleton, wi)
	var ppt := _bone_global_origin(_skeleton, pi) if pi >= 0 else wpt
	var local_bone := wpt.lerp(ppt, 0.62)
	var gr := get_parent() as Node3D
	if gr == null:
		return local_bone
	return gr.global_transform.affine_inverse() * (_skeleton.global_transform * local_bone)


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
