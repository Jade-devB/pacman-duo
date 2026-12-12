# PAC-MAN DUO — Architecture du projet

## Lancer le jeu
Ouvrez `index.html` dans votre navigateur (en local ou via GitHub Pages).

## Organisation des fichiers

### Page principale
- `index.html` — Structure HTML (bandeau des scores, canvas de jeu, menu et pause).

### Styles (`styles/`)
- `styles/base.css` — Couleurs globales, police, mise en page et bannière d'erreur.
- `styles/hud.css` — Bandeau supérieur : cartes J1/J2, scores, vies et barre d'outils.
- `styles/menus.css` — Cadre du jeu et fenêtres superposées (menu principal, pause, fin de partie).

### Logique & Rendu (`js/`)
- `js/config.js` — Constantes du jeu : carte 28×31, directions, fruits bonus et durées.
- `js/audio.js` — Bruitages rétro générés via Web Audio API (`SoundFX`).
- `js/labyrinthe.js` — Lecture de la carte, collisions murs/tunnels et calculs de grille.
- `js/joueurs.js` — Création, déplacements fluides et collecte des gommes/fruits des 2 Pac-Mans.
- `js/fantomes.js` — IA des 4 fantômes (Blinky, Pinky, Inky, Clyde) et collisions avec les joueurs.
- `js/rendu.js` — Dessin sur Canvas (avec pré-rendu des murs en cache hors-écran).
- `js/interface.js` — Mise à jour optimisée du HUD (uniquement en cas de changement), boutons et record.
- `js/clavier.js` — Contrôles clavier J1 (Flèches), J2 (ZQSD / WASD) et raccourcis.
- `js/main.js` — Point d'entrée : état global, progression des niveaux et boucle d'animation.

## Touches
- **Joueur 1 (Jaune)** : Flèches directionnelles (`↑ ↓ ← →`)
- **Joueur 2 (Vert Néon)** : `Z Q S D` (bascule en `W A S D` possible en un clic)
- **Entrée** : Lancer / relancer une partie
- **P** ou **Espace** : Pause
- **M** : Couper / activer le son
- **R** : Recommencer la partie
