# PAC-MAN DUO — Architecture du projet

## Lancer le jeu
Ouvrez `index.html` dans votre navigateur (en local via `file://` ou en ligne via GitHub Pages).
Tous les scripts utilisent le namespace `window.PacManDuo` (sans module ES), donc aucun serveur local n'est requis.

## Organisation des fichiers

### Page principale
- `index.html` — Structure HTML (bandeau des scores, canvas de jeu, menu et pause).
- `.gitattributes` — Conservation des fins de ligne `LF` dans tout le dépôt.

### Styles (`styles/`)
- `styles/base.css` — Couleurs globales, police, mise en page et bannière d'erreur.
- `styles/hud.css` — Bandeau supérieur : cartes J1/J2, scores, vies et barre d'outils.
- `styles/menus.css` — Cadre du jeu et fenêtres superposées (menu principal, pause, fin de partie).

### Logique & Rendu (`js/`)
- `js/config.js` — Constantes, carte 28×31, fruits, coins Scatter, 4 zones rouges et paliers de niveaux.
- `js/audio.js` — Bruitages rétro générés via Web Audio API (`SoundFX`, dont le jingle de vie bonus).
- `js/labyrinthe.js` — Grille, collisions murs/tunnels, zones rouges et carte de distances BFS vers la maison.
- `js/joueurs.js` — Création, vitesses par niveau, cornering tolérant, respawn sûr en duo et collecte.
- `js/fantomes-ia.js` — Ciblage authentique (Blinky, Pinky, Inky, Clyde) et répartition entre J1 et J2.
- `js/fantomes.js` — Sortie progressive par compteur de gommes, transitions de maison, vitesses et collisions.
- `js/rendu.js` — Dessin Canvas (murs néon pré-rendus en cache hors-écran, gommes groupées, animation de défaite).
- `js/interface.js` — Mise à jour optimisée du HUD (cache DOM), boutons, menus et record `localStorage`.
- `js/clavier.js` — Contrôles clavier J1 (Flèches), J2 (ZQSD / WASD) et raccourcis.
- `js/main.js` — État global, vie bonus à 10 000 pts, phases de jeu, progression des niveaux et boucle principale.

## Mécaniques fidèles au Pac-Man de 1980 (adaptées à 2 joueurs)
- **Alternance Dispersion (Scatter) / Poursuite (Chase)** : les fantômes bouclent d'abord dans les 4 coins *extérieurs* au labyrinthe (`(25,-3)`, `(2,-3)`, `(27,32)`, `(0,32)`), laissant un vrai temps de respiration.
- **Sortie progressive de la maison** : compteur de gommes (Pinky immédiatement, Inky vers 30–35 gommes, Clyde vers 80–90 gommes au niveau 1 ; `7 / 17 / 32` après une perte de vie) avec minuterie de secours si aucune gomme n'est mangée pendant 4 s.
- **4 zones rouges sans demi-tour vers le haut** : intersections `(12,11)`, `(15,11)`, `(12,23)` et `(15,23)` interdites vers le haut aux fantômes en mode normal.
- **Personnalités et répartition J1 / J2** :
  - **Blinky** (rouge) poursuit J1 (avec hystérésis si J2 est nettement plus proche) et active **Cruise Elroy** en fin de niveau (suspendu après une perte de vie jusqu'à la sortie de Clyde).
  - **Pinky** (rose) vise 4 cases devant J2 (avec hystérésis vers J1).
  - **Inky** (cyan) combine la position de Blinky et le joueur que Blinky ne cible pas.
  - **Clyde** (orange) chasse le joueur le plus proche, mais retourne dans son coin dès qu'un joueur vivant est à 8 cases ou moins.
- **Équilibrage arcade** : Pac-Man est plus rapide que les fantômes au niveau 1 (`80%` contre `75%`), ralentissement dans tout le tunnel (`col <= 5` ou `col >= 22`), demi-tours des fantômes différés au prochain centre de case, retour optimal des yeux mangés par BFS, et **1 vie bonus à 10 000 pts**.
- **Pertes de vie** : en solo ou lorsque le dernier joueur tombe, animation de défaite et réinitialisation propre du plateau ; en duo lorsqu'un partenaire est encore en jeu, respawn différé sur la case de départ la plus éloignée des fantômes avec invulnérabilité temporaire.

## Touches
- **Joueur 1 (Jaune)** : Flèches directionnelles (`↑ ↓ ← →`)
- **Joueur 2 (Vert Néon)** : `Z Q S D` (bascule en `W A S D` possible en un clic)
- **Entrée** : Lancer / relancer une partie
- **P** ou **Espace** : Pause
- **M** : Couper / activer le son
- **R** : Recommencer la partie
