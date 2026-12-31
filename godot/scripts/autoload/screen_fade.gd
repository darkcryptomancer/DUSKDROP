extends CanvasLayer
## Fondu subtil entre tous les écrans (autoload `ScreenFade`, déclaré dans project.godot).
## - `change_scene(path)` : fondu sortant (voile sombre alpha 0→1, ~0.22 s), changement
##   de scène, puis fondu entrant (alpha 1→0, ~0.30 s). Bloque les clics pendant le fondu.
## - `fade_in()` : fondu entrant seul (démarrage du jeu, retour manuel).
## - `fade_out()` : fondu sortant seul (await possible).
## - `fade_in_control(ctrl, duration)` : fondu d'apparition doux d'un panneau/onglet
##   (lobby, Paramètres, pause).
## Utilisé par splash_screen.gd, main_menu.gd (lobby → chargement), arena.gd (retour
## menu) ; la page de chargement garde en plus son propre fondu de sortie vers l'arène.

const FADE_OUT_TIME := 0.22
const FADE_IN_TIME := 0.30
const BOOT_FADE_TIME := 0.35
const CONTROL_FADE_TIME := 0.16
const FADE_COLOR := Color(0.02, 0.025, 0.035, 1.0)

var _rect: ColorRect
var _tween: Tween
var _busy := false


func _ready() -> void:
	layer = 128
	process_mode = Node.PROCESS_MODE_ALWAYS
	_rect = ColorRect.new()
	_rect.name = "FadeRect"
	_rect.color = FADE_COLOR
	_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_rect.modulate.a = 1.0
	add_child(_rect)
	_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_fade_to(0.0, BOOT_FADE_TIME)


## Change de scène avec fondu sortant puis fondu entrant.
func change_scene(path: String, duration_out: float = FADE_OUT_TIME,
		duration_in: float = FADE_IN_TIME) -> void:
	if _busy:
		return
	_busy = true
	_rect.mouse_filter = Control.MOUSE_FILTER_STOP
	await fade_out(duration_out)
	get_tree().change_scene_to_file(path)
	await get_tree().process_frame
	await get_tree().process_frame
	_busy = false
	_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fade_in(duration_in)


## Fondu sortant (écran → voile sombre).
func fade_out(duration: float = FADE_OUT_TIME) -> void:
	_rect.visible = true
	_fade_to(1.0, duration)
	if _tween != null and _tween.is_valid():
		await _tween.finished


## Fondu entrant (voile sombre → écran).
func fade_in(duration: float = FADE_IN_TIME) -> void:
	_fade_to(0.0, duration)


## Fondu d'apparition subtil d'un contrôle (panneau, onglet, page).
func fade_in_control(ctrl: Control, duration: float = CONTROL_FADE_TIME) -> void:
	if ctrl == null or not is_instance_valid(ctrl):
		return
	ctrl.modulate.a = 0.0
	var tw := ctrl.create_tween()
	tw.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	tw.tween_property(ctrl, "modulate:a", 1.0, maxf(duration, 0.01))


func _fade_to(target: float, duration: float) -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	_tween.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	if target > 0.001:
		_rect.visible = true
	_tween.tween_property(_rect, "modulate:a", target, maxf(duration, 0.01))
	if target <= 0.001:
		_tween.tween_callback(func() -> void:
			if _rect != null:
				_rect.visible = false
		)
