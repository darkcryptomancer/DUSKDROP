class_name GameSettings
extends RefCounted
## Constantes de gameplay — portage de js/core/config/gameplay.js,
## js/core/config/weapons.js et js/world/map/arenas.js (terrain d'entraînement Sable).
## Cible du portage : Battle Royale solo (30 bots) et Duo (15 binômes).

# ---------------------------------------------------------------------------
# GAME_CONFIG (js/core/config/gameplay.js)
# ---------------------------------------------------------------------------
const GAME := {
	"max_rounds": 9,
	"rounds_to_win": 5,
	"buy_time": 20.0,
	"round_time": 150.0,
	"bomb_timer": 35.0,
	"plant_time": 3.0,
	"defuse_time": 4.5,
	"plate_time": 1.0,
	"post_round_time": 4.0,
	"start_money": 800,
	"br_start_money": 3000,
	"loadout_drop_cost": 2500,
	"buyback_cost": 2000,
	"max_money": 16000,
	"win_reward": 3250,
	"loss_reward_base": 1900,
	"loss_reward_step": 500,
	"plant_reward": 300,
	"defuse_reward": 300,
	"team_size": 4,
	"br_bot_count": 30,
	"duo_teams": 15,
	"br_calm_time": 30.0,
	"kill_cam_time": 4.0,
	"player_eye_height": 1.65,
	"player_crouch_eye_height": 1.12,
	"player_radius": 0.42,
	"player_height": 1.82,
	"gravity": 22.0,
	"jump_velocity": 7.6,
	"fall_safe_speed": 12.0,
	"fall_lethal_speed": 25.0,
	"fall_damage_per_speed": 5.5,
	"run_speed": 7.3,
	"tactical_walk_speed": 3.6,
	"sprint_speed": 9.6,
	"tactical_sprint_speed": 11.8,
	"slide_duration": 0.9,
	"slide_speed_mult": 1.28,
	"slide_min_speed": 3.0,
	"slide_cooldown": 1.6,
	"slide_bot_cooldown": 6.5,
	"slide_camera_roll": 0.05,
	"tac_sprint_duration": 5.0,
	"tac_sprint_recharge": 0.6,
	"tac_sprint_min": 1.0,
	"tac_sprint_player_restart": 1.2,
	"tac_sprint_bot_restart": 2.5,
	"tac_sprint_bot_speed_mult": 1.34,
	"crouch_speed": 3.1,
	"ladder_speed": 3.4,
	"health_regen_delay": 5.0,
	"health_regen_rate": 10.0,
}

# Largage en parachute (DROP_CONFIG de gameplay.js) — Battle Royale / Duo
const DROP_CONFIG := {
	"start_altitude": 190.0,
	"plane_speed": 42.0,
	"plane_half_span": 245.0,
	"plane_max_offset": 110.0,
	"auto_deploy_altitude": 38.0,
	"freefall_min_speed": 21.0,
	"freefall_max_speed": 58.0,
	"freefall_glide_speed": 19.0,
	"freefall_dive_glide": 7.0,
	"freefall_strafe": 9.0,
	"chute_fall_speed": 7.5,
	"chute_forward_speed": 13.0,
	"chute_strafe": 6.0,
	"manual_deploy_min_altitude": 4.0,
	"bot_descent_speed": 8.0,
}

# Zone de gaz qui se referme (ZONE_CONFIG de gameplay.js)
const ZONE_CONFIG := {
	"start_radius": 400.0,
	"bounds": {"min_x": -235.0, "max_x": 235.0, "min_z": -235.0, "max_z": 235.0},
	"phases": [
		{"wait": 50.0, "shrink": 32.0, "radius": 200.0, "dps": 2.0},
		{"wait": 38.0, "shrink": 28.0, "radius": 120.0, "dps": 4.0},
		{"wait": 30.0, "shrink": 24.0, "radius": 60.0, "dps": 7.0},
		{"wait": 24.0, "shrink": 18.0, "radius": 24.0, "dps": 12.0},
		{"wait": 18.0, "shrink": 14.0, "radius": 6.0, "dps": 20.0},
	],
}

const PLAYER_MAX_HEALTH := 100.0
const VIEW_FOV := 72.0

# Manette — constantes de visée / déplacement (js/core/gamepad.js, StrikeArenaGame.js)
const GP_LOOK_SENS := 2.2
const GP_LOOK_DEADZONE := 0.12
const GP_LOOK_EXPONENT := 1.5
const GP_MOVE_DEADZONE := 0.14
const GP_MOVE_EXPONENT := 1.15
const GP_SPRINT_THRESHOLD := 0.72
const GP_WALK_MAX := 0.48

# ---------------------------------------------------------------------------
# Arme de départ : M4A1 (GUN_BASES.rifle + surcharges du catalogue ar_m4a1)
# Modèle : q-guns50-assaultrifle-1.glb (pack Quaternius Guns50, CC0)
# ---------------------------------------------------------------------------
const WEAPON_M4A1 := {
	"id": "ar_m4a1",
	"name": "M4A1",
	"category": "rifle",
	"model": "res://assets/models/weapons/q-guns50-assaultrifle-1.glb",
	"shot_sound": "res://assets/sfx/M4A1_shot.ogg",
	"reload_sound": "res://assets/sfx/reload_rifle.ogg",
	"price": 3100,
	"damage": 33.0,
	"headshot_mult": 3.2,
	"fire_rate": 0.088,
	"mag_size": 30,
	"reserve_ammo": 90,
	"reload_time": 2.1,
	"range": 170.0,
	"ammo_type": "5.56 / 7.62",
	"ammo_color": Color("#c98a4a"),
	"auto": true,
	"move_speed_mult": 0.93,
	"recoil_pitch": 0.026,
	"recoil_yaw": 0.015,
	"base_spread": 0.005,
	"move_spread": 0.044,
	"ads_fov": 45.0,
}

