(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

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

  PacManDuo.Config = {
    COLS: 28,
    ROWS: 31,
    TILE: 21,
    HIGHSCORE_KEY: 'pacman_duo_highscore_v1',
    MODE_SCHEDULE: [7, 20, 7, 20, 5, 20, 5, Infinity],
    DIRS,
    DIR_LIST: [DIRS.UP, DIRS.LEFT, DIRS.DOWN, DIRS.RIGHT],
    RAW_MAP,
    FRUIT_TYPES,
  };
})(window);
