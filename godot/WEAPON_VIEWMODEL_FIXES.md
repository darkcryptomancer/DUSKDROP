# Corrections viewmodel / mains — passe arme par arme

Méthode : pour chaque arme, captures **hip** + **ADS** fournies par l'utilisateur, analyse,
corrections notées ici, **validation utilisateur**, puis code + tests (`test_viewmodel_arms`,
`arena --smoke`, captures de contrôle) avant de passer à l'arme suivante.

| Arme | ID | Hip | ADS | Corrections prévues | Statut |
|---|---|---|---|---|---|
| Fusil de bataille | `ak47` | Main droite/gauche mal placées, une seule main visible, bras trop volumineux / paume au mauvais endroit, arme un peu haute | Mauvais alignement : œil au-dessus de l'arme, crosse énorme au centre, mire non alignée ; doit viser **à travers la mire fer** (comme la lunette mais sans masque) | Voir détail ci-dessous | **Corrections appliquées — en attente de test utilisateur** |

---

## Fusil de bataille (`ak47`, modèle `rifles/battle-rifle.glb`)

### Constats captures utilisateur
- **Hip** : la main visible tient l'arme au mauvais endroit (au milieu / dessus de la carcasse),
  l'autre main n'est pas sur la poignée ou sort du cadre ; avant-bras très clair et massif ;
  l'arme n'est pas tenue de façon crédible.
- **ADS** : l'œil est placé au-dessus de l'arme ; la crosse et le boîtier occupent le centre de
  l'écran, la mire n'est pas alignée ; le HUD affiche un simple crosshair vert. Attendu : vue
  **dans la mire** (cran de mire arrière + guidon avant alignés au centre de l'écran), sans
  masque circulaire de lunette ni zoom fort.

### Cause identifiée dans le code
- `ViewmodelArms.setup()` cherche les nœuds `Magazine` / `Fore_End` **dans le rig de bras**
  (`self`) au lieu de l'arme (`gun_root` / `gun_wrap`) : ils ne sont jamais trouvés et tous les
  repères retombent sur l'AABB générique. Les mains ne sont donc pas ancrées sur les vraies
  poignée / garde-main de l'arme.
- L'ADS « mire fer » utilise un heuristique `best_top + 0.0515` (sommet de l'arme) au lieu de
  la ligne de mire réelle (cran arrière → guidon avant) ; d'où la crosse au centre.
- L'orientation des mains n'utilise que le vecteur entre poignets, sans contrôler le roulis
  (paume) des os `RightHand` / `LeftHand`.

### Corrections prévues
1. **Repères réels de l'arme** : rechercher `Magazine`, `Fore_End`, etc. dans la hiérarchie de
   l'arme (`gun_root`), pas dans les bras. Pour `ak47` : main droite sur la poignée juste
   derrière le puits de chargeur, main gauche sous le garde-main.
2. **Orientation des mains par les os de poignet** : utiliser la base globale des os
   `RightHand` / `LeftHand` du clip `Rifle Aim` pour aligner la paume/les doigts sur l'arme
   (correction du roulis), au lieu du seul vecteur poignet→poignet. Échelle des bras ajustée
   (~0,90–0,95) et avant-bras positionnés pour ne pas traverser l'arme.
3. **Pose ADS mire fer dédiée** (valable pour toutes les armes sans lunette) :
   - extraire du modèle les points de mire réels (cran arrière, guidon avant) ;
   - placer la caméra sur la ligne de mire (cran → guidon alignés au centre), sans masque de
     lunette ;
   - rapprocher l'arme de l'œil / décaler la crosse pour qu'elle ne masque plus l'écran ;
   - FOV ADS ~45°, réticule HUD discret centré sur le guidon (ou point rouge fin), viewmodel
     conservé.
4. **Tests** : étendre `tests/test_viewmodel_arms.gd` pour vérifier les poignets contre les
   nœuds réels de l'arme (et non les cibles internes), ajouter un contrôle de ligne de mire
   (écart cran/guidon < seuil), refaire captures hip + ADS et `arena --smoke`.

### Fichiers à modifier (après validation)
- `godot/scripts/player/viewmodel_arms.gd`
- `godot/scripts/player/player.gd` (ligne de mire mire fer / ADS_SIGHT_Z par catégorie)
- `godot/tests/test_viewmodel_arms.gd`