# ---------------------------------------------------------------------------
# Catalogue d'armes du loadout d'entraînement — portage de js/core/config/weapons.js
# (GUN_BASES + GUN_CATALOG, sélection LOADOUT_PRIMARY_IDS / LOADOUT_PISTOL_IDS).
# Construit une seule fois via GameSettings.weapons().
# ---------------------------------------------------------------------------
const W_BASE_RIFLE := {
	"slot": 1, "category": "rifle", "weapon_class": "Fusil d'assaut", "headshot_mult": 3.2,
	"fire_rate": 0.095, "mag_size": 30, "reserve_ammo": 90, "reload_time": 2.2, "range": 175.0,
	"auto": true, "move_speed_mult": 0.92, "recoil_pitch": 0.026, "recoil_yaw": 0.015,
	"base_spread": 0.005, "move_spread": 0.044, "ads_fov": 45.0, "has_scope": false,
	"unscoped_spread": 0.0, "pellets": 1, "pellet_spread": 0.0,
	"ammo_type": "5.56 / 7.62", "ammo_color": Color("#c98a4a"),
	"shot_db": 1.4, "reload_sound": "res://assets/sfx/reload_rifle.ogg",
}
const W_BASE_BULLPUP := {
	"slot": 1, "category": "rifle", "weapon_class": "Fusil bullpup", "headshot_mult": 3.2,
	"fire_rate": 0.09, "mag_size": 30, "reserve_ammo": 90, "reload_time": 2.1, "range": 165.0,
	"auto": true, "move_speed_mult": 0.93, "recoil_pitch": 0.024, "recoil_yaw": 0.013,
	"base_spread": 0.005, "move_spread": 0.040, "ads_fov": 45.0, "has_scope": false,
	"unscoped_spread": 0.0, "pellets": 1, "pellet_spread": 0.0,
	"ammo_type": "5.56 / 7.62", "ammo_color": Color("#c98a4a"),
	"shot_db": 1.0, "reload_sound": "res://assets/sfx/reload_rifle.ogg",
}
const W_BASE_SMG := {
	"slot": 1, "category": "smg", "weapon_class": "Pistolet-mitrailleur", "headshot_mult": 2.5,
	"fire_rate": 0.075, "mag_size": 30, "reserve_ammo": 120, "reload_time": 2.0, "range": 95.0,
	"auto": true, "move_speed_mult": 0.98, "recoil_pitch": 0.013, "recoil_yaw": 0.009,
	"base_spread": 0.009, "move_spread": 0.02, "ads_fov": 48.0, "has_scope": false,
	"unscoped_spread": 0.0, "pellets": 1, "pellet_spread": 0.0,
	"ammo_type": ".45 ACP", "ammo_color": Color("#e0a83c"),
	"shot_db": 0.0, "reload_sound": "res://assets/sfx/reload_rifle.ogg",
}
const W_BASE_PISTOL := {
	"slot": 2, "category": "pistol", "weapon_class": "Pistolet", "headshot_mult": 3.2,
	"fire_rate": 0.18, "mag_size": 12, "reserve_ammo": 36, "reload_time": 1.8, "range": 120.0,
	"auto": false, "move_speed_mult": 1.0, "recoil_pitch": 0.018, "recoil_yaw": 0.008,
	"base_spread": 0.005, "move_spread": 0.025, "ads_fov": 52.0, "has_scope": false,
	"unscoped_spread": 0.0, "pellets": 1, "pellet_spread": 0.0,
	"ammo_type": "9 mm", "ammo_color": Color("#d9b24a"),
	"shot_db": -0.2, "reload_sound": "res://assets/sfx/reload_pistol.ogg",
}
const W_BASE_REVOLVER := {
	"slot": 2, "category": "pistol", "weapon_class": "Revolver", "headshot_mult": 3.2,
	"fire_rate": 0.38, "mag_size": 6, "reserve_ammo": 30, "reload_time": 2.1, "range": 130.0,
	"auto": false, "move_speed_mult": 0.97, "recoil_pitch": 0.05, "recoil_yaw": 0.02,
	"base_spread": 0.004, "move_spread": 0.05, "ads_fov": 50.0, "has_scope": false,
	"unscoped_spread": 0.0, "pellets": 1, "pellet_spread": 0.0,
	"ammo_type": "9 mm", "ammo_color": Color("#d9b24a"),
	"shot_db": -0.1, "reload_sound": "res://assets/sfx/reload_pistol.ogg",
}
const W_BASE_SHOTGUN := {
	"slot": 1, "category": "shotgun", "weapon_class": "Fusil à pompe", "headshot_mult": 1.8,
	"fire_rate": 0.85, "mag_size": 6, "reserve_ammo": 24, "reload_time": 2.8, "range": 45.0,
	"auto": false, "move_speed_mult": 0.92, "recoil_pitch": 0.05, "recoil_yaw": 0.02,
	"base_spread": 0.01, "move_spread": 0.05, "ads_fov": 60.0, "has_scope": false,
	"unscoped_spread": 0.0, "pellets": 8, "pellet_spread": 0.05,
	"ammo_type": "Calibre 12", "ammo_color": Color("#c0503a"),
	"shot_db": 0.1, "reload_sound": "res://assets/sfx/reload_rifle.ogg",
}
const W_BASE_SNIPER := {
	"slot": 1, "category": "sniper", "weapon_class": "Fusil de précision", "headshot_mult": 3.5,
	"fire_rate": 1.35, "mag_size": 5, "reserve_ammo": 25, "reload_time": 2.9, "range": 420.0,
	"auto": false, "move_speed_mult": 0.84, "recoil_pitch": 0.065, "recoil_yaw": 0.014,
	"base_spread": 0.001, "move_spread": 0.085, "ads_fov": 22.0, "has_scope": true,
	"unscoped_spread": 0.065, "pellets": 1, "pellet_spread": 0.0,
	"ammo_type": ".338 / .50", "ammo_color": Color("#7fb8e0"),
	"shot_db": 1.1, "reload_sound": "res://assets/sfx/reload_rifle.ogg",
}

