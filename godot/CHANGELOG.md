# Changelog — DUSKDROP : LAST OPS PROTOCOL (Godot)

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
