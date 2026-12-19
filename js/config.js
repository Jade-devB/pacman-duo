(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  const BASE_SPEED = 7.5;

  const DIRS = {
    NONE: { x: 0, y: 0, angle: 0 },
    LEFT: { x: -1, y: 0, angle: Math.PI },
    RIGHT: { x: 1, y: 0, angle: 0 },
    UP: { x: 0, y: -1, angle: -Math.PI / 2 },
    DOWN: { x: 0, y: 1, angle: Math.PI / 2 },
  };

  // Légende de la carte 28x31 :
  // '#' = Mur | '.' = Gomme (10 pts) | 'o' = Super-gomme (50 pts)
  // ' ' = Couloir / tunnel | '-' = Porte fantômes | 'G' = Maison fantômes | 'X' = Vide extérieur
  const RAW_MAP = [
    '############################',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#o####.#####.##.#####.####o#',
    '#.####.#####.##.#####.####.#',
    '#..........................#',
    '#.####.##.########.##.####.#',
    '#.####.##.########.##.####.#',
    '#......##....##....##......#',
    '######.##### ## #####.######',
    'XXXXX#.##### ## #####.#XXXXX',
    'XXXXX#.##          ##.#XXXXX',
    'XXXXX#.## ###--### ##.#XXXXX',
    '######.## #GGGGGG# ##.######',
    '      .   #GGGGGG#   .      ',
    '######.## #GGGGGG# ##.######',
    'XXXXX#.## ######## ##.#XXXXX',
    'XXXXX#.##          ##.#XXXXX',
    'XXXXX#.## ######## ##.#XXXXX',
    '######.## ######## ##.######',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#.####.#####.##.#####.####.#',
    '#o..##................##..o#',
    '###.##.##.########.##.##.###',
    '###.##.##.########.##.##.###',
    '#......##....##....##......#',
    '#.##########.##.##########.#',
    '#.##########.##.##########.#',
    '#..........................#',
    '############################',
  ];

  const FRUIT_TYPES = [
    { name: 'Cerise', color: '#ff2e63', accent: '#4ade80', points: 100 },
    { name: 'Fraise', color: '#fb7185', accent: '#86efac', points: 300 },
    { name: 'Orange', color: '#fb923c', accent: '#22c55e', points: 500 },
    { name: 'Pomme', color: '#ef4444', accent: '#fde047', points: 700 },
    { name: 'Melon', color: '#4ade80', accent: '#15803d', points: 1000 },
  ];

  // Cibles de dispersion (Scatter) placées hors du labyrinthe
  // afin que chaque fantôme boucle proprement dans son coin externe.
  const SCATTER_TARGETS = {
    blinky: { x: 25, y: -3 },
    pinky: { x: 2, y: -3 },
    inky: { x: 27, y: 32 },
    clyde: { x: 0, y: 32 },
  };

  // Les 4 intersections « zones rouges » où les fantômes non effrayés
  // ne peuvent pas tourner vers le haut (règle arcade Pac-Man 1980).
  const NO_UP_TILES = ['12,11', '15,11', '12,23', '15,23'];

  // Seuils de sortie (en nombre de gommes mangées) après la perte d'une vie.
  const POST_DEATH_RELEASE_DOTS = {
    pinky: 7,
    inky: 17,
    clyde: 32,
  };

  function getLevelSpec(level, isDuo) {
    if (level <= 1) {
      return {
        pacNormalSpeed: 0.8 * BASE_SPEED,
        pacFrightSpeed: 0.9 * BASE_SPEED,
        ghostNormalSpeed: 0.75 * BASE_SPEED,
        ghostFrightSpeed: 0.5 * BASE_SPEED,
        ghostTunnelSpeed: 0.4 * BASE_SPEED,
        elroy1Dots: 20,
        elroy1Speed: 0.8 * BASE_SPEED,
        elroy2Dots: 10,
        elroy2Speed: 0.85 * BASE_SPEED,
        frightDuration: 6.0,
        modeSchedule: [7, 20, 7, 20, 5, 20, 5, Infinity],
        releaseDots: { pinky: 0, inky: isDuo ? 35 : 30, clyde: isDuo ? 90 : 80 },
        inactivityLimit: 4.0,
      };
    }

    if (level <= 4) {
      const releaseDots =
        level === 2
          ? { pinky: 0, inky: isDuo ? 15 : 0, clyde: isDuo ? 60 : 50 }
          : { pinky: 0, inky: 0, clyde: isDuo ? 20 : 0 };
      return {
        pacNormalSpeed: 0.9 * BASE_SPEED,
        pacFrightSpeed: 0.95 * BASE_SPEED,
        ghostNormalSpeed: 0.85 * BASE_SPEED,
        ghostFrightSpeed: 0.55 * BASE_SPEED,
        ghostTunnelSpeed: 0.45 * BASE_SPEED,
        elroy1Dots: 30,
        elroy1Speed: 0.9 * BASE_SPEED,
        elroy2Dots: 15,
        elroy2Speed: 0.95 * BASE_SPEED,
        frightDuration: [5.0, 4.0, 3.0][level - 2],
        modeSchedule: [7, 20, 7, 20, 5, 1033, 1 / 60, Infinity],
        releaseDots,
        inactivityLimit: 4.0,
      };
    }

    return {
      pacNormalSpeed: 1.0 * BASE_SPEED,
      pacFrightSpeed: 1.0 * BASE_SPEED,
      ghostNormalSpeed: 0.95 * BASE_SPEED,
      ghostFrightSpeed: 0.6 * BASE_SPEED,
      ghostTunnelSpeed: 0.5 * BASE_SPEED,
      elroy1Dots: 40,
      elroy1Speed: 1.0 * BASE_SPEED,
      elroy2Dots: 20,
      elroy2Speed: 1.05 * BASE_SPEED,
      frightDuration: Math.max(1.5, 3.0 - (level - 4) * 0.3),
      modeSchedule: [5, 20, 5, 20, 5, 1037, 1 / 60, Infinity],
      releaseDots: { pinky: 0, inky: 0, clyde: 0 },
      inactivityLimit: 3.0,
    };
  }

  PacManDuo.Config = {
    COLS: 28,
    ROWS: 31,
    TILE: 21,
    BASE_SPEED,
    EXTRA_LIFE_SCORE: 10000,
    HIGHSCORE_KEY: 'pacman_duo_highscore_v1',
    MODE_SCHEDULE: [7, 20, 7, 20, 5, 20, 5, Infinity],
    DIRS,
    // Ordre officiel de départage Namco : HAUT > GAUCHE > BAS > DROITE
    DIR_LIST: [DIRS.UP, DIRS.LEFT, DIRS.DOWN, DIRS.RIGHT],
    RAW_MAP,
    FRUIT_TYPES,
    SCATTER_TARGETS,
    NO_UP_TILES,
    POST_DEATH_RELEASE_DOTS,
    getLevelSpec,
  };
})(window);