# Catalogue complet des armes à feu de la version web (js/core/config/weapons.js,
# GUN_CATALOG) : 40 armes (29 primaires + 11 secondaires), mêmes noms, modèles,
# sons et statistiques que le web. `shot_db` compense la normalisation des OGG.
const TRAINING_CATALOG := [
	# ---- Fusils d'assaut (9) ----
	{"id": "ak47", "name": "AK-47", "base": "rifle", "model": "q-guns50-assaultrifle-2.glb", "sound": "ak_47_shot.ogg",
		"stats": {"price": 2700, "damage": 36.0, "fire_rate": 0.1, "reload_time": 2.3, "range": 180.0, "move_speed_mult": 0.91, "recoil_pitch": 0.028, "recoil_yaw": 0.018, "shot_db": -0.9},
		"desc": "Il s'agit d'un modèle 3D d'une AK-47 (ou AKM, sa version modernisée), le célèbre fusil d'assaut conçu par Mikhaïl Kalachnikov."},
	{"id": "ar_m4a1", "name": "M4A1", "base": "rifle", "model": "q-guns50-assaultrifle2-1.glb", "sound": "M4A1_shot.ogg",
		"stats": {"price": 3100, "damage": 33.0, "fire_rate": 0.088, "reload_time": 2.1, "range": 170.0, "move_speed_mult": 0.93, "shot_db": 1.4},
		"desc": "Il s'agit d'un modèle 3D d'une M4A1 (ou carabine M4), une arme de la famille des fusils d'assaut AR-15 / M16."},
	{"id": "ar_aks74u", "name": "AKS-47", "base": "rifle", "model": "q-guns50-assaultrifle-4.glb", "sound": "AKS-74U_shot.ogg",
		"stats": {"price": 2300, "damage": 30.0, "fire_rate": 0.08, "reload_time": 2.0, "range": 130.0, "move_speed_mult": 0.96, "shot_db": -0.9},
		"desc": "Il s'agit d'un modèle 3D d'une AKS-47 (ou plus précisément d'une AKMS / AKS-74 selon le calibre, mais le chargeur courbé évoque surtout une AKS-47 / AKM à crosse squelette)."},
	{"id": "ar_g3a3", "name": "PP-19 Vityaz", "base": "rifle", "model": "q-guns50-assaultrifle-1.glb", "sound": "G3A3_shot.ogg",
		"stats": {"price": 3300, "damage": 41.0, "fire_rate": 0.12, "mag_size": 20, "reserve_ammo": 80, "reload_time": 2.4, "range": 200.0, "move_speed_mult": 0.88, "recoil_pitch": 0.032, "shot_db": 1.3},
		"desc": "Ce modèle 3D est basé sur la plateforme AK, mais en version pistolet-mitrailleur (chambrée en 9 mm) et sans crosse. Il ressemble principalement à une PP-19-01 Vityaz (en version compacte/sans crosse), ou à ses équivalents civils de type Draco 9S, KP-9 (Kalashnikov USA) ou Chiappa PAK-9."},
	{"id": "ar_fal", "name": "AK-74M", "base": "rifle", "model": "q-guns50-assaultrifle-5.glb", "sound": "FAL_shot.ogg",
		"stats": {"price": 3400, "damage": 42.0, "fire_rate": 0.11, "mag_size": 20, "reserve_ammo": 80, "reload_time": 2.3, "range": 195.0, "move_speed_mult": 0.89, "recoil_pitch": 0.031, "shot_db": -0.2},
		"desc": "Il s'agit d'une version entièrement noire (en polymère ou synthétique) de la famille des AK, généralement appelée AK-74M (si elle est chambrée en 5,45×39 mm) ou AK-103 (en raison de son chargeur très courbé typique du calibre 7,62×39 mm). On peut aussi la désigner simplement comme une AK-47 / AKM tactique ou moderne."},
	{"id": "ar_m16a1", "name": "AK Draco", "base": "rifle", "model": "q-guns50-assaultrifle-3.glb", "sound": "M16A1_shot.ogg",
		"stats": {"price": 2800, "damage": 35.0, "fire_rate": 0.1, "mag_size": 20, "reserve_ammo": 80, "reload_time": 2.0, "range": 185.0, "shot_db": 1.8},
		"desc": "Il s'agit toujours d'une AK-47 / AKM, mais en version sans crosse (souvent appelée AK Pistol ou Draco dans la culture populaire et les jeux vidéo)."},
	{"id": "ar_m16a4", "name": "M4A1 SOPMOD", "base": "rifle", "model": "q-guns50-assaultrifle2-2.glb", "sound": "M16A4_shot.ogg",
		"stats": {"price": 3000, "damage": 34.0, "fire_rate": 0.092, "reload_time": 2.1, "range": 180.0, "shot_db": 2.8},
		"desc": "Il s'agit toujours d'une M4A1, mais en version tactique / modernisée, souvent appelée M4A1 SOPMOD ou M4A1 RIS (Rail Interface System)."},
	{"id": "ar_mk18", "name": "M4 CQB", "base": "rifle", "model": "q-guns50-assaultrifle2-4.glb", "sound": "Mk18_shot.ogg",
		"stats": {"price": 2600, "damage": 31.0, "fire_rate": 0.085, "reload_time": 1.9, "range": 140.0, "move_speed_mult": 0.95, "shot_db": 2.1},
		"desc": "Il s'agit d'une version ultra-compacte de la M4 / AR-15, généralement appelée M4 Stubby, AR-15 SBR (Short-Barreled Rifle) ou M4 CQB (bien qu'elle n'ait carrément plus de garde-main)."},
	{"id": "ar_xm177", "name": "M4 Patriot", "base": "rifle", "model": "q-guns50-assaultrifle2-3.glb", "sound": "XM177_shot.ogg",
		"stats": {"price": 2500, "damage": 30.0, "fire_rate": 0.082, "reload_time": 1.9, "range": 135.0, "move_speed_mult": 0.96, "shot_db": 0.6},
		"desc": "Il s'agit d'une version sans crosse et à chargeur court de la M4 / AR-15, ce qu'on appelle généralement un AR-15 Pistol (pistolet AR-15) ou une M4 Patriot (un clin d'œil célèbre au jeu vidéo Metal Gear Solid pour une M4 compacte sans crosse)."},
	# ---- Fusils bullpup (3) ----
	{"id": "bp_aug_a1", "name": "AUG 9 mm", "base": "bullpup", "model": "q-guns50-bullpup-1.glb", "sound": "AUG_A1_shot.ogg",
		"stats": {"price": 3000, "damage": 33.0, "fire_rate": 0.09, "range": 170.0, "shot_db": 1.5},
		"desc": "Il s'agit d'un modèle 3D d'une arme de type bullpup (le mécanisme et le chargeur sont situés derrière la poignée pistolet et la détente), fortement inspirée d'un fusil à pompe bullpup ou d'une carabine tactique bullpup, notamment le Kel-Tec KSG (ou UTS-15) avec un chargeur droit de pistolet-mitrailleur/carabine ajouté à l'arrière (comme sur le M17S ou le Steyr AUG 9mm)."},
	{"id": "bp_aug_a3", "name": "AUG 9 mm CQB", "base": "bullpup", "model": "q-guns50-bullpup-2.glb", "sound": "AUG_A3_shot.ogg",
		"stats": {"price": 3200, "damage": 34.0, "fire_rate": 0.088, "reload_time": 2.0, "range": 175.0, "shot_db": 0.5},
		"desc": "Il s'agit exactement du même modèle de base que le précédent (une carabine/pistolet-mitrailleur de type bullpup inspirée du Kel-Tec KSG ou d'une plateforme bullpup 9mm), mais en version compacte / raccourcie (CQB / SBR)."},
	{"id": "bp_tavor", "name": "OTs-14 Groza", "base": "bullpup", "model": "q-guns50-bullpup-3.glb", "sound": "Tavor_21_shot.ogg",
		"stats": {"price": 3000, "damage": 32.0, "fire_rate": 0.086, "reload_time": 2.0, "range": 165.0, "move_speed_mult": 0.94, "shot_db": 1.2},
		"desc": "Il s'agit d'une nouvelle variante du même modèle bullpup que les deux précédents (toujours avec la crosse raccourcie, le corps rectangulaire et le long rail Picatinny supérieur), mais modifiée pour ressembler à un fusil d'assaut bullpup de type AK / 7,62×39 mm (comme un OTs-14 Groza ou un Norinco Type 86S)."},
	# ---- Pistolets-mitrailleurs (5) ----
	{"id": "uzi", "name": "MP9", "base": "smg", "model": "q-guns50-submachinegun-1.glb", "sound": "uzi_MAC-10_shot.ogg",
		"stats": {"price": 1200, "damage": 18.0, "fire_rate": 0.055, "reload_time": 1.8, "range": 70.0, "move_speed_mult": 1.0, "shot_db": -1.1},
		"desc": "Il s'agit d'un modèle 3D d'un pistolet-mitrailleur compact (SMG) ou d'un pistolet de défense personnelle (PDW) moderne, sans crosse."},
	{"id": "smg_mp9", "name": "MP7", "base": "smg", "model": "q-guns50-submachinegun-3.glb", "sound": "MP9_shot.ogg",
		"stats": {"price": 1400, "damage": 20.0, "fire_rate": 0.065, "reload_time": 1.9, "range": 85.0, "move_speed_mult": 1.0, "shot_db": 0.5},
		"desc": "Il s'agit d'une version tactique à crosse rétractable du même pistolet-mitrailleur compact (SMG / PDW) que les deux précédents, toujours fortement inspiré de modèles comme le B&T APC9, le HK MP7 ou le HK UMP / MP5 (pour la configuration crosse/poignée)."},
	{"id": "smg_mat49", "name": "MP5K", "base": "smg", "model": "q-guns50-submachinegun-4.glb", "sound": "MAT-49_shot.ogg",
		"stats": {"price": 1600, "damage": 24.0, "fire_rate": 0.085, "mag_size": 30, "reserve_ammo": 120, "reload_time": 2.1, "range": 100.0, "move_speed_mult": 0.97, "shot_db": -0.5},
		"desc": "Il s'agit d'une variante ultra-compacte à chargeur courbe du même pistolet-mitrailleur (SMG / PDW) que les trois précédents, se rapprochant cette fois d'un HK MP5K, d'un CZ Scorpion EVO 3 (version courte) ou d'un SIG MPX K sans crosse."},
	{"id": "smg_ump45", "name": "UMP-45", "base": "smg", "model": "q-guns50-submachinegun-2.glb", "sound": "UMP-45_shot.ogg",
		"stats": {"price": 1800, "damage": 28.0, "fire_rate": 0.1, "mag_size": 25, "reserve_ammo": 100, "reload_time": 2.2, "range": 105.0, "move_speed_mult": 0.95, "shot_db": -1.4},
		"desc": "Il s'agit d'une version avec crosse (configurée en pistolet-mitrailleur classique) du même modèle que le précédent, toujours fortement inspiré du HK UMP45 / UMP9 ou du B&T APC9."},
	{"id": "mp5", "name": "APC9 Pro", "base": "smg", "model": "q-guns50-submachinegun-5.glb", "sound": "MP5_shot.ogg",
		"stats": {"price": 1500, "damage": 22.0, "fire_rate": 0.08, "reload_time": 2.1, "range": 95.0, "shot_db": 0.0},
		"desc": "Il s'agit d'une version allongée / carabine tactique du même pistolet-mitrailleur (SMG) que les précédents, très proche dans sa silhouette du HK UMP45 / UMP9, du B&T APC9 PRO ou du Grand Power Stribog à garde-main long."},
	# ---- Fusils à pompe (6) ----
	{"id": "shotgun", "name": "Mossberg 590", "base": "shotgun", "model": "q-guns50-shotgun-3.glb", "sound": "Mossberg_590_shot.ogg",
		"stats": {"price": 2000, "damage": 15.0, "range": 45.0, "shot_db": 0.1},
		"desc": "Il s'agit d'un hybride entre les deux fusils à pompe précédents (toujours inspiré du Winchester Model 1897, du Remington 870 ou du Mossberg 500)."},
	{"id": "sg_870", "name": "Remington 870", "base": "shotgun", "model": "q-guns50-shotgun-2.glb", "sound": "Remington_870_shot.ogg",
		"stats": {"price": 1900, "damage": 16.0, "fire_rate": 0.9, "mag_size": 5, "reserve_ammo": 20, "reload_time": 2.7, "range": 46.0, "shot_db": 1.2},
		"desc": "Il s'agit d'une version classique / bois du même modèle de fusil à pompe (calibre 12) que le précédent, toujours inspiré du Winchester Model 1897, du Remington 870 ou du Mossberg 500."},
	{"id": "sg_1897", "name": "Winchester 1897", "base": "shotgun", "model": "q-guns50-shotgun-1.glb", "sound": "Winchester_1897_shot.ogg",
		"stats": {"price": 1800, "damage": 14.0, "fire_rate": 0.7, "mag_size": 5, "reserve_ammo": 20, "reload_time": 3.0, "range": 42.0, "shot_db": 0.4},
		"desc": "Il s'agit d'un modèle 3D d'un fusil à pompe classique (calibre 12), fortement inspiré de modèles emblématiques comme le Remington 870, le Mossberg 500 ou le Winchester Model 1897 (pour le chien apparent à l'arrière)."},
	{"id": "sg_ithaca", "name": "Baikal IZH-18", "base": "shotgun", "model": "q-guns50-shotgun-4.glb", "sound": "Ithaca_37_shot.ogg",
		"stats": {"price": 2100, "damage": 15.0, "fire_rate": 0.8, "mag_size": 1, "reserve_ammo": 24, "reload_time": 2.6, "range": 50.0, "shot_db": 0.2},
		"desc": "Il s'agit d'un modèle 3D d'un fusil de chasse à canon unique (monocoup / à brisure), fortement inspiré de modèles classiques comme le H&R Topper, le Stevens Model 94 ou le Baïkal IZH-18."},
	{"id": "sg_sawedoff", "name": "Canon scié", "base": "shotgun", "model": "q-guns50-shotgun-sawedoff.glb", "sound": "sawedoff_shot.ogg",
		"stats": {"price": 900, "damage": 18.0, "fire_rate": 0.6, "mag_size": 2, "reserve_ammo": 12, "reload_time": 2.2, "range": 28.0, "move_speed_mult": 1.0, "shot_db": 0.3},
		"desc": "Il s'agit d'un modèle 3D d'un fusil à canon scié (à double canon / juxtaposé, aussi appelé sawed-off shotgun ou lupara)."},
	{"id": "sg_shortstock", "name": "Mossberg Shockwave", "base": "shotgun", "model": "q-guns50-shotgun-shortstock.glb", "sound": "Mossberg_500_shotgun.ogg",
		"stats": {"price": 1950, "damage": 15.0, "fire_rate": 0.82, "mag_size": 5, "reserve_ammo": 20, "reload_time": 2.7, "range": 44.0, "shot_db": 0.1},
		"desc": "Il s'agit d'un modèle 3D d'un fusil à pompe compact / à canon scié (aussi appelé Cruiser, Breacher ou Shockwave), fortement inspiré de modèles courts comme le Mossberg 590 Shockwave ou le Remington 870 Tac-14."},
	# ---- Fusils de précision (6) ----
	{"id": "awp", "name": "AWP", "base": "sniper", "model": "q-guns50-sniperrifle-3.glb", "sound": "AWP_sniper_shot.ogg",
		"stats": {"price": 4750, "damage": 112.0, "range": 420.0, "ads_fov": 22.0, "shot_db": 1.1},
		"desc": "Il s'agit d'un modèle 3D d'un fusil de précision à verrou très célèbre, fortement inspiré de l'Accuracy International AWM / AWP (également connu sous le nom de L96A1 ou AW)."},
	{"id": "sn_700", "name": "Remington 700", "base": "sniper", "model": "q-guns50-sniperrifle-1.glb", "sound": "Remington_700_sniper_shot.ogg",
		"stats": {"price": 4300, "damage": 105.0, "fire_rate": 1.2, "reload_time": 2.8, "range": 380.0, "move_speed_mult": 0.86, "shot_db": 0.1},
		"desc": "Il s'agit d'un modèle 3D d'un fusil de précision à verrou (ou carabine de chasse), fortement inspiré de modèles classiques comme le Remington 700, le M24 ou le M40."},
	{"id": "sn_awm", "name": "McMillan TAC-50", "base": "sniper", "model": "q-guns50-sniperrifle-5.glb", "sound": "AWM_sniper_shot.ogg",
		"stats": {"price": 5000, "damage": 120.0, "fire_rate": 1.45, "reload_time": 3.0, "range": 450.0, "move_speed_mult": 0.82, "shot_db": 0.5},
		"desc": "Il s'agit d'une version équipée / complétée du même fusil de précision à verrou sur châssis tactique que le précédent (toujours inspiré d'un Remington 700 ou d'un Savage sur châssis modulaire)."},
	{"id": "sn_m24", "name": "M24", "base": "sniper", "model": "q-guns50-sniperrifle-2.glb", "sound": "M24_sniper_shot.ogg",
		"stats": {"price": 4400, "damage": 108.0, "fire_rate": 1.3, "range": 400.0, "move_speed_mult": 0.85, "shot_db": 1.2},
		"desc": "Il s'agit d'une version tactique / modernisée du même fusil de précision à verrou que le précédent (toujours inspiré du Remington 700, du M24 ou du M40A3/A5)."},
	{"id": "sn_svd", "name": "M40", "base": "sniper", "model": "q-guns50-sniperrifle-6.glb", "sound": "SVD_sniper_shot.ogg",
		"stats": {"price": 3800, "damage": 86.0, "fire_rate": 1.25, "mag_size": 5, "reserve_ammo": 25, "reload_time": 2.9, "range": 350.0, "move_speed_mult": 0.88, "ads_fov": 26.0, "shot_db": 1.9},
		"desc": "Il s'agit d'une version classique / en bois du premier fusil de précision à verrou (ou carabine de chasse) vu un peu plus haut, toujours inspiré du Remington 700 ou du M24 / M40."},
	{"id": "sn_m82", "name": "M2010 ESR", "base": "sniper", "model": "q-guns50-sniperrifle-4.glb", "sound": "Barrett_M82_sniper_shot.ogg",
		"stats": {"price": 5600, "damage": 135.0, "fire_rate": 1.6, "mag_size": 10, "reserve_ammo": 30, "reload_time": 3.2, "range": 480.0, "move_speed_mult": 0.8, "shot_db": 1.4},
		"desc": "Il s'agit d'un modèle 3D d'un fusil de précision à verrou sur châssis tactique (ou carabine de précision modulaire), inspiré de plateformes modernes comme un Remington 700 ou un Savage monté dans un châssis tubulaire, ou encore d'armes de type McMillan TAC-50 / M2010 ESR en version très simplifiée."},
	# ---- Pistolets (6) ----
	{"id": "glock", "name": "Walther PPK", "base": "pistol", "model": "q-guns50-pistol-2.glb", "sound": "Glock_17.ogg",
		"stats": {"price": 200, "damage": 23.0, "fire_rate": 0.145, "mag_size": 17, "reserve_ammo": 51, "reload_time": 1.7, "range": 110.0, "shot_db": -0.2},
		"desc": "Il s'agit exactement du même modèle 3D que le précédent : un pistolet semi-automatique inspiré du Makarov PM, du Colt M1911 ou du Walther PPK."},
	# Pistolet automatique (demande utilisateur) : Glock 18, gâchette bloquée en rafale
	{"id": "pistol_g18", "name": "Glock 18", "base": "pistol", "model": "q-guns50-pistol-5.glb", "sound": "Glock_17.ogg",
		"stats": {"price": 650, "weapon_class": "Pistolet automatique", "auto": true, "damage": 18.0, "fire_rate": 0.055, "mag_size": 17, "reserve_ammo": 51, "reload_time": 1.7, "range": 90.0, "recoil_pitch": 0.022, "recoil_yaw": 0.014, "base_spread": 0.008, "move_spread": 0.03, "ads_fov": 54.0, "shot_db": 0.2},
		"desc": "Il s'agit d'un modèle 3D d'un pistolet semi-automatique compact entièrement noir, toujours basé sur la même carcasse que les modèles précédents de style Makarov PM / Walther PPK / P22, mais avec des détails plus modernes et tactiques."},
	{"id": "usp", "name": "Makarov PM", "base": "pistol", "model": "q-guns50-pistol-1.glb", "sound": "USP_Match_pistol_shot.ogg",
		"stats": {"price": 200, "damage": 28.0, "fire_rate": 0.17, "range": 120.0, "shot_db": -1.8},
		"desc": "Il s'agit d'un modèle 3D d'un pistolet semi-automatique classique, fortement inspiré du Makarov PM, du Colt M1911 (dans une version très simplifiée et compacte) ou du Walther PPK."},
	{"id": "pistol_g19", "name": "Walther P22", "base": "pistol", "model": "q-guns50-pistol-5.glb", "sound": "Glock_19_shot.ogg",
		"stats": {"price": 250, "damage": 22.0, "fire_rate": 0.14, "mag_size": 15, "reserve_ammo": 45, "reload_time": 1.6, "range": 105.0, "shot_db": 1.2},
		"desc": "Il s'agit d'un modèle 3D d'un pistolet semi-automatique compact entièrement noir, toujours basé sur la même carcasse que les modèles précédents de style Makarov PM / Walther PPK / P22, mais avec des détails plus modernes et tactiques."},
	{"id": "pistol_m1911", "name": "M1911", "base": "pistol", "model": "q-guns50-pistol-3.glb", "sound": "M1911_pistol_shot.ogg",
		"stats": {"price": 500, "damage": 34.0, "fire_rate": 0.22, "mag_size": 7, "reserve_ammo": 28, "reload_time": 1.9, "range": 125.0, "shot_db": 0.2},
		"desc": "Il s'agit d'une version tactique / modernisée du même modèle de pistolet semi-automatique que les deux précédents (toujours basé sur un style Makarov / M1911 avec des plaquettes de crosse marron foncé)."},
	{"id": "pistol_p226", "name": "P226", "base": "pistol", "model": "q-guns50-pistol-4.glb", "sound": "P226_pistol_shot.ogg",
		"stats": {"price": 450, "damage": 27.0, "fire_rate": 0.18, "mag_size": 15, "reserve_ammo": 45, "range": 115.0, "shot_db": 0.3},
		"desc": "Il s'agit d'un modèle 3D d'un pistolet semi-automatique moderne en polymère, entièrement noir, qui s'inspire de modèles très courants comme le Sig Sauer P226, le Beretta M9A3, le Glock (pour la carcasse/le rail) ou le HK USP."},
	{"id": "deagle", "name": "Desert Eagle", "base": "pistol", "model": "q-guns50-pistol-6.glb", "sound": "Desert_Eagle_shot.ogg",
		"stats": {"price": 700, "damage": 54.0, "headshot_mult": 3.4, "fire_rate": 0.34, "mag_size": 7, "reserve_ammo": 35, "reload_time": 2.0, "range": 140.0, "move_speed_mult": 0.96, "recoil_pitch": 0.048, "recoil_yaw": 0.016, "base_spread": 0.004, "move_spread": 0.055, "ads_fov": 50.0, "shot_db": 0.3},
		"desc": "Il s'agit d'un modèle 3D d'un pistolet semi-automatique lourd à canon long, fortement inspiré du Desert Eagle (en version tactique / modernisée) ou d'un Auto Mag."},
	# ---- Revolvers (5) ----
	{"id": "rev_python", "name": "Colt Python", "base": "revolver", "model": "q-guns50-revolver-1.glb", "sound": "Colt_Python_shot.ogg",
		"stats": {"price": 900, "damage": 48.0, "shot_db": -0.1},
		"desc": "Il s'agit d'un modèle 3D d'un revolver classique (de type .357 Magnum ou .44 Magnum), fortement inspiré de modèles emblématiques comme le Smith & Wesson Model 29 ou le Colt Python."},
	{"id": "rev_anaconda", "name": "Colt Anaconda", "base": "revolver", "model": "q-guns50-revolver-3.glb", "sound": "Colt_Anaconda_shot.ogg",
		"stats": {"price": 1000, "damage": 52.0, "fire_rate": 0.4, "reload_time": 2.2, "range": 135.0, "shot_db": -0.8},
		"desc": "Il s'agit d'une version tactique / modernisée du même revolver (.357 / .44 Magnum) que le précédent (toujours inspiré du Colt Python ou du Smith & Wesson Model 586/686, ou rappelant des modèles de chasse/tactiques comme le Taurus Raging Bull)."},
	{"id": "rev_m629", "name": "Model 629", "base": "revolver", "model": "q-guns50-revolver-2.glb", "sound": "Model_629_shot.ogg",
		"stats": {"price": 950, "damage": 50.0, "fire_rate": 0.39, "range": 132.0, "shot_db": 1.4},
		"desc": "Il s'agit d'une version légèrement modernisée / plus robuste du même modèle de revolver (.357 / .44 Magnum) que le précédent, toujours inspiré du Colt Python ou du Smith & Wesson Model 586/686."},
	{"id": "rev_detective", "name": "Detective Special", "base": "revolver", "model": "q-guns50-revolver-4.glb", "sound": "Detective_Special_shot.ogg",
		"stats": {"price": 600, "damage": 40.0, "fire_rate": 0.3, "reserve_ammo": 24, "reload_time": 1.8, "range": 100.0, "move_speed_mult": 1.0, "shot_db": -1.4},
		"desc": "Il s'agit d'un modèle 3D d'un revolver à canon court, couramment appelé revolver snubnose (comme le Smith & Wesson Model 36, le Colt Detective Special ou un .38 Special compact)."},
	{"id": "rev_peacemaker", "name": "Peacemaker", "base": "revolver", "model": "q-guns50-revolver-5.glb", "sound": "Peacemaker_shot.ogg",
		"stats": {"price": 850, "damage": 50.0, "fire_rate": 0.45, "reload_time": 2.4, "range": 140.0, "shot_db": 0.5},
		"desc": "Il s'agit d'un modèle 3D d'un revolver à canon long et fin, entièrement noir, qui s'inspire de revolvers de style classique ou militaire comme le Nagant M1895, le Smith & Wesson Model 10 (ou Model 19 à canon fin) ou un revolver de western / police ancienne."},
]

