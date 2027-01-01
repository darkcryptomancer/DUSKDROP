# Plan de migration Godot 4.5.1 — DUSKDROP : LAST OPS PROTOCOL

- **Source de vérité** : jeu web Three.js à la racine du dépôt (`js/`, `assets/`, 28 464 lignes JS / 60 fichiers / 118,7 Mo).
- **Cible** : projet Godot 4.5.1 autonome dans `godot/`, rendu `gl_compatibility`.
- **Direction actuelle** : **Battle Royale solo (30 bots) & Duo (15 binômes, coéquipier bot)** sur la grande carte Sable II 520 × 520 m, puis les 3 autres cartes. Les modes 4v4 (tac/dm/ctf, bots d'équipe) sont abandonnés.
- **Cap de développement** : seul le portage Godot évolue. Le jeu web à la racine est gelé et sert de référence (gameplay, assets) ; les points de `ZZZZ-TODO` encore ouverts seront traités via le portage Godot.
- **Légende** : `[x]` fait · `[ ]` à faire. Chaque phase est un livrable jouable avec des critères de validation exécutables (test de fumée, test ciblé ou contrôle visuel).

## Principes directeurs

1. **Portage manuel fidèle**, pas de conversion automatique ni de parité pixel-exacte : on reprend les valeurs,
   formules et structures de données du web (`GAME_CONFIG`, `DROP_CONFIG`, `ZONE_CONFIG`, `ARENA_CONFIGS`, `WEAPONS`, `props.js`, …).
2. **Une phase = un incrément vérifiable** : le test `--smoke` du terrain d'entraînement doit rester vert après chaque phase.
3. **Scènes construites en code** comme côté web (`.tscn` minimaux) tant que le besoin d'édition visuelle n'apparaît pas.
4. **Pas de régression web** : le dossier `godot/` est isolé ; le jeu web reste intact comme référence.
5. **Tester tôt l'export** (phase 7) dès que la boucle BR/Duo est stable, pour éviter les mauvaises surprises
   (templates manquants, compatibilité WebGL 2).

## Vue d'ensemble

| # | Phase | État | Critère de sortie |
| :-- | :--- | :---: | :--- |
| 0 | Socle technique & assets | `[x]` | `--import` OK, scène chargée en headless, 0 erreur de script |
| 1 | Terrain d'entraînement Sable (base FPS) | `[x]` | `-- --smoke` → `[SMOKE] OK` (code 0), manette validée, menu + arène rendus |
| 2 | Finition du terrain d'entraînement (interactions, audio, façades) | `[ ]` | smoke étendu (destruction, vitres, audio) + contrôle visuel comparé au web |
| 3 | Grande carte Sable 520 × 520 m & exploration | `[ ]` | carte chargée en headless, collisions/nav/échelles/rampes validées, 60 fps en vue de jeu |
| 4 | Combat, bots & butin | `[ ]` | 30 bots actifs (15 binômes en Duo), dégâts/plaques/mort/revanche, butin et armurerie validés en headless |
| 5 | Boucle Battle Royale solo & Duo | `[ ]` | partie complète avion → largage → zone de gaz → Top 1 solo/Duo, écran de fin |
| 6 | Méta-jeu, interface & 3 autres cartes | `[ ]` | lobby, boutique/profil/skins, réglages + manette complète, Neige/Métropole/Atoll jouables |
| 7 | Export Windows & Web | `[ ]` | exécutable Windows et build Web lancés et testés |

---

## Phase 0 — Socle technique & assets `[x]`

- Projet `godot/project.godot` : Godot 4.5.1, `gl_compatibility`, 1280×720 (`canvas_items` / `expand`), 60 Hz,
  MSAA 4×, filtrage anisotrope 4×, scène principale `main_menu.tscn`.
- Copie complète des assets web dans `godot/assets/` (677 fichiers), import Godot généré (`.import`).
- Autoload `Game` (`scripts/autoload/game.gd`) : enregistre les actions d'entrée via `GameSettings.register_inputs()`
  (touches physiques : AZERTY et QWERTY fonctionnent sans réglage ; manette Xbox/PlayStation standard) et libère les
  caches de matériaux à la sortie.
- Constantes centralisées dans `GameSettings` (`scripts/core/game_settings.gd`) : `GAME_CONFIG` (dont constantes BR/Duo :
  3 000 $ de départ, largage loadout 2 500 $, rachat 2 000 $, 30 bots, 15 binômes, temps calme 30 s, kill cam 4 s),
  `DROP_CONFIG` et `ZONE_CONFIG` de `gameplay.js`, M4A1 de `weapons.js`, `SABLE_ARENA`, correspondances clavier/souris/manette.
- Lanceurs racine `LANCER_GODOT.bat` et `EDITEUR_GODOT.bat` (import automatique au premier lancement).
- `.gitignore` racine : `godot/.godot/`, `godot/build/`.

**Validation** : `godot --headless --path godot --import` termine sans erreur.

## Phase 1 — Terrain d'entraînement Sable (base FPS) `[x]`

- **Terrain d'entraînement Sable II** (`scripts/map/arena_builder.gd`, `scripts/map/map_materials.gd`) :
  générateur compact de `ARENA_CONFIGS.sable` (96 × 96 m, seed 11) — grille 5 × 5 (`splitBlocks`, ruelles 3,6 m,
  rue périphérique 6 m), 23 blocs + 2 salles de site, hachage 32 bits de `arenas.js` pour le choix mur/hauteur/fenêtres,
  22 portes automatiques (ouverture à 2,6 m, rotation ±0,55π, fermeture par rapprochement à 5,5/s, sans collision),
  11 configurations de portes, sites A/B (rayon 4,8 m), caisses, barils, voitures, palmiers, caisses d'angle,
  matériaux texturés du web (`assets/textures/*.jpg` + normales). Cette base FPS/tir reste le banc de test du portage.
- **Joueur FPS** (`scripts/player/player.gd`) : 1,65 m / 1,12 m accroupi, rayon 0,42 m, gravité 22,
  saut 7,6 m/s, course 7,3, sprint 9,6, course tactique 11,8 (5 s, recharge 0,6/s, minimum 1,0, redémarrage 1,2 s,
  double-Maj), marche tactique 3,6, accroupi 3,1, glissade 0,9 s ×1,28, ADS ×0,68 et FOV 45,
  multiplicateur d'arme 0,93.
- **Manette** (mapping standard Xbox/PlayStation de `js/core/gamepad.js`, enregistré en code) :
  stick gauche analogique (zone morte radiale 0,14, courbe 1,15, marche silencieuse < 0,48, sprint ≥ 0,72),
  stick droit pour la visée (zone morte 0,12, courbe 1,5, point de repos appris contre la dérive, sensibilité 2,2,
  pitch ×0,78, FOV ADS), RT tirer, LT viser, A saut, B accroupi (bascule) / glissade pendant un sprint,
  X recharger, Y interaction (prête pour les phases suivantes), L3 course tactique, Start pause.
  Stick droit/stick gauche lus par `Input.get_joy_axis`, boutons et gâchettes par actions `InputMap`
  (périphérique `-1` = toutes les manettes). Menus : croix/stick + A, B pour reprendre/fermer, focus placé sur
  « REPRENDRE » à l'ouverture de la pause.
- **M4A1** : hitscan 170 m, 33 dégâts (constantes prêtes pour les bots), cadence 0,088 s, 30/90, rechargement 2,1 s,
  dispersion 0,005 + 0,044 × vitesse (×0,7 accroupi, ×0,55 ADS), recul 0,026/0,015 récupéré,
  viewmodel GLB `q-guns50-assaultrifle-1.glb` (longueur 0,86, preset `rifle` [0,14 ; −0,15 ; −0,34], rot Y π/2,
  centré, root hanche (0,20 ; −0,18 ; −0,40)), viseur point rouge procédural et ADS centrée style CoD (œilleton
  calé sur l'axe caméra à 0,30 m, FOV 45, réticule masqué, vignette, recul visuel neutralisé), sans bras ni mains (`scripts/player/viewmodel_extras.gd`), éclair de bouche additif étoilé + cœur (60 ms), douilles éjectées
  (laiton, gravité/rebond, pool 36), impacts de balles procéduraux (trou irrégulier + éclat + fissures + poussière),
  warmup anti-freeze au chargement (matériaux précompilés, pools poussière/éclats recyclés, sons pré-décodés),
  blocage d'arme contre les murs (rayon 1,35 m : l'arme se relève), sons `M4A1_shot.ogg`, `reload_rifle.ogg`,
  `player_jump.ogg` (saut), `Fast_tactical_slide.ogg` (glissade), `up_to_metal_ladder.ogg` (échelle),
  pas `step_sand/stone_1..3.ogg`, échelles grimpables (4 sur les façades extérieures, montée 3,4 m/s, bascule toit,
  descente, saut pour quitter).
- **HUD & pause** (`scripts/ui/hud.gd`, `scripts/ui/crosshair.gd`, `scripts/ui/radar.gd`, `scripts/game/arena.gd`) :
  HUD web complet — voiles (dégâts, flash, gaz, lunette), réticule vert dynamique, hitmarker, radar 2D 168 px
  (murs/caisses/portes, sites, boutiques, largages, C4, zone, bots clampaient au bord), nom de zone, score mini BR,
  badge manette, killfeed, direction des dégâts, bannière de round, confirmation d'élimination, état à terre,
  prompt d'action, largage, C4 (portée/amorcée), vitals, barre d'armes, munitions, jauge de course tactique,
  tableau des scores BR (Tab / Back manette), carte tactique plein écran (`scripts/ui/tacmap.gd`, M / R3),
  compteur FPS, aides clavier, pause Échap/Start (Reprendre / Retour au menu / Quitter), ambiance d'entraînement en
  boucle `military_training_ground_ambient.wav` (WAV 30 s, boucle avant).
- **Terrain vivant** : 2 boutiques 3D (`BuyStation` : comptoir, écran vert, auvent, panneau `SHOP`), 49 vitres
  cassables au tir ou au contact (16 éclats + son `window_glass_broken.ogg`), 4 échelles grimpables vers les toits,
  6 affiches murales décoratives (`wall_target.jpeg` / `wall_target_2.jpeg`, sans collider), 1 grand panneau unique
  `training_room_poster.jpeg` « TRAINING GROUND » encadré face au spawn et 12 cibles
  d'entraînement `target.png` agrandies (1,28 × 1,71 m) dans les pièces (tombent au tir : trou d'impact, chute/rebond, son + hitmarker),
  éclairage ACES Filmic adouci (ambiance 0,32, soleil 0,72, fill 0,20, exposition 0,84) pour éviter les murs brûlés.
  Le terrain d'entraînement 96 × 96 m reste conservé dans le projet comme terrain de jeu principal.
