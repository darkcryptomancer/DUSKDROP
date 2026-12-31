extends CanvasLayer
## Filtre de correction daltonisme (autoload `ColorFilter`, couche 127 juste sous
## le voile de fondu ScreenFade). Plein écran, sans interaction souris : lit la
## texture d'écran (backbuffer) et applique une matrice de correction 3×3.
## Modes : 0 = désactivé, 1 = deutéranopie, 2 = protanopie, 3 = tritanopie,
## 4 = achromatopsie (luminance). Piloté par UserSettings.apply_display()
## (réglage [display] colorblind_filter), donc appliqué au boot et en direct.

const MODE_OFF := 0
const MODE_DEUTAN := 1
const MODE_PROTAN := 2
const MODE_TRITAN := 3
const MODE_ACHROMA := 4
## Matrices de correction (daltonisation : erreur de confusion reportée sur les
## canaux visibles ; blanc préservé). Chaque matrice = 3 lignes RGB.
const MATRICES := [
	[
		[1.0, 0.0, 0.0],
		[-0.4375, 1.4375, 0.0],
		[0.2625, -0.5625, 1.3],
	],
	[
		[1.0, 0.0, 0.0],
		[-0.2549, 1.2549, 0.0],
		[0.3031, -0.5451, 1.242],
	],
	[
		[1.05, -0.3825, 0.3325],
		[0.0, 1.2345, -0.2345],
		[0.0, -0.3325, 1.3325],
	],
	[
		[0.299, 0.587, 0.114],
		[0.299, 0.587, 0.114],
		[0.299, 0.587, 0.114],
	],
]

const SHADER_CODE := """
shader_type canvas_item;
uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap;
uniform vec3 row0 = vec3(1.0, 0.0, 0.0);
uniform vec3 row1 = vec3(0.0, 1.0, 0.0);
uniform vec3 row2 = vec3(0.0, 0.0, 1.0);
uniform float strength = 0.0;

void fragment() {
	vec3 c = texture(screen_tex, SCREEN_UV).rgb;
	vec3 f = vec3(dot(row0, c), dot(row1, c), dot(row2, c));
	COLOR = vec4(mix(c, clamp(f, 0.0, 1.0), strength), 1.0);
}
"""

var _built := false
var _mode := MODE_OFF
var _copy: BackBufferCopy
var _rect: ColorRect
var _mat: ShaderMaterial


func _ready() -> void:
	layer = 127
	process_mode = Node.PROCESS_MODE_ALWAYS
	_ensure_built()
	# Premier état depuis les réglages déjà chargés par l'autoload Game.
	if UserSettings._loaded:
		set_filter(UserSettings.colorblind_filter)


func _ensure_built() -> void:
	if _built:
		return
	_built = true
	_copy = BackBufferCopy.new()
	_copy.name = "ScreenCopy"
	_copy.copy_mode = BackBufferCopy.COPY_MODE_VIEWPORT
	add_child(_copy)

	var sh := Shader.new()
	sh.code = SHADER_CODE
	_mat = ShaderMaterial.new()
	_mat.shader = sh
	_rect = ColorRect.new()
	_rect.name = "FilterRect"
	_rect.color = Color.WHITE
	_rect.material = _mat
	_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_rect.visible = false
	add_child(_rect)
	_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_copy.visible = false


## Active le filtre (0 = aucun). Applique la matrice correspondante au shader.
func set_filter(mode: int) -> void:
	_ensure_built()
	_mode = clampi(mode, MODE_OFF, MATRICES.size())
	if _mode == MODE_OFF:
		_rect.visible = false
		_copy.visible = false
		_mat.set_shader_parameter("strength", 0.0)
		return
	var m: Array = MATRICES[_mode - 1]
	_mat.set_shader_parameter("row0", Vector3(float(m[0][0]), float(m[0][1]), float(m[0][2])))
	_mat.set_shader_parameter("row1", Vector3(float(m[1][0]), float(m[1][1]), float(m[1][2])))
	_mat.set_shader_parameter("row2", Vector3(float(m[2][0]), float(m[2][1]), float(m[2][2])))
	_mat.set_shader_parameter("strength", 1.0)
	_copy.visible = true
	_rect.visible = true


func current_filter() -> int:
	return _mode


func is_active() -> bool:
	return _rect != null and _rect.visible