static var _weapons_cache: Dictionary = {}


## Construit (une seule fois) le dictionnaire des armes jouables.
static func weapons() -> Dictionary:
	if not _weapons_cache.is_empty():
		return _weapons_cache
	var bases := {
		"rifle": W_BASE_RIFLE, "bullpup": W_BASE_BULLPUP, "smg": W_BASE_SMG,
		"pistol": W_BASE_PISTOL, "revolver": W_BASE_REVOLVER,
		"shotgun": W_BASE_SHOTGUN, "sniper": W_BASE_SNIPER,
	}
	for entry in TRAINING_CATALOG:
		var w: Dictionary = (bases[str(entry["base"])] as Dictionary).duplicate(true)
		var stats: Dictionary = entry["stats"]
		for k in stats:
			w[k] = stats[k]
		w["id"] = str(entry["id"])
		w["name"] = str(entry["name"])
		w["family"] = str(entry["base"])
		w["desc"] = str(entry.get("desc", ""))
		w["model"] = "res://assets/models/weapons/" + str(entry["model"])
		w["shot_sound"] = "res://assets/sfx/" + str(entry["sound"])
		w["price"] = int(stats.get("price", 0))
		_weapons_cache[w["id"]] = w
	return _weapons_cache


# Sons de tir avec silencieux (WAV fournis par l'utilisateur, convertis en OGG
# et normalisés plus bas que les tirs normaux) — un par famille d'arme.
const SILENCED_SOUNDS := {
	"rifle": "res://assets/sfx/assault_silenced.ogg",
	"smg": "res://assets/sfx/smg_silenced.ogg",
	"sniper": "res://assets/sfx/sniper_silenced.ogg",
	"pistol": "res://assets/sfx/pistol_silenced.ogg",
	"shotgun": "res://assets/sfx/shotgun_silenced.ogg",
}