- **Boutique & loadout d'entraînement** (`scripts/ui/shop_menu.gd`, `GameSettings.weapons()`) : arsenal complet de la
  version web — 41 armes jouables (les 40 armes à feu de `weapons.js` + le Glock 18 automatique, 29 primaires + 12
  secondaires dans des listes défilantes), sélection immédiate à la boutique (F / Y près d'un comptoir),
  changement 1/2, R1/L1 ou croix haut/droite, lunettes AWP/SVD avec scope HUD (les modèles ont déjà leur lunette),
  finitions par arme (palettes dédiées + alias par famille, matériaux brillants), sans culasse procédurale, douilles
  éjectées près de la carcasse, sons de tir OGG normalisés (crête -1 dBFS, RMS homogène par famille) + pompe/culasse
  différées, **munitions infinies** activables dans la boutique (réserve ∞). Éclairage dédié du viewmodel (lumière clé
  chaude + contre-jour froid, calque 2) pour des reflets nets façon vitrine d'armurerie.
- **Souk, sols & ciel** : étals, auvents, tapis, jarres, sacs, lanternes ; textures de sols CC0 Poly Haven
  (`aerial_sand`, `clean_asphalt`, `concrete_pavers`, `brown_floor_tiles`, `concrete_floor_01`) avec normales ;
  nuages dérivants et volées d'oiseaux (`scripts/game/sky_life.gd`).
- **Destruction & audio** : 37 caisses/barils destructibles avec pool de 120 débris, impacts métal/bois/poussière
  selon la surface (`collider_surfaces`), son de porte automatique synthétisé, sons d'impact métal.
- **Performance** : fusion statique des maillages par matériau, culling des lampes, HUD optimisé (cache labels/couleurs).
- **Menu principal** (`scripts/ui/main_menu.gd`) : `lobby_background.webp`, vignette `thumb_map_sable_2.webp`,
  `menu_theme.ogg`, boutons Jouer / Quitter, navigation clavier/manette.
- **Page de chargement** (`scenes/loading.tscn`, `scripts/ui/loading_screen.gd`) : style `#match-loading` web
  (carte « PRÉPARATION DE LA PARTIE / SABLE II », barre de progression animée, spinner, pourcentage, étapes),
  construction progressive de l'arène via `set_progress` puis fondu quand la partie est prête ; test dédié
  `tests/smoke_loading.gd`.
- **Environnement** : ciel procédural, brume sableuse, soleil à ombres 4 cascades, contre-jour bleuté,
  lampes OmniLight3D dans les intérieurs.
- **Tous les menus à la manette** : le menu principal et la pause sont pilotables à la manette (croix/stick gauche
  pour le focus, A pour valider, B pour reprendre/fermer), grâce aux liaisons `device = -1` ajoutées à
  `ui_accept`, `ui_cancel` et `ui_up/down/left/right` (Godot ne mappe A/B que dans les actions de jeu et les
  directions que sur la manette 0). Convention pour les futurs menus : focaliser le premier bouton à l'ouverture,
  libérer le focus à la fermeture, n'utiliser que les actions `ui_*`.
- **Test de fumée** `arena.tscn -- --smoke` : 22 portes, ≥ 400 colliders, contact sol, déplacement, ADS centrée
  (œilleton caméra (0,0,−0,30), FOV 45), tir (éclair étoilé + cœur, douilles, impacts), rechargement, HUD
  (widgets web + tableau des scores Tab / Back manette), blocage d'arme contre un mur, carte tactique R3,
  2 boutiques, vitres cassables (rayon, bris, contact, éclats+son), 7 affiches (dont le panneau TRAINING GROUND) + 12 cibles (rayon, chute),
  métal/destruction (37 caisses/barils, débris), boutique/loadout (MP5, AWP, secondaire, munitions infinies),
  porte auto + son, saut + sons saut/glissade, liaisons
  manette présentes (22/22 : boutons, gâchettes, armes croix, navigation `ui_*`), simulation d'entrées manette (A saut, RT tir,
  X rechargement, B accroupi, Start → pause, croix + A sur REPRENDRE, B reprend), montée d'une échelle jusqu'au toit ;
  sortie 0/1. Test menu : `-s res://tests/smoke_menu.gd` (focus initial JOUER, croix et stick gauche bas/haut).
  Captures : `-s res://tests/capture_shots.gd` (non headless, PNG 1280×720 dans le dossier temp : hanche, ADS,
  carte tactique, rechargement, tir, douille, scoreboard, widgets HUD, boutique, blocage mur, impacts, menu).
