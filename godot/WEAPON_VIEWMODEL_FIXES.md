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
- **F1** : masque / affiche le panneau d'aide (compact, en haut à gauche) pour dégager toute la vue.
- **Molette** : profondeur avant/arrière (2 mm par cran, **Maj** = 0,5 mm) sur la main survolée
  ou en cours de glisser.
- **Repères BRAS (cercle vert = bras gauche, violet = bras droit)** : clic gauche + glisser =
  déplace le bras **gauche/droite et haut/bas** (`arm_l_offset` / `arm_r_offset`, molette =
  profondeur) ; **la main reste ancrée sur l'arme** (compensée sur l'os du poignet). Pour déplacer
  la main et le bras ensemble, glisser le repère MAIN.
- **Ouvrir / fermer les doigts** : **1** = ouvrir main gauche, **2** = fermer main gauche,
  **3** = ouvrir main droite, **4** = fermer main droite (Maj = pas fin de 0,4°) ; **Ctrl +
  molette** sur une main (ou en la glissant) = ouvrir (molette haut) / fermer (molette bas) par
  pas de 4° (Maj = 1°) ; **O** (ouvrir) / **P** (fermer) sur la main survolée / dernière
  sélectionnée. Valeur par main `hand_l_open_deg` / `hand_r_open_deg` (+ = ouvrir, − = fermer,
  0 = prise d'origine de l'animation).
- **H** : bascule l'aperçu **hip / ADS** (avec repère central discret) pour régler aussi la visée.
- **F5** : recharge `godot/data/viewmodel_tuning.json` pour l'arme en cours (sans relancer).
- **F7** : sauvegarde les réglages de l'arme en cours dans `godot/data/viewmodel_tuning.json`
  (**sections `hip` et `ads` séparées** : régler en hip n'écrase pas l'ADS et inversement).
- **F6 / Échap** : quitte le mode réglage.
- **Repère ARME (losange jaune)** : clic gauche + glisser = déplace l'arme **avec les mains
  attachées qui suivent**. Horizontal = gauche/droite. **En ADS : glisser verticalement = avancer /
  reculer l'arme** (profondeur `weapon_offset` z, Maj + vertical = haut/bas) ; en hip : vertical =
  haut/bas, **Maj + vertical = avancer / reculer**. Molette = avant/arrière par petits pas
  (`[` / `]` = échelle arme).
- **Rotations** : clic droit + glisser sur une main = rotation de **cette main seule** autour du
  poignet (le bras ne tourne pas) : **horizontal = paume vers le haut/bas** (pronation/supination
  autour de l'axe de l'avant-bras, `hand_*_roll_deg`) ; le roulis fait tourner l'**os de
  l'avant-bras** (`ForeArm`) avec la main, donc le poignet ne se tord pas et ne se raccourcit pas.
  **Par défaut, sur les fusils, la main gauche a la paume vers le haut** sous le garde-main (roulis
  de base -90° intégré aux clips `Rifle`). **Vertical = tangage** du poignet
  (`hand_*_pitch_deg`), **Ctrl = lacet** gauche/droite (`hand_*_yaw_deg`). Clic droit + glisser
  sur l'**ARME** = rotation gauche/droite (lacet) et haut/bas (tangage) de l'arme avec les mains
  attachées, Ctrl = roulis (`weapon_pitch/yaw/roll_deg`). `Q` / `E` = paume haut/bas ±1°
  (Maj = ±0,1°) de la main ciblée. En ADS :
  **Alt + clic droit** = décalage mire `sight_offset` x/y ; **Alt + molette** = recul œil
  `ads_sight_z` ; **Alt + Ctrl + molette** = FOV ADS. Toutes ces valeurs sont sauvegardées par
  section hip/ADS.
- **Manette en réglage** : LB/RB = cible (main gauche / main droite / bras gauche / bras droit /
  arme), stick gauche = déplacer, stick droit = paume haut/bas + tangage (main) / rotation (arme),
  croix haut/bas = profondeur, croix gauche/droite = lacet (main) / roulis (arme),
  LT/RT = fermer/ouvrir les doigts (main), Y = hip/ADS, X = sauver, Back = recharger,
  Start = quitter.
- **Rotation de la main seule** : appliquée par un `SkeletonModifier3D` après l'animation, sur
  l'os `LeftHand` / `RightHand` uniquement (et les os des doigts pour l'ouverture), jamais sur le
  bras. Le roulis `hand_*_roll_deg` tourne autour de l'axe réel de l'avant-bras (coude → poignet)
  pour faire basculer la paume vers le haut/bas. Le déplacement du bras (`arm_l/r_offset`)
  translate l'os `LeftArm` / `RightArm` dans `gun_root` et compense l'os de la main pour laisser
  la main en place sur l'arme. **Repère ARME** : AABB de l'arme convertie dans le repère local de `gun_root` (elle
  inclut maintenant correctement la transform de gun_root) → le losange jaune reste sur l'arme
  en hip comme en ADS (il restait auparavant à la position hip).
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
  clic droit viser, R recharger, Tab/T/F1 ou Retour manette pour revenir au choix d'arme.
  **Manette en aperçu** : croix haut/bas ou LB/RB = changer d'arme, Y = Hip/ADS, A = tester en
  FPS, X = réglage F6, Start = menu principal ; stick gauche haut/bas = changer d'arme.
- Structure JSON : `defaults` + `weapons.<id>.hip` / `weapons.<id>.ads` avec
  `wrist_r_offset`, `wrist_l_offset` (m, repère `gun_root`), `hold_offset`, `arm_scale`,
  `arm_pitch_deg` / `arm_yaw_deg` / `arm_roll_deg`, `hand_l_pitch/yaw/roll_deg`,
  `hand_r_pitch/yaw/roll_deg`, `hand_l_open_deg` / `hand_r_open_deg`, `arm_l_offset` / `arm_r_offset`, `weapon_offset`,
  `weapon_pitch/yaw/roll_deg`, `weapon_scale` ; `sight_offset`, `ads_sight_z`, `ads_fov`
  sont lus dans la section `ads`.
- Fichiers : `godot/scripts/ui/viewmodel_tuner.gd`, `godot/data/viewmodel_tuning.json`,
  `godot/scripts/player/viewmodel_arms.gd`, `godot/scripts/player/player.gd`,
  `godot/scripts/game/arena.gd`.
