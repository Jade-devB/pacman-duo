(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function createPlayers(state, preserveScores = false) {
    const { DIRS } = PacManDuo.Config;
    const prev = state.players;
    const isSolo = state.mode === 'solo';

    const p1Spawn = isSolo
      ? { x: 13, y: 23, dir: DIRS.LEFT }
      : { x: 12, y: 23, dir: DIRS.LEFT };
    const p1Lives =
      preserveScores && prev[0]
        ? state.mode === 'coop'
          ? Math.max(1, prev[0].lives)
          : prev[0].lives
        : 3;

    const p1 = {
      id: 1,
      name: 'J1',
      color: '#ffd700',
      glow: 'rgba(255, 215, 0, 0.55)',
      x: p1Spawn.x,
      y: p1Spawn.y,
      spawnX: p1Spawn.x,
      spawnY: p1Spawn.y,
      spawnDir: p1Spawn.dir,
      dir: p1Spawn.dir,
      desiredDir: DIRS.NONE,
      desiredTimer: 0,
      speed: 7.4,
      score: preserveScores && prev[0] ? prev[0].score : 0,
      lives: p1Lives,
      alive: p1Lives > 0,
      invulnTimer: 0,
      respawnTimer: 0,
      mouthPhase: 0,
    };

    const list = [p1];

    if (!isSolo) {
      const p2Lives =
        preserveScores && prev[1]
          ? state.mode === 'coop'
            ? Math.max(1, prev[1].lives)
            : prev[1].lives
          : 3;

      list.push({
        id: 2,
        name: 'J2',
        color: '#22ff88',
        glow: 'rgba(34, 255, 136, 0.55)',
        x: 15,
        y: 23,
        spawnX: 15,
        spawnY: 23,
        spawnDir: DIRS.RIGHT,
        dir: DIRS.RIGHT,
        desiredDir: DIRS.NONE,
        desiredTimer: 0,
        speed: 7.4,
        score: preserveScores && prev[1] ? prev[1].score : 0,
        lives: p2Lives,
        alive: p2Lives > 0,
        invulnTimer: 0,
        respawnTimer: 0,
        mouthPhase: Math.PI * 0.5,
      });
    }

    state.players = list;
  }

  function queueDirection(state, playerIndex, dir) {
    const p = state.players[playerIndex];
    if (!p || !p.alive) return;
    p.desiredDir = dir;
    p.desiredTimer = 0.35;
  }

  function checkFruitSpawn(state) {
    const { FRUIT_TYPES } = PacManDuo.Config;
    const eaten = state.totalPellets - state.pelletsRemaining;
    if (
      (state.fruitSpawnedCount === 0 && eaten >= 65) ||
      (state.fruitSpawnedCount === 1 && eaten >= 165)
    ) {
      state.fruitSpawnedCount++;
      const fruitType = FRUIT_TYPES[Math.min(FRUIT_TYPES.length - 1, state.level - 1)];
      state.fruit = { x: 13.5, y: 17, type: fruitType, timer: 10.0 };
    }
  }

  function updatePlayer(state, p, dt, callbacks) {
    const { COLS, ROWS, DIRS } = PacManDuo.Config;
    const { wrapCol, canEntityPass, oppositeDir, isAtCenter, distToNextCenter } =
      PacManDuo.Labyrinthe;

    if (!p.alive) {
      if (p.lives > 0 && p.respawnTimer > 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.x = p.spawnX;
          p.y = p.spawnY;
          p.dir = p.spawnDir;
          p.desiredDir = DIRS.NONE;
          p.alive = true;
          p.invulnTimer = 2.4;
        }
      }
      return;
    }

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    if (p.desiredTimer > 0) {
      p.desiredTimer -= dt;
      if (p.desiredTimer <= 0) p.desiredDir = DIRS.NONE;
    }

    // Demi-tour immédiat autorisé à tout moment
    if (p.desiredDir !== DIRS.NONE && p.desiredDir === oppositeDir(p.dir)) {
      p.dir = p.desiredDir;
      p.desiredDir = DIRS.NONE;
    }

    let remaining = p.speed * dt;
    let guard = 0;

    while (remaining > 1e-5 && guard < 4) {
      guard++;

      if (isAtCenter(p.x) && isAtCenter(p.y)) {
        const cx = wrapCol(Math.round(p.x));
        const cy = Math.round(p.y);
        p.x = cx;
        p.y = cy;

        if (
          p.desiredDir !== DIRS.NONE &&
          canEntityPass(state, cx + p.desiredDir.x, cy + p.desiredDir.y, false, false)
        ) {
          p.dir = p.desiredDir;
          p.desiredDir = DIRS.NONE;
        }

        if (p.dir !== DIRS.NONE && !canEntityPass(state, cx + p.dir.x, cy + p.dir.y, false, false)) {
          p.dir = DIRS.NONE;
          break;
        }
      }

      if (p.dir === DIRS.NONE) break;

      const stepToCenter = Math.min(
        distToNextCenter(p.x, p.dir.x),
        distToNextCenter(p.y, p.dir.y)
      );
      const move = Math.min(remaining, stepToCenter);
      p.x += p.dir.x * move;
      p.y += p.dir.y * move;

      if (p.x < -0.5) p.x += COLS;
      else if (p.x >= COLS - 0.5) p.x -= COLS;

      remaining -= move;
    }

    if (p.dir !== DIRS.NONE) p.mouthPhase += dt * 15;

    // Collecte des gommes et super-gommes
    const col = wrapCol(Math.round(p.x));
    const row = Math.round(p.y);
    if (row >= 0 && row < ROWS) {
      const cell = state.grid[row][col];
      if (cell === '.') {
        state.grid[row][col] = ' ';
        state.pelletsRemaining--;
        callbacks.addScore(p, 10);
        callbacks.sfx.chomp();
        checkFruitSpawn(state);
      } else if (cell === 'o') {
        state.grid[row][col] = ' ';
        state.pelletsRemaining--;
        callbacks.addScore(p, 50, p.x, p.y - 0.4);
        callbacks.activateFrightenedMode();
        callbacks.sfx.powerPellet();
        checkFruitSpawn(state);
      }
    }

    if (state.fruit) {
      const dx = p.x - state.fruit.x;
      const dy = p.y - state.fruit.y;
      if (dx * dx + dy * dy < 0.45) {
        callbacks.addScore(p, state.fruit.type.points, state.fruit.x, state.fruit.y - 0.5);
        callbacks.sfx.eatFruit();
        state.fruit = null;
      }
    }
  }

  PacManDuo.Joueurs = {
    createPlayers,
    queueDirection,
    updatePlayer,
  };
})(window);