## Chemin du son silencieux correspondant à l'arme ("" si non disponible).
static func silenced_sound_for(w: Dictionary) -> String:
	var cat := str(w.get("category", ""))
	if bool(w.get("has_scope", false)):
		cat = "sniper"
	return str(SILENCED_SOUNDS.get(cat, ""))


# ---------------------------------------------------------------------------
# Terrain d'entraînement Sable : générateur compact de js/world/map/arenas.js
# (ARENA_CONFIGS.sable) — base FPS avant la grande carte Battle Royale 520 × 520 m.
# ---------------------------------------------------------------------------
const SABLE_ARENA := {
	"id": "sable",
	"name": "Sable II — Terrain d'entraînement",
	"size": 96.0,
	"ring_width": 6.0,
	"seed": 11,
	"ground": "sandGround",
	"road_mat": "asphalt",
	"wall_mat": "wallSandstone",
	"wall_h": 6.0,
	"lanes_x": [-30.0, -10.0, 10.0, 30.0],
	"lanes_z": [-30.0, -10.0, 10.0, 30.0],
	"street_w": 3.6,
	"door_w": 2.2,
	"walls": ["wallSandstone", "wallPlaster", "wallAccent"],
	"heights": [4.0, 4.6, 5.2],
	"site_a": [3, 2],
	"site_b": [1, 2],
	"site_names": ["Site A — Souk", "Site B — Atelier"],
	"site_wall": "wallAccent",
	"site_h": 4.4,
	"site_door_w": 2.8,
	"site_radius": 4.8,
	"crate_mat": "crate",
	"doors": {
		"1,1": "ns",
		"2,1": "ew",
		"2,3": "ew",
		"1,3": "ns",
		"2,2": "ns",
		"0,2": "e",
		"4,2": "w",
		"0,0": "ne",
		"4,4": "sw",
		"2,0": "n",
		"2,4": "s",
	},
	"buy_stations": [[-20.0, 46.8, 0.0], [20.0, -46.8, 3.141592653589793]],
}

