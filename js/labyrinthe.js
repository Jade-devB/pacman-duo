(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  let noUpSet = null;
  let cachedHouseDist = null;

  function getNoUpSet() {
    if (!noUpSet) {
      noUpSet = new Set(PacManDuo.Config.NO_UP_TILES);
    }
    return noUpSet;
  }

  function isWall(ch) {
    return ch === '#' || ch === 'X';
  }

  function wrapCol(col) {
    const { COLS } = PacManDuo.Config;
    if (col < 0) return COLS - 1;
    if (col >= COLS) return 0;
    return col;
  }

  function isTunnelTile(col, row) {
    return row === 14 && (col <= 5 || col >= 22);
  }

  function isNoUpTurnTile(col, row) {
    return getNoUpSet().has(`${col},${row}`);
  }

  /**
   * Précalcule par BFS la distance minimale depuis chaque couloir jusqu'à
   * l'entrée de la maison des fantômes (cases (13,11) et (14,11)).
   * Permet aux yeux des fantômes mangés de rentrer sans jamais boucler.
   */
  function buildHouseDistanceMap() {
    if (cachedHouseDist) return cachedHouseDist;

    const { COLS, ROWS, RAW_MAP, DIR_LIST } = PacManDuo.Config;
    const dist = Array.from({ length: ROWS }, () => Array(COLS).fill(Infinity));
    const queue = [
      [13, 11],
      [14, 11],
    ];
    dist[11][13] = 0;
    dist[11][14] = 0;

    let head = 0;
    while (head < queue.length) {
      const [col, row] = queue[head++];
      const nextDist = dist[row][col] + 1;

      for (const d of DIR_LIST) {
        let nc = col + d.x;
        const nr = row + d.y;
        if (nr === 14) nc = wrapCol(nc);
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;

        const ch = RAW_MAP[nr][nc];
        if (isWall(ch) || ch === '-' || ch === 'G') continue;
        if (nextDist < dist[nr][nc]) {
          dist[nr][nc] = nextDist;
          queue.push([nc, nr]);
        }
      }
    }

    cachedHouseDist = dist;
    return cachedHouseDist;
  }

  function parseGrid(state) {
    const { COLS, ROWS, RAW_MAP } = PacManDuo.Config;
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
    state.houseDist = buildHouseDistanceMap();
  }

  function canEntityPass(state, col, row, isGhost, allowGate) {
    const { COLS, ROWS } = PacManDuo.Config;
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
    const { DIRS } = PacManDuo.Config;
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

  PacManDuo.Labyrinthe = {
    parseGrid,
    wrapCol,
    isWall,
    isTunnelTile,
    isNoUpTurnTile,
    buildHouseDistanceMap,
    canEntityPass,
    oppositeDir,
    isAtCenter,
    distToNextCenter,
  };
})(window);
