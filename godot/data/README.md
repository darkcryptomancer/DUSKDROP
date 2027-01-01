# Données du jeu — `godot/data/`

Source de vérité des données **tabulaires** du portage Godot (item 1 de
`TODO-PLAN.md`). Chargées une seule fois au premier accès par `GameData`
(`godot/scripts/core/game_data.gd`), avec cache statique.

| Fichier | Contenu | Statut |
| :--- | :--- | :--- |
| `weapons.json` | 7 bases de famille + 41 armes du catalogue + loadout de départ + correspondance silencieux | ✅ |
| `audio.json` | registre de tous les sons (178 entrées : 41 armes, objets, impacts, déplacements, 78 voix FR/EN, 3 musiques, ambiances, UI) | ✅ |
| `gameplay.json` | `game` (BR solo 60 bots / Duo 25 binômes, item 38), `drop`, `zone` (5 phases, rayon initial 455), vie et FOV joueur | ✅ |
| `maps.json` | budgets et métadonnées des cartes jouables : `maps.sable` (Sable II 1200 m, zone utile ±500, 36 chunks de 200 m, 15 POI, zone, trajectoires, spawns, stations d'achat, GLB Innerscene) | ✅ |
| `attachments.json`, `skins.json`, `loot.json` | à créer quand les systèmes correspondants arrivent (phase 3/6) | ⏳ |

## Conventions

- **JSON strict** : pas de commentaires, pas de virgule finale, pas de constantes.
  Chaque fichier porte `"schema": 1` (à incrémenter si le format change).
- **Identifiants** : `snake_case` ASCII (`ak47`, `m4a1_shot`, `step_sand_1`).
  `audio.json` et les listes d'armes ne doivent contenir aucun doublon
  (vérifié par les tests).
- **Sons par identifiant** : les armes référencent `shot_audio` / `reload_audio`
  (clés de `audio.json`), jamais un chemin de fichier. `GameData` résout le
  chemin `res://assets/sfx/<catégorie>/<id>.ogg` et le bus.
- **Couleurs** : chaîne hexadécimale `"#c98a4a"` (convertie en `Color` par
  `GameData`). Les couleurs ne survivent pas à `JSON.stringify` tel quel.
- **Nombres** : JSON ne distingue pas `int` et `float`. `GameData` reconvertit
  les clés entières (`slot`, `mag_size`, `reserve_ammo`, `pellets`, `price`,
  `br_start_money`, `br_bot_count`…) pour garder les mêmes types qu'avant.
- **Modèles** : `model` dans `weapons.json` est relatif à
  `res://assets/models/weapons/`.

## Schémas

### `audio.json`

```json
{
  "schema": 1,
  "buses": ["Master", "Music", "SFX", "UI", "Voice", "Ambient"],
  "sounds": {
    "m4a1_shot": { "path": "res://assets/sfx/weapons/m4a1_shot.ogg", "bus": "SFX", "category": "weapons", "loop": false }
  }
}
```

- `buses` doit correspondre aux bus de `godot/default_bus_layout.tres`.
- `category` : `weapons`, `impacts`, `movement`, `characters`, `objects`,
  `ambience`, `ui`, `voice`, `music`.
- `loop: true` active la boucle au chargement via `GameData.load_audio(id)`
  (musiques, ambiances, `tactical_loop`).
- Arborescence des fichiers : `assets/sfx/weapons/`, `impacts/`, `movement/`,
  `characters/`, `objects/`, `ambience/`, `ui/`, `VOICES/{FR,EN}/` et
  `assets/music/`. Tout `.ogg` présent sous `assets/sfx` ou `assets/music` doit
  être déclaré ici (test C6) ; aucun `.wav`/`.mp3` ne doit subsister.
- `assets/sfx/VOICES/manifest.json` est l'ancien manifeste web ; il est
  conservé mais **supplanté** par `audio.json` (mêmes identifiants).

### `weapons.json`

```json
{
  "schema": 1,
  "starting_loadout": { "primary": "ar_m4a1", "secondary": "usp" },
  "silenced_audio": { "rifle": "assault_silenced", "smg": "smg_silenced", "sniper": "sniper_silenced", "pistol": "pistol_silenced", "shotgun": "shotgun_silenced" },
  "bases": {
    "rifle": { "slot": 1, "category": "rifle", "ammo_color": "#c98a4a", "reload_audio": "reload_rifle", "...": "..." }
  },
  "weapons": [
    { "id": "ar_m4a1", "name": "M4A1", "base": "rifle", "model": "q-guns50-assaultrifle2-1.glb",
      "shot_audio": "m4a1_shot", "stats": { "price": 3100, "damage": 33.0 }, "desc": "…" }
  ]
}
```

- `stats` surcharge la base ; `id`, `name`, `base`, `model`, `shot_audio`,
  `desc` (français) et `desc_en` (anglais) sont propres à l'arme. Les deux
  descriptions sont obligatoires et affichées par
  `GameData.localized_weapon_desc(w)` selon la langue active (EN par défaut).
- `GameSettings.weapons()` renvoie le dictionnaire complet attendu par les
  appelants (`shot_sound`/`reload_sound` en chemins `res://`, `ammo_color` en
  `Color`, `family` = base, `shot_audio`/`reload_audio` conservés).
- Le son silencieux d'une arme est résolu par famille (`category`, ou
  `sniper` si `has_scope`) via `GameSettings.silenced_sound_for(arme)`.
