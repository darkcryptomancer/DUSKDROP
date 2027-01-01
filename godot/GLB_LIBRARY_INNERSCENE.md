# Banque de modèles GLB CC0 — Innerscene Free Parts Library

Documentation de la ressource externe repérée pour le portage Godot (décor, props, nature,
architecture, véhicules). Rien n'est encore intégré depuis cette banque : ce fichier sert de
mémo pour savoir où chercher, ce qu'on y trouve et comment l'intégrer proprement.

- **URL (GLB uniquement)** : https://www.innerscene.com/tools/library/3d-parts/format/glb
- **URL (toutes catégories / tous formats)** : https://www.innerscene.com/tools/library/3d-parts
- **Formats** : GLB (16 809), STEP, STL, OBJ, FBX, USDZ, 3MF, DAE, IFC, 3DS… (~18 726 pièces)
- **Licence** : domaine public / CC0 (pièces contribuées ou collections publiques, relues avant
  publication, conservées 1 à 5 ans selon la taille). Conditions : `/tools/library/terms`.
  Les noms de produits/marques cités (XAL, Midea, etc.) appartiennent à leurs propriétaires :
  la géométrie est la leur (pas de CAD constructeur), ne pas recopier de logos.
- **Origine** : bibliothèque d'Innerscene (conception d'éclairage / CircadianLab) ; beaucoup de
  modèles « approximate » générés pour l'architecture et l'éclairage.

## Volumétrie par catégorie (relevé le 30/12/2026)

| Catégorie | Nb GLB | Usage potentiel pour le jeu |
|---|---|---|
| Lighting | 3 224 | projecteurs, suspensions, réglettes, floods, lampadaires d'intérieur/extérieur |
| Fasteners & hardware | 2 193 | boulons, charnières, loquets, visserie (détails de props) |
| Architecture & BIM | 1 983 | garde-corps, escaliers, menuiseries, murs, portails |
| Mechanical | 1 965 | pièces mécaniques, tuyauterie, machines |
| Electronics & PCB | 1 522 | boîtes de jonction, tableaux électriques, câbles, borniers |
| Furniture & interiors | 1 425 | comptoirs, bureaux, étagères, mobilier d'intérieur |
| Vehicles | 707 | véhicules utilitaires / industriels |
| Nature & terrain | 524 | touffes d'herbe, chemins, sentiers, talus, souches… |
| People & figures | 417 | figurines / statues (pas de personnages riggés exploitables) |
| Tools & jigs | 407 | outillage, établis, gabarits |
| Art & decor | 296 | éléments décoratifs |
| Other | 2 164 | divers |

Filtres utiles : **Real-world scale** (16 649), **Textured / materials** (13 611),
**Assembly** (10 292), **Low-poly** (352 seulement).
Tri : Newest / Most downloaded / Name.

## Échantillons repérés

**Nature & terrain (potentiel décor de sol / herbes pour le terrain d'entraînement ou la carte BR)**
- `Dry autumn grass clump` (~664 Ko = 72 herbes sèches retombantes) et `Broad-leaf grass clump` (~635 Ko)
- `Two-track farm lane 3 x 8 m` (~542 Ko), `Trail junction`
- Chemins : `Stepping-stone path`, `Resin-bound path`, `Muddy path with puddles`,
  `Gravel path with timber/steel edging`, `Forest trail with roots`, `Compacted earth path`,
  `Dirt path with timber steps`, `Curving dirt path S-bend`, `Desire-line path`, `Bark-mulch path`…
  (souvent ~190 Ko à 1 Mo ; dalles rectangulaires à poser au sol, herbe/terre incluse).

**Architecture résidentielle (potentiel « zone résidentielle / village » de la carte BR)**
- Style anglais : `Tudor-style half-timbered house` (1,3 Mo), `Thatched English cottage` (1,6 Mo),
  `English village pub` (1,1 Mo), `Cotswold-style stone cottage` (2,1 Mo),
  `Timber lych gate with tiled roof` (5,0 Mo), `Red brick garden wall` (2,1 Mo),
  `Dry stone field wall` (4,7 Mo), `Cylindrical cast-iron pillar post box` (393 Ko)
- Style méditerranéen / villas : `Tuscan farmhouse villa` (1,8 Mo), `Spanish colonial hacienda` (2,2 Mo),
  `Palladian-style villa` (1,9 Mo), `Neoclassical villa` (3,6 Mo), `Mediterranean white villa`,
  `Italianate villa`, `Georgian brick villa`, `French chateau`
- Ce sont des **vignettes autonomes** (maison + socle pelouse/allée) : le socle peut être enterré ou
  supprimé, mais ce n'est pas modulaire (pas d'intérieur visitable).