# Correspondance touche physique (indépendante de la disposition clavier :
# les touches AZERTY Z/Q/S/D correspondent aux codes physiques W/A/S/D).
const KEY_BINDINGS := {
	"move_forward": [KEY_W, KEY_UP],
	"move_back": [KEY_S, KEY_DOWN],
	"move_left": [KEY_A, KEY_LEFT],
	"move_right": [KEY_D, KEY_RIGHT],
	"sprint": [KEY_SHIFT],
	"jump": [KEY_SPACE],
	"crouch": [KEY_C, KEY_CTRL],
	"tactical_walk": [KEY_ALT],
	"reload": [KEY_R],
	"interact": [KEY_F],
	"scoreboard": [KEY_TAB],
	"tactical_map": [KEY_M],
	"weapon_1": [KEY_1],
	"weapon_2": [KEY_2],
	"pause": [KEY_ESCAPE],
}

const MOUSE_BINDINGS := {
	"shoot": MOUSE_BUTTON_LEFT,
	"aim": MOUSE_BUTTON_RIGHT,
}

# Manette — mapping standard Xbox / PlayStation / générique (js/core/gamepad.js).
# "crouch_pad" est un basculement (B), distinct du maintien clavier "crouch".
const PAD_BUTTON_BINDINGS := {
	"jump": [JOY_BUTTON_A],
	"crouch_pad": [JOY_BUTTON_B],
	"reload": [JOY_BUTTON_X],
	"interact": [JOY_BUTTON_Y],
	"tactical_sprint": [JOY_BUTTON_LEFT_STICK],
	"scoreboard": [JOY_BUTTON_BACK],
	"tactical_map": [JOY_BUTTON_RIGHT_STICK],
	"weapon_1": [JOY_BUTTON_DPAD_UP],
	"weapon_2": [JOY_BUTTON_DPAD_RIGHT],
	"weapon_next": [JOY_BUTTON_RIGHT_SHOULDER],
	"weapon_prev": [JOY_BUTTON_LEFT_SHOULDER],
	"pause": [JOY_BUTTON_START],
}