- Les constantes 4v4 abandonnées (`max_rounds`, `team_size`…) n'ont pas été
  reportées.

### Évolution future : composants et stats dérivées

Les `stats` de `weapons.json` sont les **stats de base** de chaque arme, **sans
aucun composant équipé** (elles incluent désormais explicitement le recul
`recoil_pitch` / `recoil_yaw` propre à chaque arme). Lorsque le système de
composants (pièces jointes) sera implémenté (items 21 et 26 de `TODO-PLAN.md`,
`attachments.json` à créer), **les stats effectives en jeu dépendront des
composants attachés à l'arme**.

Règles prévues pour cette évolution :

- **Ne jamais modifier `weapons.json` ni le cache `GameData._weapons_cache`** à
  l'exécution. Les stats de base restent la référence, éventuellement affichées
  comme point de comparaison dans l'armurerie.
- `attachments.json` décrira chaque composant avec un bloc `modifiers` appliqué
  aux clés de `stats` : `damage`, `fire_rate`, `reload_time`, `mag_size`,
  `reserve_ammo`, `range`, `recoil_pitch`, `recoil_yaw`, `base_spread`,
  `move_spread`, `ads_fov`, `move_speed_mult`, `shot_db`, `pellet_spread`,
  `pellets`, `headshot_mult`, et éventuellement `has_scope` / `auto` /
  `reload_mode`. Exemple de format envisagé :

```json
{
  "id": "extended_mag",
  "type": "magazine",
  "modifiers": {
    "mag_size": { "op": "add", "value": 10 },
    "reload_time": { "op": "mul", "value": 1.15 },
    "move_speed_mult": { "op": "mul", "value": 0.96 },
    "recoil_pitch": { "op": "mul", "value": 0.92 },
    "recoil_yaw": { "op": "mul", "value": 0.92 }
  }
}
```

- Opérations supportées : `add` (somme), `mul` (produit), `set` (valeur
  absolue, pour les booléens/énumérations comme `has_scope`, `auto`,
  `reload_mode`). Formule déterministe par statistique :
  `effective = (base + somme(add)) * produit(mul)` puis `set` éventuel, enfin
  bornage (`recoil_* >= 0`, `mag_size >= 1`, `ads_fov` dans une plage valide,
  `fire_rate`/`reload_time` minimaux positifs). Les entiers (`mag_size`,
  `reserve_ammo`, `pellets`) sont arrondis après calcul.
