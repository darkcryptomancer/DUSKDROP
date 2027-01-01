# Changelog — DUSKDROP : LAST OPS PROTOCOL (Godot)

## v0.17.0 — 2027-01-01
- Lab de test armes au demarrage (splash -> DevLab sans lobby), reglage interactif F6 (mains + arme attachee + rotations + sauvegarde hip/ADS), ADS mire fer recentree, pose mains fusils/pistolets

## v0.16.0 — 2027-01-01
- Casual Man Vinish en lobby + bras/mains FPS ancre sur les poignets (31/31 armes, test objectif), verre optiques translucide (caps noirs retires, credit modifie), X manette recharge hors boutique/coffre, pack stairs-and-ladders (22 packs/246 GLB)

## v0.15.0 — 2027-01-01
- Renommage armes selon apparence (31 noms generiques), modes de tir (3 fusils semi-auto), optiques verre translucide + 24 reticules HUD (12 lunettes, 12 points rouges), base-bodies + animation-library Vinish vendorises (23 GLB, total 233 GLB/20 packs), editeur de perso documente

## v0.14.0 — 2027-01-01
- Armes dedoublonnees (31), reticule procedural retire (ADS sur mire/lunette du modele), sn_700 visee mire, manette Y=arme/X=shop/Croix bas=recharger/RB=grenade, 12 packs vetements/accessoires/EPI/casques/tenues Vinish (142 GLB, total 210 GLB/18 packs)

## v0.13.0 — 2027-01-01
- Lot 2 cloture armes : les 41 armes passent en modeles Vinish (37 uniques + variantes), renommages coherents, 50 anciens GLB Guns50 supprimes, docs/credits

## v0.12.0 — 2027-01-01
- Lot 1 Vinish etapes 2-4 : 5 armes pilotes first-person (M4A1/AWP/Mossberg/MP9/pistolet) + grenades/mines Vinish (ExplosivesData) + suppression anciens GLB + lien de soutien Vinish

## v0.11.3 — 2027-01-01
- Lot 1 Vinish etape 1 : 58 GLB (weapons, handguns, shotguns/SMG, attachments, rifles) vendorises + manifeste + credits CC BY + catalogue mode Creation F8

## v0.11.2 — 2027-01-01
- Anti-pop : suppression visibility_range_end 250 m et AABB MultiMesh centree sur le chunk ; F8/Quitter/Echap ressortent du mode Creation

