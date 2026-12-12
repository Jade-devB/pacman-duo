(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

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
  }

  function wrapCol(col) {
    const { COLS } = PacManDuo.Config;
    if (col < 0) return COLS - 1;
    if (col >= COLS) return 0;
    return col;
  }

  function isWall(ch) {
    return ch === '#' || ch === 'X';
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
    canEntityPass,
    oppositeDir,
    isAtCenter,
    distToNextCenter,
  };
})(window);