- Une fonction centrale (par exemple `GameData.effective_weapon(wid, component_ids)`
  ou `GameSettings.weapon_with_attachments(...)`) retournera une **copie**
  dérivée de l'arme avec les stats effectives ; le cache de base reste intact.
  Les consommateurs devront passer par cette copie : `player.gd` (tir, recul,
  dispersion, rechargement, ADS, cadence, dégâts, portée, vitesse), les fiches
  boutique/loadout (affichage des valeurs effectives, avec +/- par rapport à la
  base), et les tests. `GameData.weapons()` / `GameSettings.weapons()`
  continuent aujourd'hui de renvoyer les stats de base tant que les composants
  ne sont pas implémentés.
- Le coût (`price`) n'est pas une stat de combat modifiable par composant ; il
  reste géré par la boutique/le déblocage.
- `armes_corrige.json` (racine) a servi de référence pour appliquer les stats de
  base ; il ne remplace pas `weapons.json` à l'exécution.

### `gameplay.json`

```json
{
  "schema": 1,
  "game": { "br_start_money": 3000, "br_bot_count": 30, "duo_teams": 15, "run_speed": 7.3, "...": "..." },
  "drop": { "start_altitude": 190.0, "...": "..." },
  "zone": { "start_radius": 400.0, "bounds": { "...": 0.0 }, "phases": [ { "wait": 50.0, "shrink": 32.0, "radius": 200.0, "dps": 2.0 } ] },
  "player_max_health": 100.0,
  "view_fov": 72.0
}
```

`GameSettings.GAME`, `GameSettings.DROP_CONFIG`, `GameSettings.ZONE_CONFIG`,
`GameSettings.PLAYER_MAX_HEALTH` et `GameSettings.VIEW_FOV` restent l'API
utilisée par le code : ce sont des `static var` initialisées depuis ce fichier.

## Ajouter / modifier une donnée