**Éclairage**
- Lampes/ suspensions/ projecteurs de marques (XAL, Paulmann, Midea, Thorlux, Current, Zebra…),
  matériau émissif `LUMINOUS`, origine au centre photométrique.

## Potentiel pour nos cartes

- **Zone résidentielle BR** : oui, c'est exploitable — chaque style (Anglais Tudor/Cotswold,
  Méditerranéen/Toscan, Colonial espagnol, Néoclassique) peut donner une identité à un quartier.
  Attention : ce sont des maisons complètes sur socle, plus « réalistes/low-poly moderne » que
  les bâtiments Quaternius actuels ; il faudra les recompresser (1–5 Mo → quelques centaines de Ko)
  et leur ajouter des colliders (boîtes) dans `arena_builder.gd`.
- **Nature/sols** : très utile pour des dalles de chemin et des touffes d'herbe (remplacent des
  herbes procédurales) ; herbes = simples maillages, pas d'animation vent (à ajouter ou laisser fixes).
- **Véhicules / mobilier / éclairage / électricité / hardware** : bon complément pour les intérieurs
  et l'habillage des rues/boutiques.
- **Limites** : géométrie approximative, matériaux souvent plats/émissifs (peu de PBR riche),
  pas de personnages riggés, pas de style sable/souk médiéval, pas de LOD ; les fichiers sont
  petits à modérés (5 Ko à ~5 Mo).

## Recette d'intégration dans Godot

1. Télécharger le `.glb` (bouton *Details & download* → GLB).
2. Le placer dans `godot/assets/models/props/` (ou sous-dossier dédié : `props/nature/`,
   `props/residential/`…).
3. **Compresser** ses textures embarquées (2048² PNG → 512² JPEG) :
   `python godot/tools/compress_glb.py godot/assets/models/props/mon_modele.glb --backup`
4. Importer : `godot --headless --path godot --import` (Godot extrait les textures en `.jpg` à
   côté du GLB ; supprimer les éventuels anciens `.png`/`.png.import` du même préfixe).
5. Déclarer la clé dans `PROP_PATHS` (`godot/scripts/map/arena_builder.gd`) :
   `"mon_modele": "props/mon_modele.glb",`