- **Affichage** : lancement en mode fenêtré 1280 × 720 (`display/window/size/mode=0` dans `project.godot`) ;
  icône du jeu `icon.png` / `icon.ico` (`config/icon`, `config/windows_native_icon`).
- **Validation** : `[SMOKE] OK`, `[SMOKE MENU] OK` et `[SMOKE LOADING] OK` code 0 ; captures rendues (menu + arène) contrôlées ; manette
  validée en headless par simulation d'événements `InputEventJoypadButton` / `InputEventJoypadMotion`.

## Phase 2 — Finition du terrain d'entraînement : interactions, audio & façades `[ ]`

Objectif : le terrain d'entraînement se comporte et se voit comme sur le web, hors entités.

- **Destructibilité** : caisses cassables (`_addBreakableCrate` / `_breakObject`, sons `playWoodBreak`),
  barils métalliques, fragments et retrait des colliders ; vitres cassables (`windowGlass`) au tir.
- **Décors Quaternius** : portage de `_addEnvBuildingShell` (façades des 229 GLB `assets/models/env/`, alias
  `env-assets.js`, métriques `env-building-metrics.js`) et de `_envFurnishRoom` (mobilier intérieur),
  aujourd'hui ignorés pour la base.
- **Audio spatialisé** : `AudioStreamPlayer3D` pour pas/portes/impacts, mixage proche de `audio.js`, ambiance.
- **Rendu** : ciel dégradé proche du canvas web (`textures.js`), intensités/teintes exactes de `materials.js`,
  réglages graphiques (ombres, qualité) dans un premier onglet Paramètres.