### Corrections appliquées (en attente de test utilisateur)
1. Recherche de `Magazine` / `Fore_End` déplacée dans **`gun_root`** (l'arme) et non
   plus dans le rig des bras ; repères poignée / garde-main réels.
2. Mains orientées naturellement : rotation Y π sans twist, **milieu des poignets**
   ancré sur le milieu poignée/garde-main (chaque poignet enveloppe l'arme de son
   côté : droit à droite/en arrière, gauche à gauche/en avant), échelle ~0,80–1,05
   selon l'écart poignée/garde-main.
3. **ADS mire fer** : `_sight_local` au sommet réel de la mire (`best_top`, plus de
   +5 cm), œil placé à 14 cm derrière la mire (`ADS_IRON_Z = -0.14`) pour que la
   crosse passe derrière la caméra et qu'on voie à travers le cran de mire + le
   guidon, FOV ADS inchangé, réticule HUD conservé.
4. `tests/test_viewmodel_arms.gd` mis à jour (tolérances poignets + contrôle
   d'orientation main droite à droite/en arrière de la gauche). **Tests non lancés**
   à la demande de l'utilisateur : il teste en jeu et rend compte.

## Réglage interactif en jeu (sans relancer) — F5 / F6 / F7

- **F6** : ouvre/ferme le **mode réglage interactif** (souris libérée, jeu figé, HUD de réglage).
  Les deux mains sont entourées d'un repère visuel projeté à l'écran :
  **cercle cyan = main gauche**, **cercle orange = main droite** (halo + anneau + croix).
- **Clic gauche sur un cercle + glisser** : on attrape la main, elle **suit la souris en direct**
  (déplacement dans le plan écran, 1 px ≈ 0,4 mm à 35 cm) ; une cible et un trait pointillé
  montrent où la main est déposée. La main droite reste ancrée sur la poignée, la gauche sur la
  carcasse / garde-main (base : `Magazine` pour la poignée, `Fore_End` ou 60–66 % pour la carcasse).
- **Molette** : profondeur avant/arrière (2 mm par cran, **Maj** = 0,5 mm) sur la main survolée
  ou en cours de glisser.
- **H** : bascule l'aperçu **hip / ADS** (avec repère central discret) pour régler aussi la visée.
- **F5** : recharge `godot/data/viewmodel_tuning.json` pour l'arme en cours (sans relancer).
- **F7** : sauvegarde les réglages de l'arme en cours dans `godot/data/viewmodel_tuning.json`
  (**sections `hip` et `ads` séparées** : régler en hip n'écrase pas l'ADS et inversement).
- **F6 / Échap** : quitte le mode réglage.
- **Repère ARME (losange jaune)** : clic gauche + glisser = déplace l'arme **avec les mains
  attachées qui suivent** (offset caméra x/y, molette = profondeur z). `[` / `]` = échelle arme.
- **Rotations** : clic droit + glisser sur une main = rotation des bras (lacet/tangage, Ctrl =
  roulis) ; clic droit + glisser sur l'arme = rotation de l'arme + mains (lacet/tangage, Ctrl =
  roulis). `Q` / `E` = roulis bras ±1° (Maj = ±0,1°). En ADS : **Alt + clic droit** = décalage
  mire `sight_offset` x/y ; **Alt + molette** = recul œil `ads_sight_z` ; **Alt + Ctrl + molette**
  = FOV ADS. Toutes ces valeurs sont sauvegardées par section hip/ADS.
- **Pistolets / revolvers** : en **hip**, seule la main droite tient la poignée (bras gauche masqué) ;
  en **ADS**, les deux mains se rejoignent sur la poignée.
- **Fusils** : en **hip**, main droite sur la poignée et main gauche sur la carcasse (visible, doigts
  refermés) ; en **ADS**, la main droite passe hors champ (masquée) et seule la main gauche reste
  visible sous la carcasse.
- **ADS mire fer** : centrage X sur le cran de mire/guidon (`_top_surface_x_center`), œil à 26 cm
  (`ADS_IRON_Z = -0.26`), crosse derrière la caméra, éléments avant visibles.
- **Lab de test des armes** (`scenes/dev_lab.tscn`, script `scripts/dev/dev_lab.gd`) :
  le bouton **COMMENCER** du splash ouvre directement ce lab (sans lobby) — pièce simple (sol, mur,
  matériaux unis simplifiés sans textures pour l'arme et les bras, liste d'armes cliquable à la souris, boutons Hip/ADS, Test FPS (T),
  Réglage F6, Sauver F7, Recharger F5, Menu principal. En test FPS : ZQSD/souris, clic gauche tir,
  clic droit viser, R recharger, Tab/T/F1 retour au choix d'arme.
- Structure JSON : `defaults` + `weapons.<id>.hip` / `weapons.<id>.ads` avec
  `wrist_r_offset`, `wrist_l_offset` (m, repère `gun_root`), `hold_offset`, `arm_scale`,
  `arm_pitch_deg` / `arm_yaw_deg` / `arm_roll_deg` ; `sight_offset`, `ads_sight_z`, `ads_fov`
  sont lus dans la section `ads`.
- Fichiers : `godot/scripts/ui/viewmodel_tuner.gd`, `godot/data/viewmodel_tuning.json`,
  `godot/scripts/player/viewmodel_arms.gd`, `godot/scripts/player/player.gd`,
  `godot/scripts/game/arena.gd`.
