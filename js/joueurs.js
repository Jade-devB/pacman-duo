(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});
  const CORNER_WINDOW = 0.16;

  function makePlayer(id, name, color, glow, spawn, lives, score, extraLifeAwarded, mouthPhase) {
    const { DIRS, BASE_SPEED } = PacManDuo.Config;
    return {
      id, name, color, glow,
      x: spawn.x, y: spawn.y,
      spawnX: spawn.x, spawnY: spawn.y, spawnDir: spawn.dir,
      dir: spawn.dir, desiredDir: DIRS.NONE, desiredTimer: 0,
      speed: BASE_SPEED * 0.8,
      score, lives, alive: lives > 0,
      invulnTimer: 0, respawnTimer: 0, eatPauseTimer: 0,
      extraLifeAwarded, deathProgress: 0, mouthPhase,
    };
  }

  function createPlayers(state, preserveScores = false) {
    const { DIRS } = PacManDuo.Config;
    const prev = state.players;
    const isSolo = state.mode === 'solo';
    const nextLives = (p) => (preserveScores && p ? (state.mode === 'coop' ? Math.max(1, p.lives) : p.lives) : 3);
    const prevScore = (p) => (preserveScores && p ? p.score : 0);
    const prevExtra = (p) => Boolean(preserveScores && p && p.extraLifeAwarded);

    const p1Spawn = isSolo ? { x: 13.5, y: 23, dir: DIRS.LEFT } : { x: 12, y: 23, dir: DIRS.LEFT };
    const list = [
      makePlayer(1, 'J1', '#ffd700', 'rgba(255, 215, 0, 0.55)', p1Spawn, nextLives(prev[0]), prevScore(prev[0]), prevExtra(prev[0]), 0),
    ];

    if (!isSolo) {
      list.push(
        makePlayer(2, 'J2', '#22ff88', 'rgba(34, 255, 136, 0.55)', { x: 15, y: 23, dir: DIRS.RIGHT }, nextLives(prev[1]), prevScore(prev[1]), prevExtra(prev[1]), Math.PI * 0.5)
      );
    }
    state.players = list;
  }

  function resetPlayersPositions(state) {
    const { DIRS } = PacManDuo.Config;
    state.players.forEach((p) => {
      if (p.lives <= 0) {
        p.alive = false;
        return;
      }
      p.x = p.spawnX;
      p.y = p.spawnY;
      p.dir = p.spawnDir;
      p.desiredDir = DIRS.NONE;
      p.desiredTimer = 0;
      p.alive = true;
      p.invulnTimer = 0;
      p.respawnTimer = 0;
      p.eatPauseTimer = 0;
      p.deathProgress = 0;
    });
  }

  function pickSafestDuoSpawn(state) {
    const { DIRS } = PacManDuo.Config;
    const candidates = [
      { x: 12, y: 23, dir: DIRS.LEFT },
      { x: 15, y: 23, dir: DIRS.RIGHT },
    ];
    const threats = state.ghosts.filter((g) => g.mode === 'active');
    if (threats.length === 0) return candidates[0];

    let best = candidates[0];
    let bestMinDist = -1;
    for (const c of candidates) {
      const minDist = Math.min(...threats.map((g) => (g.x - c.x) ** 2 + (g.y - c.y) ** 2));
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        best = c;
      }
    }
    return best;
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
    if ((state.fruitSpawnedCount === 0 && eaten >= 65) || (state.fruitSpawnedCount === 1 && eaten >= 165)) {
      state.fruitSpawnedCount++;
      const fruitType = FRUIT_TYPES[Math.min(FRUIT_TYPES.length - 1, state.level - 1)];
      state.fruit = { x: 13.5, y: 17, type: fruitType, timer: 10.0 };
    }
  }

  function updatePlayer(state, p, dt, callbacks) {
    const { COLS, ROWS, DIRS } = PacManDuo.Config;
    const { wrapCol, canEntityPass, oppositeDir, isAtCenter, distToNextCenter } = PacManDuo.Labyrinthe;

    if (!p.alive) {
      if (p.lives > 0 && p.respawnTimer > 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          const spawn = state.mode === 'solo' ? { x: p.spawnX, y: p.spawnY, dir: p.spawnDir } : pickSafestDuoSpawn(state);
          p.x = spawn.x;
          p.y = spawn.y;
          p.dir = spawn.dir;
          p.desiredDir = DIRS.NONE;
          p.eatPauseTimer = 0;
          p.alive = true;
          p.invulnTimer = 3.0;
        }
      }
      return;
    }

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.eatPauseTimer > 0) {
      if (dt <= p.eatPauseTimer) {
        p.eatPauseTimer -= dt;
        return;
      }
      dt -= p.eatPauseTimer;
      p.eatPauseTimer = 0;
    }

    if (p.desiredTimer > 0 && (p.desiredTimer -= dt) <= 0) p.desiredDir = DIRS.NONE;

    // Demi-tour immédiat autorisé à tout moment
    if (p.desiredDir !== DIRS.NONE && p.desiredDir === oppositeDir(p.dir)) {
      p.dir = p.desiredDir;
      p.desiredDir = DIRS.NONE;
    }

    // Cornering tolérant : autorise les virages légèrement anticipés/tardifs
    if (p.desiredDir !== DIRS.NONE && (!isAtCenter(p.x) || !isAtCenter(p.y))) {
      const isPerp = p.desiredDir.x !== 0 ? p.dir.y !== 0 : p.dir.x !== 0;
      const rx = wrapCol(Math.round(p.x));
      const ry = Math.round(p.y);
      if (
        isPerp &&
        Math.abs(p.x - Math.round(p.x)) <= CORNER_WINDOW &&
        Math.abs(p.y - Math.round(p.y)) <= CORNER_WINDOW &&
        canEntityPass(state, rx + p.desiredDir.x, ry + p.desiredDir.y, false, false)
      ) {
        p.x = rx;
        p.y = ry;
        p.dir = p.desiredDir;
        p.desiredDir = DIRS.NONE;
      }
    }

    const spec = state.levelSpec;
    p.speed = state.frightenedTimer > 0 ? spec.pacFrightSpeed : spec.pacNormalSpeed;

    let remaining = p.speed * dt;
    let guard = 0;
    while (remaining > 1e-5 && guard < 4) {
      guard++;
      if (isAtCenter(p.x) && isAtCenter(p.y)) {
        const cx = wrapCol(Math.round(p.x));
        const cy = Math.round(p.y);
        p.x = cx;
        p.y = cy;

        if (p.desiredDir !== DIRS.NONE && canEntityPass(state, cx + p.desiredDir.x, cy + p.desiredDir.y, false, false)) {
          p.dir = p.desiredDir;
          p.desiredDir = DIRS.NONE;
        }
        if (p.dir !== DIRS.NONE && !canEntityPass(state, cx + p.dir.x, cy + p.dir.y, false, false)) {
          p.dir = DIRS.NONE;
          break;
        }
      }
      if (p.dir === DIRS.NONE) break;

      const stepToCenter = Math.min(distToNextCenter(p.x, p.dir.x), distToNextCenter(p.y, p.dir.y));
      const move = Math.min(remaining, stepToCenter);
      p.x += p.dir.x * move;
      p.y += p.dir.y * move;
      if (p.x < -0.5) p.x += COLS;
      else if (p.x >= COLS - 0.5) p.x -= COLS;
      remaining -= move;
    }

    if (p.dir !== DIRS.NONE) p.mouthPhase += dt * 15;

    const col = wrapCol(Math.round(p.x));
    const row = Math.round(p.y);
    if (row >= 0 && row < ROWS) {
      const cell = state.grid[row][col];
      if (cell === '.' || cell === 'o') {
        state.grid[row][col] = ' ';
        state.pelletsRemaining--;
        p.eatPauseTimer = cell === 'o' ? 0.042 : 0.014;
        callbacks.onDotEaten();
        if (cell === 'o') {
          callbacks.addScore(p, 50, p.x, p.y - 0.4);
          callbacks.activateFrightenedMode();
          callbacks.sfx.powerPellet();
        } else {
          callbacks.addScore(p, 10);
          callbacks.sfx.chomp();
        }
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
    resetPlayersPositions,
    pickSafestDuoSpawn,
    queueDirection,
    updatePlayer,
  };
})(window);
