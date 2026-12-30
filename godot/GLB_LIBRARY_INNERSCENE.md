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
- [x] Aucun modèle Innerscene intégré pour l'instant (seuls les 3 GLB fournis par
  l'utilisateur : comptoir, caisse de loadout, coffre à loot).
