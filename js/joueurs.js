(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function createPlayers(state, preserveScores = false) {
    const { DIRS } = PacManDuo.Labyrinthe;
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

      const p2 = {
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
      };
      list.push(p2);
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
    const { FRUIT_TYPES } = PacManDuo.Labyrinthe;
    const eaten = state.totalPellets - state.pelletsRemaining;
    if (
      (state.fruitSpawnedCount === 0 && eaten >= 65) ||
      (state.fruitSpawnedCount === 1 && eaten >= 165)
    ) {
      state.fruitSpawnedCount++;
      const fruitType = FRUIT_TYPES[Math.min(FRUIT_TYPES.length - 1, state.level - 1)];
      state.fruit = {
        x: 13.5,
        y: 17,
        type: fruitType,
        timer: 10.0,
      };
    }
  }

  function updatePlayer(state, p, dt, callbacks) {
    const {
      COLS,
      ROWS,
      DIRS,
      wrapCol,
      canEntityPass,
      oppositeDir,
      isAtCenter,
      distToNextCenter,
    } = PacManDuo.Labyrinthe;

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
      if (p.desiredTimer <= 0) {
        p.desiredDir = DIRS.NONE;
      }
    }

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

    if (p.dir !== DIRS.NONE) {
      p.mouthPhase += dt * 15;
    }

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

  function drawPacMan(ctx, state, p) {
    const { TILE, DIRS } = PacManDuo.Labyrinthe;
    if (!p.alive) return;
    if (p.invulnTimer > 0 && Math.floor(state.animTime * 14) % 2 === 0) return;

    const cx = (p.x + 0.5) * TILE;
    const cy = (p.y + 0.5) * TILE;
    const radius = TILE * 0.46;

    const mouthOpen =
      p.dir === DIRS.NONE ? 0.25 : 0.08 + Math.abs(Math.sin(p.mouthPhase)) * 0.34;
    const facing = p.dir === DIRS.NONE ? p.spawnDir.angle : p.dir.angle;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(facing);

    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 12;
    ctx.fillStyle = p.color;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, mouthOpen, Math.PI * 2 - mouthOpen);
    ctx.closePath();
    ctx.fill();

    // Bandeau cyan sur J2 pour le distinguer immédiatement
    if (p.id === 2) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.68, -Math.PI * 0.85, -Math.PI * 0.28);
      ctx.stroke();
    }

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(radius * 0.12, -radius * 0.48, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (state.phase === 'ready') {
      ctx.fillStyle = p.color;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, cx, cy - 13);
    }
  }

  PacManDuo.Joueurs = {
    createPlayers,
    queueDirection,
    updatePlayer,
    drawPacMan,
  };
})(window);
