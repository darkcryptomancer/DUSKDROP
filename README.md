# DUSKDROP — LAST OPS PROTOCOL

FPS tactique 3D inspiré de **Counter-Strike** réalisé avec **Three.js** et des **assets graphiques, sonores et musicaux 100 % gratuits et libres de droit** (voir [ASSETS_CREDITS.md](ASSETS_CREDITS.md)).

## Modes de jeu (sélectionnables dans le menu)
- **Battle Royale (FFA)** : 30 bots + vous en free-for-all sur toute la carte, **largués en parachute** à 190 m d'altitude façon Warzone : chute libre pilotée à la souris (piquer accélère la descente), `Espace` pour ouvrir la voile (ouverture automatique à 38 m au-dessus de la surface réelle sur toute l'empreinte du joueur, toits et bâtiments les plus hauts compris, atterrissage possible sur les toits), `Espace` à nouveau pour la larguer (réponse immédiate, dégâts de chute progressifs), voile maniable avec accélération vers l'avant, ouverture et largage sans latence (frein instantané, reprise de chute accélérée, appui manette purgé aux transitions). Le joueur atterrit avec un **pistolet + couteau** ; les bots sont largués avec le **pistolet de base (Glock) uniquement** et ne peuvent ni tirer, ni changer d'arme, ni ramasser de butin tant qu'ils sont en parachute. Ouvrez les **caisses d'armes**, ramassez les armes/munitions/plaques au sol (y compris à l'intérieur des bâtiments) et les armes des ennemis éliminés. Après l'atterrissage, les bots **simulent un passage en boutique pour appeler leur largage de loadout** (fusée + caisse réservée au bot, invisible sur le radar et non ouvrable par le joueur) puis récupèrent leur arme principale : la plupart n'ont **aucun skin d'arme**, une minorité un **skin commun** (Carbone) et très peu un **skin rare** (Camouflage boisé, Sable ou Camouflage neige) ; un bot à terre (agonie) conserve son arme et son skin, y compris après réanimation. Une **zone de gaz** se referme progressivement. En cas de top 1 : animation de célébration + musique.
- **Battle Royale Duo** : 15 binômes de 2 combattants (vous + votre coéquipier bot, contre 14 binômes adverses). Votre coéquipier vous suit en permanence (marqueur bleu visible à travers les murs), peut être réanimé et vous réanime si vous êtes à terre.
- **Match à mort 4v4** (avec minimap) : première équipe à 30 éliminations, réapparition après 3 s.
- **Capture de drapeau 4v4** (avec minimap) : volez le drapeau adverse et rapportez-le à votre base, première équipe à 3 captures.
- **Antiterroriste 4v4** : phase d'achat, C4 à poser/désamorcer, première équipe à 5 manches.
- **Agonie & réanimation** : en Battle Royale/Duo, joueur et bots tombent à terre 10 s avant d'être éliminés (une élimination à la tête est immédiate). Le joueur peut ramper, être réanimé par son coéquipier ou abandonner en maintenant `G` / `B`.

## Cartes (sélection dans l'onglet Jouer)
- **Sable II** : ville côtière, plage, aéroport, collines, anneau extérieur (520 × 520 m).
- **Alpes de Givre** (300 × 300 m) : station de montagne avec lac gelé et ponton, station centrale à étage, refuges, location de skis, café, gare du téléphérique avec pylônes, bunker, tremplin de saut, sapins et rochers.
- **Métropole** (320 × 320 m) : grille de rues urbaines, place centrale avec fontaine, hôtel, banque, commissariat, marché, tour de bureaux, résidence, gare, pharmacie, école, parking, tours de skyline et enseignes néon.
- **Atoll Perdu** (300 × 300 m) : île tropicale entourée d'océan avec village et bar tiki, temple sur plateforme, phare, épave/cargo, pontons et cabanes sur pilotis, volcan avec bunker, plage, palmiers et lagons.
- Chaque carte possède son propre plan, ses spawns, ses sites A/B, ses points d'intérêt et son graphe de navigation ; les bâtiments à étage ont des escaliers praticables, des portes battantes automatiques et des panneaux traduits FR/EN.

## Butin (style Warzone)
- 22 à 24 **caisses d'armes** (cercle doré, caisse militaire) par carte, réparties près des points d'intérêt (villes, refuges, gares, plages, terrasses…) : visez-en une à moins de ~4,5 m et **cliquez gauche** (ou **X** à la manette) pour l'ouvrir et récupérer l'arme (l'une des 40 armes du catalogue) avec ses munitions.
- Des **armes, munitions et plaques d'armure** sont posées à même le sol à l'intérieur des bâtiments sur les 4 cartes (stations, refuges, hôtels, banques, commissariats, marchés, cases, temples, épaves, bunkers…).
- À la mort d'un bot, son arme tombe au sol (cercle bleu, arme flottante) : visez-la et **cliquez gauche** pour la ramasser avec les munitions restantes.
- Si l'emplacement est déjà pris (principale ou pistolet), l'ancienne arme est lâchée à vos pieds.
- Une invite s'affiche à l'écran quand une caisse / arme est visée.

## Arsenal & accessoires
- **Environnement (refonte Quaternius)** : tous les bâtiments des 4 cartes et des 4 arènes sont habillés de façades Quaternius (Ultimate Buildings Pack + Buildings Pack) tuilées autour des volumes visitables — les intérieurs, portes, fenêtres, échelles, collisions et la navigation restent intacts. Mobilier intérieur Ultimate House Interior, nature Ultimate Nature (56 modèles), véhicules Cars Pack et Public Transport (bus, car scolaire, ambulance, taxi, vélos, feux, panneaux, cônes), props fermiers (granges, silos, moulins, château d'eau, poulailler, puits, clôtures) et conteneurs/lampadaires neutres. Les anciens assets toon/Kenney sont redirigés vers ces nouveaux modèles.
- **40 armes à feu** issues du pack Quaternius Guns50, chacune avec ses propres caractéristiques (dégâts, cadence, chargeur, portée, mobilité) : 9 fusils d'assaut, 3 bullpups, 5 PM, 6 pistolets, 5 revolvers, 6 fusils à pompe et 6 fusils de précision, plus la baïonnette.
- **Types de munitions par catégorie** (9 mm, .45 ACP, 5.56/7.62, calibre 12, .338/.50) : les boîtes au sol ne rechargent que les armes compatibles.
- **Loadout (façon Warzone, sans onglet Collection)** : les armes se débloquent avec le niveau joueur (XP), les accessoires et camouflages avec le niveau de chaque arme (XP). 5 slots de loadout configurables façon Warzone (fiches cliquables + sélecteur visuel en grille : arme principale, secondaire — les fusils snipers peuvent aussi être portés en secondaire —, grenade/mine, flashbang, plaques, perk : Vitalité / Munitions / Discrétion). Un clic sur une arme équipée ouvre sa **vue 3D interactive** avec sa **description**, ses **specs** (dégâts, cadence, chargeur, réserve, mobilité, portée, munitions, mode de tir, tir à la tête) et **deux onglets** : **Composants** (accessoires + réticule) et **Camos** (skins achetés + camouflages XP).
- **Boutiques en jeu** : 4 boutiques par carte (visibles sur le radar et la carte tactique). Avec l'argent gagné pendant la partie (éliminations, caisses), achetez un **largage de loadout** ($2500) : choisissez d'abord parmi vos **5 loadouts** celui que contiendra la caisse (comme dans Warzone, avec armes, équipement et perk ; `Échap` / `B` revient à la boutique), puis une fusée éclairante est lancée et une caisse parachutée contenant ce loadout atterrit sur un point dégagé, à ouvrir avec `E` / `X`. On y trouve aussi des plaques d'armure ($400) et des munitions ($600). En Battle Royale / Duo, vous démarrez avec $3000 pour tester immédiatement. Les bots se rendent aussi aux boutiques pour appeler leur propre largage de loadout (fusée et caisse discrètes, réservées au bot) et récupérer leur arme principale avec son éventuel skin.
- **Boutique caserne** : **skins d'arme** (Carbone, Camouflage boisé, Sable, Forêt, Camouflage jungle, Camouflage neige, Manga, Cyberpunk, Sakura, Horreur, Rétro Gaming, Or brossé, Diamant étincelant, Élite Commando, Élite Sniper, Néon tactique, Arc-en-ciel animé — 17 skins, dont néon et arc-en-ciel animés ; **Élite Commando** et **Élite Sniper** se méritent en tryhard : respectivement niveau 10/12, 150/200 éliminations, 40/80 tirs à la tête, 5/6 victoires en plus des crédits), réticules (6 styles achetables en crédits ; équipables globalement en boutique ou comme **composant de visée par arme** dans le loadout (vue 3D de l'arme, onglet Composants)), boosts consommables (2X XP, seconde vie), chargeurs améliorés (+30 % / +60 % de munitions, appliqués uniquement aux armes de votre loadout — les armes trouvées en jeu et les bots gardent les chargeurs de base), cartes de visite, opérateurs (avec bibliothèque de skins ★). Les skins d'arme habillent tout le corps de l'arme (métal, polymère, boîtier, crosse, garde-main, poignée et chargeur) ; le bois, le verre, les mains et les accessoires restent intacts. Les bots utilisent les mêmes skins d'arme (commun/rare uniquement, distribution : ~72 % sans skin, ~20 % commun, ~8 % rare) sur leurs armes de loadout et les conservent à terre. Le skin équipé en boutique sert de skin par défaut aux armes de votre loadout actif (primaire et secondaire), jamais au pistolet de début, au butin ni aux armes achetées en partie ; dans le **loadout**, cliquez sur une arme équipée pour ouvrir sa **vue 3D** (description, specs, onglets **Composants** et **Camos**) et personnaliser arme par arme ses skins achetés (par exemple Manga sur l'AK-47 et Sakura sur le pistolet), ses camouflages XP, ses accessoires et son réticule. Le réticule équipé s'applique au HUD et à la lunette des snipers, avec des formes qui s'écartent selon la dispersion. Effets animés des skins : **Horreur** (arme démoniaque) dégage une fumée noire, des braises et des sceaux démoniaques rougeoyants en particules (pool dédié, sans allocation), avec lueur rouge vacillante, et parle d'une **voix démoniaque** (pitch abaissé, sous-octave, growl, distorsion douce et réverb) en français ou en anglais selon la langue du jeu (« Je recharge ! », « Boum boum, t'es mort ! », « Plus de munitions ! », « C'est parti ! ») ; **Manga** fait flotter des idéogrammes japonais positifs autour de l'arme ; **Rétro Gaming** fait flotter de petits cœurs, étoiles et envahisseurs pixelisés 8-bit (teintes cyan/magenta/jaune/vert, scintillement arcade) autour de l'arme ; **Cyberpunk** fait danser un petit démon néon sur la culasse à chaque élimination et désintègre les bots dans un rayon laser néon avec le son dédié ; **Élite Sniper** affiche un petit écran doré à gauche de la culasse avec le compteur d'éliminations, remplacé par un smiley souriant animé à chaque kill puis de retour au compteur ; Or brossé, Élite Commando/Sniper, Diamant, Néon tactique et Cyberpunk projettent des étincelles/braises lumineuses. Un clic sur un article (ou sur DÉTAILS) ouvre sa fiche de présentation ; pour les skins d'arme, l'aperçu 3D interactif permet de faire pivoter l'arme à la souris/tactile, de zoomer à la molette, de réinitialiser au double-clic et de changer d'arme d'aperçu (AK-47, M4A1, AWP, MP5, USP).
- **Profils (Invité / Administrateur) — outil de test, à retirer de la version finale** : par défaut, tout nouveau profil est un **Invité** (progression et boutique normales). Dans **Paramètres → Profils**, le bouton **Administrateur ★** demande le code d'accès `SABLE-ADMIN` (également affiché dans ce panneau) : le profil administrateur donne accès gratuitement à tout le panel de la boutique (85 articles possédés/équipables, boosts ajoutés gratuitement, prérequis ignorés, prix « GRATUIT », crédits ∞), à toutes les armes, tous les camouflages et tous les perks. Les données admin et invité sont séparées et le rôle admin reste limité à l'onglet/session en cours (code redemandé dans un nouvel onglet) ; un clic sur **Invité** reverrouille l'accès.
- **Grenades & mines** : HE, flashbang et mine de proximité (touche `6`).
- Dans le **loadout**, cliquez sur l'arme principale ou secondaire équipée pour ouvrir sa **vue 3D** : description, specs, onglet **Composants** (accessoires — viseurs, silencieux, poignées, bipieds, lampes, baïonnettes, crosses, trépieds — qui modifient les caractéristiques de visée, portée, recul, dispersion..., et réticule propre à l'arme) et onglet **Camos** (skins achetés et camouflages XP), plus le bouton **Changer d'arme** et le **stand de tir**. L'ancien onglet **Collection** a été retiré car redondant : le choix des armes, leurs specs, leur progression et leur personnalisation sont désormais réunis dans le loadout.
- **Audio** : tous les sons et musiques sont en `.ogg` ; les tirs des bots utilisent le même sample que le joueur, atténué selon la distance. L'**annonceur vocal** joue des répliques pré-enregistrées en français (voix Léa) et en anglais (voix Kimberley) générées avec TTSMP3 (`assets/sfx/VOICES/FR` et `EN`, manifeste par langue) pour les éliminations, la zone de gaz, les objectifs, le C4, les manches et les victoires/défaites, ainsi que les 4 répliques du skin d'arme parlant **Horreur** et les annonces FR/EN des 4 cartes (FR : Sable II, Alpes de Givre, Métropole, Atoll Perdu / EN : Operation Sand II, Frost Alps, Metropolis, Lost Atoll) (39 répliques FR+EN, 78 fichiers `.ogg`, canal vocal séparé de l'annonceur). Tous les sons sont en `.ogg` (aucun `.wav` restant) : `bot_bullet_hit.ogg` est joué au point d'impact quand un bot est touché, `demon_laugh_bot_death.ogg` (rire démoniaque) quand un bot est éliminé avec le skin Horreur, et `laser_death_cyberpunk_skin.ogg` lors de la désintégration néon d'un bot éliminé avec le skin Cyberpunk.

## Carte (grande carte jouable ~400 × 400 m)
- **Ville « Sable II » (centre)** : deux rues principales (Rue Centrale N-S et Rue du Marché E-O), trottoirs, passages piétons, lampadaires, véhicules, conteneurs, ruelles. Bâtiments entièrement visitables (portes, fenêtres, toits, intérieurs meublés) : Entrepôt A (Site A), Entrepôt B (Site B), Appartements Les Palmiers, Café Le Sable, Résidence Est, Kiosque. Extérieurs : place avec tour et château d'eau, marché avec étals, parking avec conteneurs. L'enceinte d'origine est percée de 4 portes (nord, sud, est, ouest) vers les nouvelles zones.
- **Plage (sud)** : promenade et chaussée littorale, sable, mer et écume, bar visitable « Bar Le Lagon », deux cabanes de plage visitables, ponton en bois praticable, parasols, palmiers, cactus, rochers, barque, bateau rapide et voilier.
- **Aéroport (est)** : piste balisée, taxiway, aires de trafic et parking, terminal visitable, hangar visitable avec grande porte, tour de contrôle, deux avions de ligne, véhicules, barrières et fret ; clôtures périphériques avec portes ouest et sud.
- **Collines (nord)** : trois terrasses praticables (hauteurs 2,2 m, 4,4 m et 6,6 m) reliées par trois rampes accessibles à pied, rochers, arbres, cactus et buissons, observatoire/bunker visitable au sommet.
- **Avant-poste ouest** : bureau visitable « AVANT-POSTE », checkpoint avec conteneurs, barils et sacs de sable, véhicules, rochers et végétation désertique.
- **Navigation & performance** : les bots BR se dispersent sur toute la carte via 17 points d'intérêt (99 nœuds / 111 arêtes, rampes incluses) ; grille spatiale pour les collisions, la ligne de vue et les tirs/raycasts des bots, ombres recentrées sur le joueur.
- **IA des bots** : détection par ligne de vue, recherche d'un point de couverture (mur/caisse bloquant la vue vers l'ennemi, trajet et point d'arrivée dégagés) ou repli **à l'intérieur d'un bâtiment** proche via le graphe de navigation (passage par les portes), course tactique et maintien à couvert quand ils sont blessés (< 40 % PV), sous le feu ou en rechargement, strafe de combat et poursuite de la dernière position connue. En Battle Royale / Duo, chaque bot reçoit un loadout (arme principale + skin éventuel) puis, après l'atterrissage, se rend à la boutique la plus proche dans le cercle pour appeler son largage, attend la caisse, la rejoint et l'ouvre pour récupérer son arme skinnée (le coéquipier IA du joueur reçoit le sien quand le joueur ouvre le sien).
- **Décor GLB/glTF CC0** :
  - **Kenney** : voitures, bateaux, barils, caisses, bennes, bancs, palettes, barrières, palmiers, arbres, cactus, poubelle.
  - **Quaternius Stylized Nature MegaKit** (édition gratuite) : arbres rouges tordus et arbres morts du désert, arbres verts/pins, buissons, agaves, herbes sèches/vertes, rochers et galets sur la plage, les collines et l'avant-poste.
  - **Quaternius Toon Shooter Game Kit** (même style que les personnages) : conteneurs, caisses et cartons, palettes, sacs de sable, barrières, benne, lampadaires, cônes, barils, bouteilles de gaz, pneus, épave, tank jaune et structure toon à l'avant-poste, fret et mobilier à l'aéroport/plage/collines.
  - Tous ces kits sont sous licence **CC0 1.0** (voir `ASSETS_CREDITS.md`).

## Visée (ADS)
- Maintenir **clic droit** (ou **LT**) pour viser avec toutes les armes : zoom (FOV 45–60° selon l'arme), arme recentrée à l'écran, réticule resserré et dispersion réduite (~42 % de précision en plus), déplacement ralenti et sensibilité ajustée au zoom.
- **AWP** : la visée affiche la lunette complète (FOV 22°) et masque l'arme.
- Tirer, recharger ou changer d'arme interrompt la visée ; elle reprend si le bouton est toujours maintenu après le rechargement.

## Santé & armure (style Warzone)
- **Parachute en cours de partie** (tous modes) : sautez ou marchez depuis un toit / un bâtiment élevé et appuyez sur `Espace` / `A` en l'air pour ouvrir la voile (à partir de 4 m au-dessus de la surface sous le joueur) ; vous descendez et planez comme lors du largage initial, sans dégât à l'atterrissage. `Espace` / `A` à nouveau largue la voile et reprend la chute normale. Impossible sur un simple saut au sol ou sur le toit.
- **Dégâts de chute** : mesurés à la vitesse verticale d'impact. Jusqu'à 12 m/s (saut normal, petite marche) aucun dégât ; entre 12 et 25 m/s dégâts progressifs (5,5 PV par m/s au-dessus de 12, armure absorbée en premier, poussière + vignette/son d'impact) ; au-delà de 25 m/s (chute d'environ 14 m ou plus) élimination immédiate sans agonie (la « seconde vie » peut sauver une fois). Les mêmes seuils s'appliquent au largage libre non freiné ; la voile ouverte annule les dégâts.
- La vie remonte lentement (10 PV/s) après 5 s sans subir de dégâts.
- L'armure absorbe les dégâts en premier, tant qu'elle n'est pas à 0 : la vie ne baisse que lorsque l'armure est vide.
- L'armure ne se régénère jamais (elle est perdue à la mort).

## Lancer le jeu
Double-cliquez sur `LANCER_LE_JEU.bat` (nécessite Python 3), ou lancez manuellement :

```bash
python serve.py 8080
```

Puis ouvrez `http://localhost:8080` dans votre navigateur (Chrome, Edge ou Firefox).

> **Note :** Les modules ES et l'audio Web Audio API nécessitent un serveur HTTP local (ne pas ouvrir `index.html` directement en `file://`).

## Contrôles
| Touche | Action |
|---|---|
| `ZQSD` / `WASD` / `Flèches` | Déplacement — course normale (support automatique AZERTY & QWERTY) |
| `Shift` (maintenir) | Sprint |
| `Shift` (double appui) | Sprint tactique (plus rapide, ~5 s, se recharge quand il n'est pas utilisé) |
| `Alt` (maintenir) | Marche tactique silencieuse (aucun bruit de pas, précision accrue) |
| `Souris` | Viser |
| `Clic gauche` | Tirer / Lancer grenade / Coup de couteau |
| `Clic droit` | Viser (ADS, maintenir) — pour toutes les armes ; lunette complète pour l'AWP |
| `Ctrl` / `C` | S'accroupir (silencieux) — pendant un sprint : glissade |
| `Espace` | Sauter — en l'air (toits / bâtiments élevés, ou en plein largage Battle Royale) : ouvrir / larguer le parachute |
| `R` | Recharger |
| `V` | Poser une plaque d'armure (restaure 50 d'armure, en réserve jusqu'à 3) |
| `G` (maintenir) | À terre : abandonner / se suicider |
| `E` (maintenir) | Duo : réanimer un coéquipier à terre |
| `1` - `6` / `Molette` / `F` | Changer d'arme (6 = mine de proximité) |
| `Tab` | Tableau des scores |
| `M` | Carte tactique plein écran (ouvrir / fermer) |
| `N` | Couper / Activer la musique |
| `Échap` | Pause |

## Contrôles Manette (Xbox / PlayStation / Standard)
Branchez votre manette (USB ou Bluetooth) et appuyez sur un bouton dans le navigateur pour l’activer automatiquement :

| Bouton (Xbox / PS) | Action |
|---|---|
| `Stick gauche` | Déplacement analogique (inclinaison douce : marche silencieuse ; à fond : course/sprint) |
| `Stick droit` | Visée (sensibilité et aide à la visée réglables) |
| `RT` / `R2` | Tirer / Lancer grenade / Couteau |
| `LT` / `L2` | Maintenir pour viser (ADS, toutes les armes ; lunette complète pour l'AWP) |
| `LB` / `RB` (`L1` / `R1`) | Arme précédente / suivante |
| `Croix directionnelle` | Haut: Principale • Droite: Pistolet • Bas: Couteau • Gauche: Grenades |
| `X` / `Carré` | Recharger (ou ramasser caisse/arme, ou maintenir sur site / C4 pour planter / désamorcer) |
| `A` / `Croix` | Sauter (ou valider dans les menus) — en l'air / en plein largage : ouvrir / larguer le parachute |
| `B` / `Rond` | S’accroupir (bascule) / Fermer un menu |
| `L3` | Sprint tactique (style Warzone) |
| `R3` | Carte tactique plein écran (ouvrir / fermer) |
| `Y` / `Triangle` | Ouvrir / fermer le menu d’achat (navigable au D-Pad) |
| `Select` / `Share` | Maintenir pour le tableau des scores |
| `Start` / `Options` | Pause / Reprendre |

La manette prend aussi en charge les **vibrations haptiques** (tirs, headshots, dégâts, explosions) si le modèle est compatible.

## Menu principal (manette)
- `LB` / `RB` : changer d'onglet de la caserne
- `D-Pad` / stick gauche : déplacer le focus entre les boutons de l'onglet actif
- `A` : valider le bouton focalisé (ou déployer si aucun focus)
- `Start` : lancer le match
- `B` : revenir à l'onglet Jouer / fermer un menu
- En jeu : appuis mémorisés pour le rechargement (`X`), le tir (`RT`) et la visée (`LT`), gâchettes analogiques, stick gauche plus réactif.