- **Détails** : effets d'impact par matériau (étincelles métal, poussière sable), sons de porte, ADS : masque/vignette
  et position du viewmodel affinée, glissade et accroupi : transitions caméra, secousses manette (`Input.start_joy_vibration`).
- **Validation** : smoke étendu (destruction d'une caisse, d'un baril, d'une vitre, porte entendue), captures
  comparatives web/Godot des mêmes points de vue, 0 erreur d'import.

## Phase 3 — Grande carte Sable 520 × 520 m & exploration `[ ]`

Objectif : porter la carte Battle Royale d'origine (`js/world/map/TacticalMap.js`, `maps.js`, `zones/*`) et sa
navigation, sans encore de bots ni de boucle de partie.

- **Pipeline de carte** : `_buildSkyAndLighting`, `_buildGroundAndStreets`, `_buildBuildings`, `_buildProps`,
  `_buildKitDistricts`, `_buildBeachZone`, `_buildAirportZone`, `_buildHillsZone`, `_buildOutskirts`,
  `_buildOuterRing`, `_buildCivicZone`, `_buildDecals`, `_buildBuyStations`, `_buildNavGraph`.
- **Contenu** : 520 × 520 m, quartiers/zones (centre, site A/B, plaza, terminal, hangar, piste, plage, collines,
  périphérie, anneau extérieur), bâtiments visitables multi-étages (caserne, commissariat, banque, hôtel, etc.),
  échelles, rampes, toits, portes automatiques/condamnées, stations d'achat.
- **Collisions & navigation** : collisions AABB/dalles/plafonds (équivalent `resolvePosition`, `hitCeiling`),
  graphe de navigation A* (`nav.js`), grille spatiale, `surfaceHeightAt`, `rampHeightAt`.
- **Rendu & performance** : matériaux/textures de `materials.js` et `textures.js`, bake par matériau, `VisibilityRange`,
  brume et distance d'affichage adaptées à 520 m ; décors Quaternius de la phase 2 réutilisés.
- **Validation** : chargement de la carte en headless sans erreur (< 10 s), comptage colliders/nœuds/portes,
  parcours scripté sol → toit → échelle → rampe → intérieur, chemin A* valide entre POI, 60 fps visé en vue de jeu,
  smoke du terrain d'entraînement toujours vert.
- **État (01/01/2027) — première tranche Sable II livrée (item 46)** : échelle portée à **1200 × 1200 m**
  (zone utile 1000 × 1000, 36 chunks de 200 m, 15 POI + oasis) via `data/maps.json`,
  `scripts/map/sable2_generator.gd` et `scripts/map/sable2_builder.gd` ; bake par chunks
  (`res://maps/baked/sable/chunk_x_z.scn` + `manifest.json`, `tools/bake_map.gd`), streaming threadé
  3 × 3 avec déchargement, collisions trimesh par chunk, `NavigationRegion3D` connexe par POI, GLB
  Innerscene intégrés (`assets/models/env/innerscene/`), 13 bâtiments visitables par POI (8–12 par POI,
  1–4 étages, escaliers/échelles, portes/portes condamnées, vitres, coffres, stations d'achat).
  Check C5 : `tests/test_maps.gd`. Reste pour clore la phase : boucle BR runtime (largage, bots,
  zone de gaz, butin au sol) et les 3 autres cartes à la même échelle.
- **Refonte visuelle & fluidité (01/01/2027)** : kit routier Innerscene (modules two-lane avec trottoirs
  et marquages, carrefours fusionnés, passages piétons), ponts Innerscene (arche de pierre, passerelle
  piétonne), décor lointain en anneaux de dunes/mesas/montagnes, textures CC0 Poly Haven
  (`godot/assets/textures/sable/`), shader d'eau animé, façades détaillées et toits garnis, escaliers en
  marches dégagés des murs, mobilier intérieur procédural cohérent, identité visuelle par POI
  (aérodrome, port, village côtier, hôtel, marché, centre, caserne, hôpital, gare, ateliers,
  observatoire…), alerte hors zone rouge + voix TTSMP3 FR/EN, correctif de l'artefact solaire noir
  (`fill.sky_mode = LIGHT_ONLY`). Performance : fusion GLB + alias de matériaux, 5 chunks rendus sur 9,
  instanciation étalée → 60 fps stables, 698 draw calls / 406 k primitives (`tests/bench_sable.gd`).
- **3e passe qualité (01/01/2027)** : voirie entièrement procédurale fusionnée (asphalte sombre,
  trottoirs pavés clairs, marquages surélevés, carrefours/passages piétons propres), relief
  jouable `terrain_h` + heightfield (dunes jusqu'à ~8 m), parvis sable clair + places réduites,
  couvert végétal MultiMesh densifié (métadonnées réappliquées au chargement), fenêtres
  franchissables, pignons de toit fermés, escaliers descendables (trémie en fente + rampe),
  véhicules Quaternius détaillés, tuyaux au sol, grue portuaire contreventée, mipmaps/anisotropie
  sur les textures 3D (fin du scintillement), préchargement des 36 chunks pendant l'écran de
  chargement. Mesures : 60 fps, 735 draw calls / 535 k primitives, 36 chunks ≈ 121 Mo, 0 hors
  budget (`tests/bench_sable.gd`, `tests/capture_sable.gd`).
- **4e passe qualité + mode création (01/01/2027)** : toutes les fenêtres cassables (MultiMesh
  vitres + tests OBB contact/balles), herbe texturée alpha + vrais buissons/rochers MultiMesh
  (budget triangles respecté), tous les chunks du 3 × 3 visibles (plus de pop près des coins),
  frontière de zone en pointillés rouges, identifiants de bâtiments + coordonnées HUD + grille F9,
  mode Création F8 (`sable_editor.gd` : objet en main façon Icarus — souris capturée pour viser,
  vol WASD avec l'objet devant soi, clic gauche poser, clic droit/Échap reposer ; échelle par
  défaut normalisée par type + molette/curseur Taille 0,1–8× ; pose/déplacement/copie/suppression/
  rotation, sauvegarde `user://sable_editor_layout.json`, bibliothèque GLB Innerscene +
  téléchargement URL/import local via `GLTFDocument`). Mesures : 60 fps, 843 draw calls / 579 k primitives,
  36 chunks ≈ 120 Mo, 0 hors budget.

## Phase 4 — Combat, bots & butin `[ ]`

Objectif : entités de combat fidèles au web (Battle Royale/Duo), réutilisables pour le terrain d'entraînement.

- **Armurerie** : portage de `WEAPONS` (`js/core/config/weapons.js`), modèles GLB Guns50 (`WeaponModels.js`),
  viewmodel, rechargement, recul, dispersion, lunettes, armes de mêlée, grenades/mines, skins de base.
- **Agents & IA** : portage de `BotAgent` / `BotAI` / `BotModel` (`js/entities/bots/`), modèles et animations de
  personnages (`assets/models/characters/`), états repos/marche/course/accroupi/tir/rechargement/glissade/mort,
  détection, ligne de vue, couverture/fuite (blessé < 40 % PV), anti-blocage, course tactique (2,5 s de repos,
  ×1,34), glissade (cooldown 6,5 s), échelles et toits.
- **Dégâts & survie** : hitbox tête ×3,2, dégâts par arme, armure/plaques (`plate_time` 1,0 s), agonie 10 s,
  suicide (G maintenu / B manette), mort, killfeed, tableau des scores, radar/minimap des bots proches.
- **Butin** : portage de `loot.js` (armes/munitions/soins/plaques au sol et dans les bâtiments, caisses en bois,
  stations d'achat, largage de loadout à 2 500 $, achat de retour 2 000 $, monnaie de départ BR 3 000 $).
- **Validation** : test headless 30 bots + joueur pendant 60 s (déplacement, portes, tirs, dégâts, morts) sans erreur ;
  simulation d'un duel joueur/bot (tête, plaques, agonie) ; butin ramassable ; smoke existant vert.

## Phase 5 — Boucle Battle Royale solo & Duo `[ ]`

Objectif : partie BR/Duo complète et terminable, boucle joueur de bout en bout.

- **Avion & largage** (`js/game/drop.js`, `DROP_CONFIG`) : altitude 190 m, vitesse 42 m/s, demi-envergure 245 m,
  offset max 110 m, chute libre 21–58 m/s (glisse 19, piqué 7, strafe 9), ouverture auto à 38 m ou manuelle
  (min 4 m), voile (chute 7,5, avant 13, strafe 6), descente bots 8 m/s, atterrissage sur toits, dégâts de chute.
- **Zone de gaz** (`js/game/zone.js`, `ZONE_CONFIG`) : rayon initial 400 m, bornes ±235 m, 5 phases
  (attente 50/38/30/24/18 s, fermeture 32/28/24/18/14 s, rayons 200/120/60/24/6 m, dégâts 2/4/7/12/20 pv/s),
  affichage cercle/zone sûre et avertissements.
- **Déroulement** (`js/game/match.js`, `js/game/DuskdropGame.js`) : 30 bots en solo, 15 binômes en Duo
  (coéquipier bot : suit, ramasse, réanime, partage le largage de loadout), temps calme 30 s, largages aériens,
  caisses de loadout, réanimation Duo, kill cam 4 s, condition de victoire Top 1, écran de fin animé et scène de
  victoire (`Victory`, `menu_theme.ogg`, `Joyful_crowd_cheering.ogg`).
- **HUD BR/Duo** : compteur d'équipes/vivants, gaz, argent, plaques, loadout, killfeed, minimap, marqueur coéquipier.
- **Validation** : partie solo simulée jusqu'à la victoire (ou mort) et partie Duo avec coéquipier bot, 0 erreur ;
  la zone blesse et se referme selon `ZONE_CONFIG` ; le largage/parachute se pose sur sol et toit ; réanimation Duo ;
  scène Top 1 solo et Duo ; smoke existant vert.

## Phase 6 — Méta-jeu, interface & 3 autres cartes `[ ]`

- **Lobby façon Warzone** (référence : `js/game/lobby.js`, `MAIN_MENU_MARKUP`) : barre supérieure
  LOBBY / ARMURERIE / OPÉRATEURS / PERSONNALISATION / PASSE / ÉVÉNEMENT / BOUTIQUE / PROFIL / PARAMÈTRES,
  rotation de carte, défis, cartes de mode SOLO / DUO, vitrine et modèle 3D d'opérateur, stand de tir.
- **Armurerie & boutique** : catalogue complet, achats/skins/camos/réticules/chargeurs, accessoires, aperçu 3D,
  loadout actif, 17 skins d'arme et 6 réticules du web.
- **Profil persistant** : `user://profile.json` (crédits, XP, niveau, inventaire, loadout, défis, passe) avec
  versionnement/migration, équivalent de `profile.js` (profils Invité/Administrateur).
- **Réglages & accessibilité** : sensibilité souris/manette (2,2 par défaut), aim-assist, inversion, volumes,
  qualité, langue FR/EN (`i18n.js` / `tr()`), annonceur vocal (`voice.js` / `VOICES/manifest.json`), vibration,
  aide à la visée manette de `player.js` (ralentissement ×0,56 dans un cône de 15°, portée 55 m, ligne de vue).
- **Autres cartes** : portage de `_buildMapNeige` (Alpes de Givre), `_buildMapMetropole`, `_buildMapAtoll`
  (`maps.js`, `zones/*`) avec leurs ambiances, POI, bâtiments multi-étages, échelles, rampes et butin.
- **Validation** : parcours complet sans souris obligatoire (clavier + manette), profil sauvegardé/rechargé,
  achats/skins appliqués, aucune chaîne non traduite, les 4 cartes chargées et jouables en BR/Duo.

## Phase 7 — Export Windows & Web `[ ]`

- Installer les **templates d'export 4.5.1** correspondant exactement à l'éditeur (Gestionnaire de modèles ou TPZ).
- Créer les préréglages d'export dans l'éditeur :
  - *Windows Desktop* → `godot/build/windows/Duskdrop.exe` ;
  - *Web* → `godot/build/web/index.html` (vérifier que `gl_compatibility` et l'export WebGL 2 passent ;
    si threads indisponibles chez l'hébergeur, désactiver les threads ; prévoir en-têtes COOP/COEP si nécessaire).
- Script de build reproductible (`godot/build.ps1` ou `.bat`) appelant :
  `godot --headless --path godot --export-release "<preset>" godot/build/...`.
- Tester l'exécutable Windows et la build Web dans un navigateur (clavier/souris, manette, musique, pause, perf).
- Mettre à jour `README.md`, `PLAN_MIGRATION.md` et `0.PROJECT_MAP.md` (section Godot définitive).

**Validation** : `godot/build/windows/Duskdrop.exe` se lance par double-clic ; la build Web se charge
dans Chrome/Brave sans erreur console et une partie BR/Duo y est jouable ; `--smoke` reste vert.

---

## Ordre recommandé pour la suite

1. **Phase 2** (finition du terrain d'entraînement/audio) : consolide la base visuelle et sonore avant la grande carte.
2. **Phase 3** (grande carte Sable 520 × 520 m) : cœur du Battle Royale, avec navigation et collisions.
3. **Phase 4** (armurerie, bots, combat, butin) : entités et règles de survie.
4. **Phase 5** (boucle BR solo & Duo) : avion, largage, zone, coéquipier, victoire Top 1.
5. **Phase 6** (méta-jeu, interface, manette complète, autres cartes) : une fois la boucle BR stable.
6. **Phase 7** (export) : à déclencher dès la fin de la phase 5 pour un premier retour terrain, puis à répéter.

## Suivi de validation continue

À chaque incrément, exécuter au minimum :

```powershell
& 'D:\Godot_v4.5.1-stable_win64.exe' --headless --path godot --import
& 'D:\Godot_v4.5.1-stable_win64.exe' --headless --path godot res://scenes/arena.tscn -- --smoke   # code 0 attendu
& 'D:\Godot_v4.5.1-stable_win64.exe' --headless --path godot -s res://tests/smoke_menu.gd          # [SMOKE MENU] OK, code 0
```

Et compléter par un test dédié à la phase en cours (à ajouter au fur et à mesure dans `godot/tests/`).
