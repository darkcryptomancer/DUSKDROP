class_name LootChest
extends Node3D
## Coffre à loot (storage_chest.glb, « Armour storage chest ») avec animation
## d'ouverture du couvercle : les maillages « Chest lid » pivotent autour de
## la charnière arrière (arête haute du fond). Ouverture/fermeture lissées
## (ease in-out + léger dépassement amorti), déclenchées par interaction
## (F / Y) quand le joueur est à portée.

@export var hinge := Vector3.ZERO
@export var open_angle := 1.78  # radians (~102°)
@export var duration := 0.5
@export var trigger_radius := 2.4

var lids: Array[Node3D] = []
var glow: OmniLight3D

var _t := 0.0        # 0 = fermé, 1 = ouvert
var _target := 0.0


func _ready() -> void:
	# Carte pré-cuite : les nœuds GLB sont déjà dans l'arbre, on rebranche
	# simplement les couvercles et la lueur (hinge est restauré par export).
	if lids.is_empty():
		rebind_tree()


## Retrouve les maillages « Chest lid* » et la lumière « LootGlow » dans le
## sous-arbre (utilisé au chargement d'une scène pré-cuite).
func rebind_tree() -> void:
	lids.clear()
	var stack: Array = [self]
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		for c in n.get_children():
			stack.append(c)
		if n is MeshInstance3D and str(n.name).begins_with("Chest lid"):
			lids.append(n as Node3D)
	glow = get_node_or_null("LootGlow") as OmniLight3D


func setup(lid_nodes: Array, hinge_local: Vector3, angle_rad: float) -> void:
	lids.clear()
	for n in lid_nodes:
		if n is Node3D:
			lids.append(n as Node3D)
	hinge = hinge_local
	open_angle = angle_rad
	_apply(0.0)


func open_chest() -> void:
	_target = 1.0


func close_chest() -> void:
	_target = 0.0


func toggle() -> void:
	_target = 1.0 - _target


func is_open() -> bool:
	return _target > 0.5


func _process(dt: float) -> void:
	if absf(_t - _target) < 0.0005:
		return
	var step := dt / maxf(0.05, duration)
	_t = clampf(_t + step * (1.0 if _target > _t else -1.0), 0.0, 1.0)
	_apply(_t)


func _apply(t: float) -> void:
	# Courbe douce avec léger rebond à l'ouverture (le couvercle bascule puis
	# retombe de quelques degrés avant de se stabiliser).
	var e := t * t * (3.0 - 2.0 * t)
	if t > 0.72 and _target > 0.5:
		var k := (t - 0.72) / 0.28
		e += sin(k * PI) * 0.055 * (1.0 - k)
	var ang := open_angle * e
	var rot := Basis(Vector3.RIGHT, ang)
	var xf := Transform3D(rot, hinge - rot * hinge)
	for n in lids:
		if is_instance_valid(n):
			n.transform = xf
	if glow != null:
		glow.light_energy = 0.42 * e
		glow.visible = e > 0.02