6. Le poser avec `_spawn_prop("mon_modele", x, base_y, z, hauteur_cible, rot_y)` (normalise la
   hauteur, recentre au sol) et ajouter un collider `_add_collider(...)` si le joueur doit
   être bloqué (les GLB n'ont pas de collision) ; pour un « village » : plusieurs maisons,
   murs bas, boîte aux lettres, herbes et chemins autour.
7. Vérifier en jeu par une capture (`godot/tests/capture_shots.gd` ou script temporaire) et
   lancer `arena.tscn -- --smoke`.

## Vérifié dans le projet

- [x] `godot/tools/compress_glb.py` : script de compression réutilisable (testé sur
  `shop_service.glb` 4,46 Mo → 131 Ko, `supply_crate.glb` 1,59 Mo → 682 Ko,
  `storage_chest.glb` 151 Ko → 81 Ko).
- [x] **13 modèles Innerscene intégrés pour Sable II (01/01/2027)** dans
  `godot/assets/models/env/innerscene/` (tous compressés en 512² JPEG via
  `compress_glb.py --backup`, `.bak` retirés). Téléchargement réel : la page
  `/tools/library/3d-parts/<slug>` expose un lien `href="/v/<share_id>"` →
  `GET https://www.innerscene.com/api/viewer-shares/<share_id>` avec
  `Accept: application/json` → `fileHash` → `GET https://www.innerscene.com/api/viewer-uploads/<hash>`
  (le bouton *download* classique renvoie le plus souvent un faux GLB « notice »,
  un STEP ou une page HTML : inutilisable). Script : `fetch_viewer_glbs.py` (hors dépôt).

| Clé `maps.json` (`glb_props`) | Fichier (`res://assets/models/env/innerscene/`) | Source Innerscene | Triangles | Taille compressée | Usage Sable II |
|---|---|---|---|---|---|
| `sedan` | `sedan.glb` | `sedan-car-42109739` | 16 300 | 641 Ko | véhicules de rue (collider métal) |
| `suv` | `suv.glb` | `suv-dc972cab` | 16 228 | 638 Ko | véhicules de rue |
| `pickup` | `pickup.glb` | `pickup-truck-da45aa3f` | 18 772 | 806 Ko | aérodrome / port / industrie |
| `bus` | `bus.glb` | `low-floor-city-bus-9e7ce899` | 18 780 | 803 Ko | pôle gare / port / ville |
| `forklift` | `forklift.glb` | `electric-counterbalance-forklift-7acc0547` | 18 460 | 706 Ko | ateliers / port / aérodrome |
| `construction_cabin` | `construction_cabin.glb` | `construction-site-cabin-6da41273` | 2 272 | 199 Ko | base chantier (aérodrome, port, ateliers) |
| `two_storey_villa` | `two_storey_villa.glb` | `two-storey-villa-3d-model-8107d738` | 5 640 | 582 Ko | façade/décor résidentiel & vieille ville |
| `bungalow` | `bungalow.glb` | `bungalow-house-85d40048` | 14 796 | 690 Ko | village côtier / résidentiel |
| `police_station` | `police_station.glb` | `police-station-ad178212` | 2 550 | 561 Ko | caserne (décor de fond, non visitable) |
| `office_building` | `office_building.glb` | `three-storey-office-building-16b33ce5` | 18 312 | 1 271 Ko | centre-ville / observatoire |
| `rock_cluster` | `rock_cluster.glb` | `rock-cluster-73a584dd` | 240 | 28 Ko | (réserve ; rochers répétés = MultiMesh procédural) |
| `table` | `table.glb` | `table-1f80e691` | 120 | 8 Ko | (réserve petit mobilier) |
| `potted_plant` | `potted_plant.glb` | `potted-plant-94b7ebe8` | 60 | 8 Ko | (réserve petit mobilier) |

- **Sélection et placement** : `Sable2Generator` (`godot/scripts/map/sable2_generator.gd`)
  choisit par thème de POI 2 à 4 GLB (`THEME_GLBS`), les place hors des emprises de
  bâtiments / spawns / boutiques, normalise leur hauteur (`GLB_INFO`) et ajoute un
  collider (boîte orientée trimesh : surface `metal` pour les véhicules, `concrete`
  pour l'architecture). Les bâtiments visitables (murs, étages, escaliers, mobilier,
  portes, vitres, coffres) restent générés en code.
- **Budget par chunk** (vérifié par `tests/test_maps.gd` et `tools/bake_map.gd`) :
  ≤ 10 props GLB (dont 2 GLB comptoir/caisse pour les chunks à station d'achat),
  ≤ 120 000 triangles GLB inclus, ≤ 160 nœuds, ≤ 10 lampes. Les modèles trop lourds
  (`modern-flat-roof-villa`, `school-building`, `dump-truck`, `police-sedan`,
  `dirt-motorcycle`, `palm-detailed`, `mature-olive-tree`, `hedge-section`) sont
  écartés de Sable II (triangles > 37 k ou > 14 Mo non compressés).


## Kit routier, ville low-poly, ponts et eau (01/01/2027)

Nouveaux modèles CC0 Innerscene téléchargés par la même méthode viewer (`/v/<share_id>` →
`api/viewer-shares` → `api/viewer-uploads/<hash>`) et compressés (`compress_glb.py --max 512
--backup`, `.bak` retirés) sous `godot/assets/models/env/innerscene/` :

| Fichier | Source Innerscene | Tris | Taille | Usage Sable II |
|---|---|---|---|---|
| `road_two_lane.glb` | `two-lane-straight-road-with-markings-8d2ba089` | 108 | 138 Ko | réserve (voirie Sable II désormais procédurale fusionnée dans `Sable2Builder._build_world_roads`) |
| `road_sidewalk.glb` | `sidewalk-with-curb-aeb8ffc0` | 48 | 70 Ko | réserve (trottoir 12 × 2 m avec bordure) |
| `road_t_junction.glb` | `road-t-junction-83503898` | 2 924 | 227 Ko | réserve (T-junction 36 × 24 m) |
| `road_four_lane.glb` | `four-lane-divided-road-c1283c58` | 48 | 108 Ko | réserve (route 4 voies 24 m) |
| `road_cobble.glb` | `cobblestone-street-0e2cd17f` | 132 | 253 Ko | réserve (rue pavée 12 × 12 m) |
| `road_crossing_lowpoly.glb` | `low-poly-city-road-crossing-fed0a00e` | 60 | 9 Ko | réserve (croisement low-poly) |
| `traffic_light.glb` | `vertical-traffic-light-43d1737b` | 2 056 | 180 Ko | feux verticaux aux carrefours centraux (monde) |
| `street_name_sign.glb` | `street-name-sign-0e9fbcae` | 412 | 127 Ko | panneaux de rue aux carrefours / place (monde) |
| `bridge_arch.glb` | `arch-bridge-stone-719c9452` | 8 692 | 792 Ko | réserve (remplacé par deux passerelles piétonnes franchissables `bridge_footbridge.glb`) |
| `bridge_footbridge.glb` | `pedestrian-footbridge-cee93ea7` | 14 104 | 1 029 Ko | deux passerelles piétonnes (61,9 m) au-dessus des avenues centrales, tablier + rampes colliders franchissables |
| `city_bus_stop.glb` | `low-poly-city-bus-stop-9362e786` | 228 | 30 Ko | réserve (abribus low-poly ; version procédurale utilisée) |
| `city_house.glb` | `low-poly-city-house-building-medium-30234432` | 296 | 40 Ko | décor de quartier (Innerscene city house, thèmes résidentiel / village / marché / hôtel / vieille ville) |
| `city_car.glb` | `low-poly-city-car-6f062e21` | 456 | 46 Ko | réserve (voitures procédurales utilisées dans les chunks) |
| `city_bus.glb` | `low-poly-city-bus-49c04273` | 552 | 58 Ko | réserve |
| `city_tree.glb` | `low-poly-city-tree-80877d8e` | 108 | 14 Ko | réserve |
| `city_palm.glb` | `low-poly-nature-palm-tree-5e953f37` | 192 | 27 Ko | repli palmier (palmiers Quaternius `palmtree_1.glb` utilisés) |
| `grass_tuft.glb` | `low-poly-nature-grass-tuft-medium-bad03f50` | 72 | 13 Ko | touffes d'herbe (décor) |
| `gantry_crane.glb` | `overhead-bridge-crane-675384bf` | 4 488 | 478 Ko | réserve (grue portuaire procédurale utilisée : 0 matériau GLB dédié) |

- **Intégration** : les modèles routiers sont fusionnés par ligne dans `Sable2Builder`
  (`_make_batch_mesh`, un `ArrayMesh` multi-surfaces par axe) ; les carrefours sont
  procéduraux (asphalte + trottoirs + passages piétons fusionnés, ~300 tris/croisement).
  Les modèles de chunk sont aplatis par `Sable2Generator` (SurfaceTool par matériau, 1–2
  `MeshInstance3D` par chunk) pour limiter les draw calls.
- **Textures CC0 Poly Haven ajoutées** (`godot/assets/textures/sable/`, téléchargées via
  `api.polyhaven.com`, 1K JPG, CC0) : `clay_roof_tiles`, `clay_roof_tiles_02`, `wood_planks`,
  `oak_wood_planks`, `plastered_stone_wall`, `damaged_plaster`, `painted_plaster_wall`,
  `concrete_block_wall`, `blue_metal_plate`, `rusty_metal_02`, `cobblestone_floor_08` (+
  normales). Textures d'eau procédurales générées pour le projet (`water_ripple.png`,
  `water_normal.png`, CC0) utilisées par le shader animé `WATER_SHADER_CODE`.