## v0.11.1 — 2027-01-01
- Mode Creation : objet en main facon Icarus (viser + voler avec l'objet), echelle par defaut normalisee, molette/curseur Taille 0,1-8x, modeles recentres

## v0.11.0 — 2027-01-01
- Sable II : toutes vitres cassables, herbe texturee, zone en pointilles rouges, reperes batiments/HUD/grille F9, mode Creation F8 + bibliotheque GLB telechargeable

## v0.10.1 — 2027-01-01
- Sable II 3e passe qualite : voirie procédurale, relief jouable, fenêtres franchissables, toits à pignons, escaliers descendables, véhicules Quaternius, mipmaps (sable stable), préchargement des chunks et végétation MultiMesh

## v0.10.0 — 2027-01-01
- Sable II : refonte visuelle premium (routes Innerscene, ponts, textures CC0 Poly Haven, eau animée, escaliers en marches, mobilier, POI typés), alerte hors zone rouge + voix TTSMP3 FR/EN, correctif artefact ciel, fluidité (698 draw calls / 60 fps)

## v0.9.0 — 2027-01-01
- Sable II : carte Battle Royale 1200 m (15 POI, 36 chunks de 200 m, bake par chunks, streaming 3x3, GLB Innerscene, 60 bots / 25 binômes)

## v0.8.61 — 2026-12-31
- Recul : suppression du plafond de 0,20 rad — la visée continue de monter tant que l'arme tire (limite physique ~1,30 rad), puis redescend après 0,20 s sans tir.

## v0.8.60 — 2026-12-31
- Recul style Warzone : montée accumulée pendant la rafale (motif vertical + dérive horizontale en S, premier tir renforcé, atténuation ADS/accroupi, plafond 0,20 rad) et récupération après 0,20 s sans tir ; kick visuel du viewmodel proportionnel au recul de l'arme.

## v0.8.59 — 2026-12-31
- Documentation : composants futurs et stats dérivées (weapons.json = stats de base sans composants ; modificateurs add/mul/set documentés dans data/README.md, TODO-PLAN item 26 et GameData).

## v0.8.58 — 2026-12-31
- Armes : application des stats corrigées d'armes_corrige.json à chaque arme (recul recoil_pitch/recoil_yaw explicite pour les 41 armes + descriptions corrigées).

## v0.8.57 — 2026-12-31
- Explosifs : tailles en jeu augmentées (~+25 %) ; effets d'explosion/fumée/fire allégés (quads billboard, particules et ressources partagées) pour supprimer les chutes de framerate.

## v0.8.56 — 2026-12-31
- Suppression de la bombe nucléaire (nuke) : retirée du registre des explosifs, des strings, du modèle GLB et des effets.

## v0.8.55 — 2026-12-31
- Canon scié et Baikal IZH-18 : classe affichée « Fusil à bascule » (au lieu de « Fusil à pompe ») dans la boutique et le loadout.

## v0.8.54 — 2026-12-31
- Shotguns : les 4 fusils à pompe gardent pump_shotgun_reload par cartouche ; les fusils à bascule (canon scié juxtaposé, Baikal IZH-18) jouent shotgun_pump une seule fois et chargent toutes les cartouches à la fin.

## v0.8.53 — 2026-12-31
- Sons de tir dédiés : pistol_shot (7 pistolets) et revolver_shot (5 revolvers) ; MP9 conserve 9mm_shot.

## v0.8.52 — 2026-12-31
- Revolvers : son de rechargement dédié revolver_reload.ogg (les 5 revolvers), le tir reste 9mm_shot.ogg.

## v0.8.51 — 2026-12-31
- MP9 (9 mm) : utilise 9mm_shot + 9mm_reload ; shotguns : rechargement cartouche par cartouche avec pump_shotgun_reload joué une fois par cartouche insérée.

## v0.8.50 — 2026-12-31
- Sons 9 mm (tir + rechargement pour les 12 pistolets/revolvers) et rechargement pompe (6 shotguns) intégrés.

## v0.8.49 — 2026-12-31
- GameData : prise en compte de la surcharge reload_audio propre à l'arme (MP5, MP5K, M4A1, M16) ; audit audio renforcé.

## v0.8.48 — 2026-12-31
- MP5K : utilise aussi les nouveaux sons MP5 (mp5_shot.ogg + reload_mp5.ogg) en plus de l'APC9 Pro (id mp5).

## v0.8.47 — 2026-12-31
- MP5 : son de tir mp5-shot.ogg (mp5_shot.ogg) et son de rechargement mp5-reloading.ogg (reload_mp5.ogg) dédiés.

## v0.8.46 — 2026-12-31
- MP5 : son de rechargement mp5-reloading.ogg (reload_mp5.ogg) dédié.

## v0.8.45 — 2026-12-31
- Explosifs du pack Guns & Explosives : 9 létaux (HE, frag, M24, Molotov, bombe nucléaire, mine AT, Claymore, C4, bombe artisanale) et 3 tactiques (flashbang, fumigène, lance-fusée) avec modèles GLB texturés, effets dédiés, badges HUD et sélection boutique/loadout ; son de chute explosive_fall, nouveau son AK-47 et rechargement M4A1/M16.

## v0.8.44 — 2026-12-31
- Fenêtres cassées : nouveau son broken-glass.mp3 converti en Ogg Vorbis (window_glass_broken.ogg) joué à la casse des vitres.

## v0.8.43 — 2026-12-31
- Arène : fenêtres élargies en hauteur (allège 0,6 → 0,45 m, linteau 2,6 → 3,4 m) pour sauter au travers sans se cogner ; carte Sable rebakée.

## v0.8.42 — 2026-12-31
- Grenade : nouveau son de lancer swoosh-launch.mp3 converti en Ogg Vorbis (grenade_throw.ogg) pour tous les types de grenades.

## v0.8.41 — 2026-12-31
- Grenade : lancement manette sur RB (weapon_next déplacé sur Croix bas), badge grenade dans le HUD (icône, HE GRENADE, touches G/RB, réserve ∞, grisé pendant le cooldown) et aide [G] Grenade.

## v0.8.40 — 2026-12-31
- Grenade : lancer déclenché par événement (plus fiable que le polling physique) + indication [G] Grenade dans les aides HUD du terrain d'entraînement.

## v0.8.39 — 2026-12-31
- Terrain d'entraînement : grenade HE jouable (touche G / croix bas manette, action remappable throw_grenade) — lancer physique avec grenade.glb, mèche 2.1 s, explosion lumineuse/son, souffle qui renverse cibles, caisses/barils et vitres ; test smoke ajouté.

## v0.8.38 — 2026-12-31
- Voitures détaillées à l'échelle réelle 1:1 (sans normalisation de hauteur) pour une taille crédible face au joueur et aux bâtiments.

## v0.8.37 — 2026-12-31
- Arène : voitures Kenney basse définition remplacées par les voitures détaillées du Cars Pack (taxi, SUV, berlines, cop, sport) ; suppression de assets/models/props/car.

## v0.8.36 — 2026-12-31
- Viewmodel : position et échelle x/y de l'arme compensées selon la FOV choisie (tan(fov/2)/tan(36°), profondeur inchangée) pour garder la même place/taille à l'écran qu'à 72°.

## v0.8.35 — 2026-12-31
- Correction du scroll des menus dans l'arène : SCROLL_MODE_SHOW_NEVER au lieu de DISABLED pour masquer un petit débordement (le panneau Paramètres ne grandit plus à 1260 px dans le menu pause et redevient défilable).

## v0.8.34 — 2026-12-31
- Suppression des objets toon inutilisés du projet Godot (assets/models/props/toon, 34 gltf + textures/imports).

## v0.8.33 — 2026-12-31
- ARMES : alignement vertical des 6 cartes du loadout (en-tête à hauteur fixe 20 px, zone vignette de 68 px réservée même sans modèle).

## v0.8.32 — 2026-12-31
- ARMES : grenade GLB intégrée (aperçu 3D dans la carte ÉQUIPEMENT LÉTAL, vignette dans le sélecteur HE Grenade, modèle posé sur la table du lobby quand l'équipement létal est HE).

## v0.8.31 — 2026-12-31
- Menus : ascenseurs parasites évités (Paramètres : tolérance 24 px + hauteur de panneau ajustée ; onglets du lobby : tolérance 32 px).

## v0.8.30 — 2026-12-31
- Splash : traduction FR du pitch ajustée avec 'pour le fun'.

## v0.8.29 — 2026-12-31
- Splash : ajout du texte de positionnement dans la carte (premier FPS Battle Royale 100 % solo, hors ligne, sans multijoueur, pour le fun) en EN/FR.

## v0.8.28 — 2026-12-31
- Écran de chargement : sous-titre du logo remplacé par LAST OPS PROTOCOL (cohérent avec le cover).

## v0.8.27 — 2026-12-31
- Splash : suppression du titre DUSKDROP dans la carte (déjà présent dans le logo du cover) ; test smoke_splash ajusté.

## v0.8.26 — 2026-12-31
- Splash : suppression du sous-titre 'OPERATION: SAND II' de la carte (spécifique à une seule map).

## v0.8.25 — 2026-12-31
- Splash : voile de dégradation éclairci (0.42/0.80 → 0.06/0.36) pour un cover plus lumineux.

## v0.8.24 — 2026-12-31
- Splash : carte encore réduite (310 px, titre 33, bouton 156×34) et placée sous le logo/sous-titre du cover (dernier tiers de l'écran).

## v0.8.23 — 2026-12-31
- Écran de chargement noir & orange animé (LOADING…/CHARGEMENT…, points animés, barre défilante, pulsation) entre splash et lobby ; carte du splash réduite (410 px, titre 42, bouton 200×42).

## v0.8.22 — 2026-12-31
- Lobby : effets de lumière et d'ambiance sur la scène personnage/table/armes (projecteur théâtral, contre-jour bleuté, rebond chaud, halo au sol, poussières lumineuses, projecteur dédié au plateau, scintillement léger).

## v0.8.21 — 2026-12-31
- Lobby : casier remplacé par une table d'atelier (bois + piètement métal) en légère diagonale derrière l'opérateur, armes du loadout posées à plat dessus.

## v0.8.20 — 2026-12-31
- Casier du lobby : retrait de tout l'équipement sous le pistolet (plaques, létal, tactique, perk, étagère et tapis) — à revoir plus tard.

## v0.8.19 — 2026-12-31
- Casier du lobby plus sobre : porte métal sombre entrouverte, accents orange fins, étagères avec rebords, armes sur crochets/présentoir, équipement posé et éclairage adouci.

## v0.8.18 — 2026-12-31
- Lobby : opérateur de face en Idle (sans arme en main) + casier de loadout 3D à côté (arme principale en haut, secondaire au milieu, plaques/létal/tactique/perk en bas, porte ouverte, bandeau et lumière orange).

## v0.8.17 — 2026-12-31
- Lobby : arme principale tenue agrandie (0.95 → 1.15) et main gauche avancée sur le garde-main.

## v0.8.16 — 2026-12-31
- Lobby : opérateur tenant l'arme principale à deux mains (IK), sniper en bandoulière, pistolet à la ceinture ; visage d'origine avec sourcils/yeux noirs uniquement.

## v0.8.15 — 2026-12-31
- Opérateur du lobby : visage corrigé (yeux blancs d'origine masqués, peau + sourcils/yeux noirs + bouche neutre visibles) et armes repositionnées (fusil en bandoulière dans le dos, pistolet en holster à la hanche).

## v0.8.14 — 2026-12-31
- Opérateur du lobby : visage avec peau, sourcils et yeux noirs et bouche neutre (trait horizontal), attaché à l'os Head pour suivre l'animation Idle.

## v0.8.13 — 2026-12-31
- Lobby : opérateur 3D net (suréchantillonnage ×2), palette peau/tenue camo verte, animation Idle et armes du loadout en main/hanche ; fiche arme : rotation de l'aperçu 3D au stick droit manette.

## v0.8.12 — 2026-12-31
- ARMES : boutons CHANGER des cartes principale/secondaire accessibles à la manette (Haut depuis la carte, Gauche/Droite entre les CHANGER, A ouvre le sélecteur, B revient).

## v0.8.11 — 2026-12-31
- ARMES : navigation manette améliorée (focus initial sur l'option équipée, grille du sélecteur câblée en sautant les armes verrouillées, onglets COMPOSANTS/CAMOS accessibles, fermeture par B/FERMER).

## v0.8.10 — 2026-12-31
- Suppression des info-bulles restantes de la boutique d'entraînement (texte au survol qui apparaissait et disparaissait).

## v0.8.9 — 2026-12-31
- ARMES : suppression des info-bulles au survol des cartes/options (texte parasite qui apparaissait puis disparaissait au clic).

## v0.8.8 — 2026-12-31
- Armurerie : tailles harmonisées par catégorie dans les aperçus 3D (pistolets/revolvers ~0.45, PM ~0.66, fusils 1.0, snipers 1.06).

## v0.8.7 — 2026-12-31
- ARMES : suppression de l'ascenseur parasite (marge de tolérance de 24 px avant d'activer le scroll) et fiche arme légèrement compactée.

## v0.8.6 — 2026-12-31
- Armurerie : vue de profil corrigée (canon vers la gauche, plus de vue de dos) et cartes d'armes/panneaux du sélecteur plus opaques pour la lisibilité sur le fond du lobby.

## v0.8.5 — 2026-12-31
- Descriptions des armes traduites en anglais (desc_en dans weapons.json) ; GameData.localized_weapon_desc choisit FR/EN selon la langue, utilisée par l'armurerie du lobby et la boutique d'entraînement.

## v0.8.4 — 2026-12-31
- Descriptions des 41 armes réécrites en français : rôle, points forts/faibles et statistiques précises, sans mention de modèle 3D ni de ressemblance.

## v0.8.3 — 2026-12-31
- Armurerie : aperçu des armes avec les matériaux d'origine des GLB (comme le web, fini l'aspect orange) et filtrage anisotrope pour un rendu net.

## v0.8.2 — 2026-12-31
- Armurerie : aperçu des armes en vue de côté par défaut et rendu des vignettes/fiche en suréchantillonnage ×2 (images nettes, cadrage adapté au viewport).

## v0.8.1 — 2026-12-31
- Fiche arme : hauteur de l'aperçu 3D réduite pour tenir sans barre de défilement parasite (overflow 8 px supprimé).

## v0.8.0 — 2026-12-31
- Lobby façon web : opérateur 3D, loadout actif 2×2, opérations/mode/niveau, carte GAME MODE ; ARMES : pages distinctes (ensemble avec vignettes 3D, sélecteur grille 4 colonnes avec stats et description, fiche arme 3D interactive avec caractéristiques et description JSON).

## v0.7.0 — 2026-12-31
- Lobby : onglet ARMES & LOADOUTS fonctionnel (5 loadouts façon Warzone persistés dans ProfileStore, sélection armes/équipement/plaques/perk, déblocage par niveau, application au joueur au lancement) ; profil v2 avec migration.

## v0.6.2 — 2026-12-31
- Lobby : chip joueur cliquable ouvrant un menu Profil (liste des profils, nouveau profil, QUIT GAME avec fondu) ; navigation croix/barre et B pour fermer.

## v0.6.1 — 2026-12-31
- Paramètres : FOV 60–110° (défaut 72°) appliquée en direct à la caméra du joueur ; curseurs réservés aux réglages continus, tous les choix discrets en listes déroulantes (VSync, MSAA, qualité, etc.).

## v0.6.0 — 2026-12-31
- Affichage : résolutions jusqu'au 4K UHD (1280×720 → 3840×2160) et filtre daltonien (deutéranopie/protanopie/tritanopie/achromatopsie via l'autoload ColorFilter).

## v0.5.0 — 2026-12-31
- Paramètres : accélération matérielle ON/OFF (repli léger sans MSAA/anisotrope/ombres, 3D ≤ 0.5, textures basse si OFF) et VSync ON/OFF (DisplayServer.window_set_vsync_mode), persistés dans [display].

## v0.4.12 — 2026-12-31
- Paramètres : les onglets reconstruits rechargent les valeurs sauvegardées (curseurs/dropdowns alignés sur settings.cfg) ; réécriture de settings.cfg à la fermeture.

## v0.4.11 — 2026-12-31
- Lobby : RT atteint de nouveau RÉGLAGES (cycle à 9 onglets, RT depuis PROFIL) ; le bouclage arrière LT depuis LOBBY saute RÉGLAGES pour ne pas rouvrir le panneau après B.

## v0.4.10 — 2026-12-31
- Lobby : LT/RT ne parcourent que les 8 onglets principaux (RÉGLAGES exclu, ouvert via la barre d'onglets focus+A comme le web) ; après B, LT/RT ne rouvrent plus les Paramètres ; aide mise à jour.

## v0.4.9 — 2026-12-31
- Paramètres : verrouillage du parcours LT/RT (scroll parent jusqu'à RÉGLAGES puis LT/RT = onglets internes du panneau, B = retour lobby).

## v0.4.8 — 2026-12-31
- Paramètres : LT/RT changent les onglets internes du panneau (hors capture de touche), aide mise à jour ; hauteur du panneau ajustée (chrome fixe 250 px, max 560 px).

## v0.4.7 — 2026-12-31
- Focus manette/clavier renforcé : cadre clair 3 px + halo orange et débord sur les cartes/boutons du lobby, contour lumineux sur la ligne active des Paramètres.

## v0.4.6 — 2026-12-31
- Fondus subtils sur tous les écrans (autoload ScreenFade : splash/lobby/chargement/arène, onglets, Paramètres, pause) ; clic souris libéré au relâchement (activation conservée) ; LT/RT actifs aussi depuis les Paramètres.

## v0.4.5 — 2026-12-31
- Harmonisation typographique style Warzone : polices compactes dans le lobby (marque, panneaux, carte entraînement, cartes d'équipe avec pastille compteur en haut à droite, sous-menus) et dans les Paramètres (titre, onglets, lignes, boutons).

## v0.4.4 — 2026-12-31
- Lobby : fiabilisation LT/RT (seuil analogique abaissé à 0.2 avec hystérésis, zone morte actions 0.2) pour que LT fonctionne sur toutes les manettes.

## v0.4.3 — 2026-12-31
- Lobby : retour arrière avec B manette Xbox (ui_cancel / Échap) depuis les sous-menus et les Paramètres.

## v0.4.2 — 2026-12-31
- Lobby : changement d'onglet manette via LT/RT (au lieu de gauche/droite), badge Opérations indiquant la manette connectée (nom du modèle, mise à jour à la connexion).

## v0.4.1 — 2026-12-31
- Lobby : focus souris libéré (plus de cadre collé), reprise propre à la manette/clavier ; Paramètres : scroll normal de toute la page (plus de petite zone de scroll sur les lignes).

## v0.4.0 — 2026-12-31
- Lobby style Warzone après le splash : barre supérieure (9 onglets, portefeuille, joueur/XP), onglet LOBBY (rotation de carte, DAILY, quête, loadout, opérations, carte ENTRAÎNEMENT avec vignette vers loading.tscn, vignettes des 4 cartes à venir, équipes), sous-menus PROFIL et RÉGLAGES fonctionnels, placeholders pour les autres onglets.

## v0.3.0 — 2026-12-31
- Item 7 : reconfiguration clavier / souris / manette (KeybindSettings, onglet TOUCHES, capture d'événements, conflits, réinitialisation, persistance [keybinds], smoke arène).

## v0.2.2 — 2026-12-31
- Carte de chargement du terrain d'entraînement : suppression des dernières mentions 'Sable II' (mode, rappel, statut de chargement).

## v0.2.1 — 2026-12-31
- Splash : copyright © XYNTARO ARCADE 2026 ; carte de chargement du terrain d'entraînement nettoyée (textes obsolètes retirés, vignette de la grande carte supprimée) ; choix de langue en liste déroulante.

## v0.2.0 — 2026-12-31
- Écran Paramètres complet : onglets CONTRÔLES / AFFICHAGE / AUDIO / LANGUE (fenêtré/plein écran, échelle 3D, MSAA, anisotrope, ombres, textures, volumes par bus, mute), application en direct et persistance `user://settings.cfg`.
- Localisation EN/FR (`localization/strings.csv`) : anglais par défaut au lancement, bascule de langue en liste déroulante dans les Paramètres, retraduction en direct (HUD, pause, boutique, carte tactique).
- Profils joueur multiples persistants (`ProfileStore` : `user://profiles.json` + `user://profiles/<id>.json`, profil actif mémorisé, migration legacy/v0, récupération index corrompu).
- Première page (splash) avec cover, copyright XYNTARO ARCADE 2026 et version ; système de version `VERSION` + outil `tools/bump_version.py`.
- Images compactées (WebP) : fond de chargement, affiches/cibles, vignettes des 4 cartes ; page de chargement par carte.

## v0.1.0 — 2026-12-30
- Socle Godot 4.5.1 : terrain d'entraînement Sable 96 × 96 m pré-cuit, joueur FPS, HUD/radar/tacmap, boutique d'entraînement 41 armes, page de chargement, menu minimal, réglages contrôles de base.
