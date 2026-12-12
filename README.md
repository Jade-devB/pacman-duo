# PAC-MAN DUO — Architecture du projet

## Lancer le jeu
Double-cliquez sur `index.html` pour l'ouvrir dans Firefox, Chrome ou Edge.
(Tous les scripts sont chargés sans module ES, donc le jeu fonctionne directement en `file://` sans serveur.)

## Organisation des fichiers

- `index.html` — Page principale : structure HTML du tableau de bord (HUD), du canvas de jeu et des menus.
- `styles/arcade.css` — Styles visuels : thème arcade néon, mise en page, cartes de score/vies et fenêtres superposées.
- `js/audio.js` — Synthétiseur de bruitages rétro via Web Audio API (`SoundFX`).
- `js/labyrinthe.js` — Carte 28×31, gestion des murs/tunnels et dessin du labyrinthe, des gommes et des fruits bonus.
- `js/joueurs.js` — Gestion des 2 Pac-Mans (déplacements fluides, file d'attente des virages, collecte des gommes, rendu).
- `js/fantomes.js` — Comportement et affichage des 4 fantômes (Blinky, Pinky, Inky, Clyde) et collisions avec les joueurs.
- `js/jeu.js` — Point d'entrée principal : liaison des boutons, gestion clavier, boucle d'animation, modes Co-op / Versus / Solo et score.

## Touches
- **Joueur 1 (Jaune)** : Flèches directionnelles (`↑ ↓ ← →`)
- **Joueur 2 (Vert Néon)** : `Z Q S D` (ou `W A S D` via le bouton de bascule)
- **Entrée** : Lancer / relancer une partie depuis le menu ou l'écran de fin
- **P** ou **Espace** : Pause
- **M** : Couper / activer le son
- **R** : Recommencer la partie