1. Modifier le JSON (respecter l'ordre des clés pour garder des diffs lisibles).
2. Pour une arme : vérifier que le `.glb` est dans `assets/models/weapons/` et
   que `shot_audio` existe dans `audio.json`.
3. Pour un son : déposer le `.ogg` dans `assets/sfx/<catégorie>/` puis ajouter
   son entrée dans `audio.json` (id = nom de fichier sans `.ogg`, minuscules).
4. Lancer les tests (ci-dessous) puis `godot --headless --path godot --import`
   après ajout/suppression de fichiers.

## Export (important)

Les `.json` de `res://data/` ne sont **pas** des ressources Godot : sans action,
ils ne sont pas embarqués dans l'exécutable. Lors de la création du preset
d'export Windows, ajouter `*.json` (ou `data/*.json`) dans
**Ressources → Filtres pour exporter les fichiers non-ressources**
(`include_filter`). À tester dès le premier export (phase 7).

La carte pré-cuite `res://maps/baked/sable_training.scn` est une ressource Godot :
elle est incluse automatiquement dans l'export (aucun filtre non-ressource requis).
Après modification du générateur ou de `SABLE_ARENA`, relancer
`godot --headless --path godot -s res://tools/bake_map.gd` (sinon repli automatique
sur la génération à l'exécution).

## Tests

```powershell
& 'D:\Godot_v4.5.1-stable_win64.exe' --headless --path godot -s res://tests/test_data.gd            # C2/C3/C4
& 'D:\Godot_v4.5.1-stable_win64.exe' --headless --path godot -s res://tests/test_audio_registry.gd   # C6 / item 10
```

`test_data.gd` : lecture des 3 JSON, types, doublons, 41 armes, cohérence
armes↔audio↔modèles, loadout, clés BR/Duo et absence de legacy 4v4.
`test_audio_registry.gd` : chaque clé `audio.json` charge un `AudioStream`,
aucun fichier orphelin, aucun `.wav`/`.mp3`, bus présents, armes → tir +
rechargement + silencieux + modèle, échantillons pompe/culasse, sons
d'objets/impacts/déplacements.

## Reste à faire (hors étape 1)

- `attachments.json`, `skins.json`, `loot.json`, `maps.json` (au fil des systèmes).
- `SABLE_ARENA` et `KEY_BINDINGS` sont encore dans `game_settings.gd`
  (respectivement phase 3 et item 7).
- Sauvegardes joueur (`user://profile.json`, `user://settings.cfg`) : items 6, 7,
  28, 30, 32.

## Grande carte Sable II — `maps.json` (item 46)

`GameData.maps()` / `GameData.map_config("sable")` chargent `maps.json` (cache statique, remis à
zéro par `GameData.reset_cache()`). `maps.sable` porte tout le budget de la carte :

| Clé | Contenu |
| :--- | :--- |
| `dimensions` | `size` 1200 m, `playable_half` 500, `chunk_size` 200, `chunks_x/z` 6 (±600 m) |
| `chunk_budget` | `nodes` 160 (hors descendants GLB), `triangles` 120000 (GLB inclus), `glb_props` 10, `lights` 10 |
| `zone` | centre (20, −10), `start_radius` 455 (65 % de la zone utile), 5 `phases` wait/shrink/radius/dps (identique à `gameplay.json`) |
| `flight_paths` | 2 trajectoires (`route_sud`, `route_est`), 8 POI chacune, entrée/sortie hors zone utile |
| `pois` | 15 POI (grille 4×4 moins une case, oasis à (−300, 300)) : `id`, `name`/`name_en`, `center`, `radius` 62–68, `weight` 1,0–1,6, `hot` (aérodrome, vieille ville), `buildings` 9–12, `theme` |
| `landmarks` | oasis des dunes (−300, 300) |
| `spawns` | 15 points de largage/stationnement (1 par POI) ; le premier (hôtel) est le spawn joueur |
| `buy_stations` | 5 stations d'achat (aérodrome, vieille ville, hôtel, centre-ville, marché) |
| `glb_props` | clé → `res://assets/models/env/innerscene/*.glb` (31 modèles : façades, kit ville, kit routier, ponts, mobilier urbain, nature, véhicules) |
| `baked_dir`, `chunk_files` | `res://maps/baked/sable`, `chunk_{x}_{z}.scn` |

Le générateur `scripts/map/sable2_generator.gd` dérive le layout déterministe de ces données
(8–12 bâtiments par POI, tous dans le chunk centré sur le POI) et `scripts/map/sable2_builder.gd`
les charge en 3 × 3 autour du joueur et précharge les 36 chunks pendant l'écran de chargement.
`tools/bake_map.gd` écrit les 36 chunks + `manifest.json` (hash des sources et stats/budget par
chunk). Les transformations des MultiMesh (herbe, buissons, rochers) sont stockées dans les
métadonnées `mm_xf`/`mm_vis` des `MultiMeshInstance3D` et réappliquées au chargement (le bake
headless ne conserve pas les buffers MultiMesh). Les vitres de toutes les fenêtres sont des
instances du MultiMesh `Glass/WindowGlass` (entrées OBB `center`/`size`/`basis`/`mm_index` dans
`chunk_data.glass`). Le mode Création (F8) stocke sa couche d'objets à part dans
`user://sable_editor_layout.json` et les GLB téléchargés dans `user://sable_library/` (index
`library.json`), sans modifier `maps.json`.

Tests : `tests/test_data.gd` (C2/C3/C4 + `maps.json`) et `tests/test_maps.gd` (C5 : dimensions,
POI/écarts, zone, trajectoires, budgets des chunks, collisions, navigation connexe, streaming 3×3,
portes/vitres/coffres, spawn au sol).
