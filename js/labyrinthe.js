(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  const COLS = 28;
  const ROWS = 31;
  const TILE = 21;

  // Légende de la carte :
  // '#' = Mur
  // '.' = Pac-gomme (10 pts)
  // 'o' = Super-gomme (50 pts)
  // ' ' = Couloir vide / tunnel
  // '-' = Porte de la maison des fantômes
  // 'G' = Intérieur de la maison des fantômes
  // 'X' = Vide extérieur hors du labyrinthe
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

  const DIRS = {
    NONE: { x: 0, y: 0, angle: 0 },
    LEFT: { x: -1, y: 0, angle: Math.PI },
    RIGHT: { x: 1, y: 0, angle: 0 },
    UP: { x: 0, y: -1, angle: -Math.PI / 2 },
    DOWN: { x: 0, y: 1, angle: Math.PI / 2 },
  };
  const DIR_LIST = [DIRS.UP, DIRS.LEFT, DIRS.DOWN, DIRS.RIGHT];

  const FRUIT_TYPES = [
    { name: 'Cerise', color: '#ff2e63', accent: '#4ade80', points: 100 },
    { name: 'Fraise', color: '#fb7185', accent: '#86efac', points: 300 },
    { name: 'Orange', color: '#fb923c', accent: '#22c55e', points: 500 },
    { name: 'Pomme', color: '#ef4444', accent: '#fde047', points: 700 },
    { name: 'Melon', color: '#4ade80', accent: '#15803d', points: 1000 },
  ];

  function parseGrid(state) {
    state.grid = RAW_MAP.map((row) => row.split(''));

    // Libère les cases de départ des joueurs
    if (state.mode === 'solo') {
      state.grid[23][13] = ' ';
      state.grid[23][14] = ' ';
    } else {
      state.grid[23][12] = ' ';
      state.grid[23][15] = ' ';
    }

    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.grid[r][c] === '.' || state.grid[r][c] === 'o') {
          count++;
        }
      }
    }
    state.pelletsRemaining = count;
    state.totalPellets = count;
  }

  function wrapCol(col) {
    if (col < 0) return COLS - 1;
    if (col >= COLS) return 0;
    return col;
  }

  function isWall(ch) {
    return ch === '#' || ch === 'X';
  }

  function canEntityPass(state, col, row, isGhost, allowGate) {
    if (row === 14 && (col < 0 || col >= COLS)) return true;
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return false;
    const ch = state.grid[row][col];
    if (isWall(ch)) return false;
    if (ch === '-' || ch === 'G') {
      if (!isGhost) return false;
      return ch === 'G' || allowGate;
    }
    return true;
  }

  function oppositeDir(dir) {
    if (dir === DIRS.LEFT) return DIRS.RIGHT;
    if (dir === DIRS.RIGHT) return DIRS.LEFT;
    if (dir === DIRS.UP) return DIRS.DOWN;
    if (dir === DIRS.DOWN) return DIRS.UP;
    return DIRS.NONE;
  }

  function isAtCenter(val) {
    return Math.abs(val - Math.round(val)) < 1e-4;
  }

  function distToNextCenter(pos, dirCoord) {
    if (dirCoord > 0) {
      const next = Math.floor(pos + 1e-6) + 1;
      return next - pos;
    }
    if (dirCoord < 0) {
      const next = Math.ceil(pos - 1e-6) - 1;
      return pos - next;
    }
    return Infinity;
  }

  function drawMaze(ctx, state) {
    const flash =
      state.phase === 'level_clear' && Math.floor(state.animTime * 8) % 2 === 0;
    const wallStroke = flash ? '#f8fafc' : '#3b82f6';
    const wallGlow = flash ? '#ffffff' : '#1d4ed8';

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = state.grid[r][c];
        const px = c * TILE;
        const py = r * TILE;

        if (ch === '#') {
          ctx.fillStyle = '#081233';
          ctx.fillRect(px, py, TILE, TILE);

          ctx.strokeStyle = wallStroke;
          ctx.lineWidth = 2.2;
          ctx.shadowColor = wallGlow;
          ctx.shadowBlur = 6;

          const n = r > 0 ? state.grid[r - 1][c] : 'X';
          const s = r < ROWS - 1 ? state.grid[r + 1][c] : 'X';
          const w = c > 0 ? state.grid[r][c - 1] : 'X';
          const e = c < COLS - 1 ? state.grid[r][c + 1] : 'X';

          ctx.beginPath();
          if (!isWall(n)) {
            ctx.moveTo(px + 1, py + 2);
            ctx.lineTo(px + TILE - 1, py + 2);
          }
          if (!isWall(s)) {
            ctx.moveTo(px + 1, py + TILE - 2);
            ctx.lineTo(px + TILE - 1, py + TILE - 2);
          }
          if (!isWall(w)) {
            ctx.moveTo(px + 2, py + 1);
            ctx.lineTo(px + 2, py + TILE - 1);
          }
          if (!isWall(e)) {
            ctx.moveTo(px + TILE - 2, py + 1);
            ctx.lineTo(px + TILE - 2, py + TILE - 1);
          }
          ctx.stroke();
          ctx.shadowBlur = 0;
        } else if (ch === '-') {
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px, py + TILE / 2);
          ctx.lineTo(px + TILE, py + TILE / 2);
          ctx.stroke();
        } else if (ch === '.') {
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(px + TILE / 2, py + TILE / 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === 'o') {
          const pulse = 5.2 + Math.sin(state.animTime * 8) * 1.4;
          ctx.fillStyle = '#fef08a';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(px + TILE / 2, py + TILE / 2, pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
    }
  }

  function drawFruit(ctx, state) {
    if (!state.fruit) return;
    const { x, y, type } = state.fruit;
    const cx = (x + 0.5) * TILE;
    const cy = (y + 0.5) * TILE + Math.sin(state.animTime * 5) * 1.5;

    ctx.save();
    ctx.shadowColor = type.color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = type.color;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = type.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.quadraticCurveTo(cx + 4, cy - 10, cx + 6, cy - 7);
    ctx.stroke();
    ctx.restore();
  }

  PacManDuo.Labyrinthe = {
    COLS,
    ROWS,
    TILE,
    DIRS,
    DIR_LIST,
    FRUIT_TYPES,
    parseGrid,
    wrapCol,
    canEntityPass,
    oppositeDir,
    isAtCenter,
    distToNextCenter,
    drawMaze,
    drawFruit,
  };
})(window);