# Gâchettes analogiques lues comme actions (RT = tirer, LT = viser).
const PAD_AXIS_BINDINGS := {
	"shoot": JOY_AXIS_TRIGGER_RIGHT,
	"aim": JOY_AXIS_TRIGGER_LEFT,
}

# Seuils de déclenchement des gâchettes (0,28 / 0,2 côté web).
const PAD_ACTION_DEADZONES := {
	"shoot": 0.28,
	"aim": 0.2,
}


static func register_inputs() -> void:
	for action in KEY_BINDINGS:
		_bind_keys(action, KEY_BINDINGS[action])
	for action in MOUSE_BINDINGS:
		_bind_mouse(action, MOUSE_BINDINGS[action])
	for action in PAD_BUTTON_BINDINGS:
		_bind_pad_buttons(action, PAD_BUTTON_BINDINGS[action])
	for action in PAD_AXIS_BINDINGS:
		_bind_pad_axis(action, PAD_AXIS_BINDINGS[action])
	for action in PAD_ACTION_DEADZONES:
		InputMap.action_set_deadzone(action, PAD_ACTION_DEADZONES[action])
	_bind_ui_pad()


# Navigation de tous les menus à la manette : Godot ne mappe ni A/B sur
# ui_accept/ui_cancel, ni les directions sur les manettes autres que la n° 0.
# On ajoute donc des liaisons « toutes manettes » (device = -1).
static func _bind_ui_pad() -> void:
	_bind_pad_buttons("ui_accept", [JOY_BUTTON_A])
	_bind_pad_buttons("ui_cancel", [JOY_BUTTON_B])
	_bind_pad_buttons("ui_up", [JOY_BUTTON_DPAD_UP])
	_bind_pad_buttons("ui_down", [JOY_BUTTON_DPAD_DOWN])
	_bind_pad_buttons("ui_left", [JOY_BUTTON_DPAD_LEFT])
	_bind_pad_buttons("ui_right", [JOY_BUTTON_DPAD_RIGHT])
	_bind_pad_axis("ui_up", JOY_AXIS_LEFT_Y, -1.0)
	_bind_pad_axis("ui_down", JOY_AXIS_LEFT_Y, 1.0)
	_bind_pad_axis("ui_left", JOY_AXIS_LEFT_X, -1.0)
	_bind_pad_axis("ui_right", JOY_AXIS_LEFT_X, 1.0)


static func _bind_keys(action: String, keys: Array) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	if not InputMap.action_get_events(action).is_empty():
		return
	for key in keys:
		var ev := InputEventKey.new()
		ev.physical_keycode = key
		InputMap.action_add_event(action, ev)


static func _bind_mouse(action: String, button: int) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	if not InputMap.action_get_events(action).is_empty():
		return
	var ev := InputEventMouseButton.new()
	ev.button_index = button
	InputMap.action_add_event(action, ev)


static func _bind_pad_buttons(action: String, buttons: Array) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var existing := InputMap.action_get_events(action)
	for button in buttons:
		var found := false
		for ev in existing:
			if ev is InputEventJoypadButton:
				var jb := ev as InputEventJoypadButton
				if int(jb.button_index) == int(button) and jb.device == -1:
					found = true
					break
		if found:
			continue
		var jev := InputEventJoypadButton.new()
		jev.device = -1 # toutes les manettes
		jev.button_index = int(button)
		jev.pressed = true
		InputMap.action_add_event(action, jev)


static func _bind_pad_axis(action: String, axis: int, axis_value: float = 1.0) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var existing := InputMap.action_get_events(action)
	for ev in existing:
		if ev is InputEventJoypadMotion:
			var jm := ev as InputEventJoypadMotion
			if jm.axis == axis and jm.device == -1 \
					and ((jm.axis_value >= 0.0) == (axis_value >= 0.0)):
				return
	var jev := InputEventJoypadMotion.new()
	jev.device = -1 # toutes les manettes
	jev.axis = axis
	jev.axis_value = axis_value
	InputMap.action_add_event(action, jev)
