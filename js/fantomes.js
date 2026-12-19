(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function setupGhosts(state, afterDeath = false) {
    const { DIRS, POST_DEATH_RELEASE_DOTS } = PacManDuo.Config;
    const spec = state.levelSpec;
    const thresholds = afterDeath ? POST_DEATH_RELEASE_DOTS : spec.releaseDots;

    if (afterDeath) {
      state.elroySuspended = true;
    } else {
      state.elroySuspended = false;
    }

    state.houseDotsCounter = 0;
    state.dotInactivityTimer = 0;
    state.houseExitCooldown = 0.5;

    state.ghosts = [
      {
        id: 'blinky',
        name: 'Blinky',
        color: '#ff3b5c',
        x: 13.5,
        y: 11,
        dir: DIRS.LEFT,
        mode: 'active',
        releaseDots: 0,
        targetPlayerId: 1,
        reversePending: false,
        frightenedQueued: false,
      },
      {
        id: 'pinky',
        name: 'Pinky',
        color: '#ff77cc',
        x: 13.5,
        y: 14,
        dir: DIRS.DOWN,
        mode: 'house',
        releaseDots: thresholds.pinky,
        targetPlayerId: 2,
        reversePending: false,
        frightenedQueued: false,
      },
      {
        id: 'inky',
        name: 'Inky',
        color: '#22e6ff',
        x: 11.8,
        y: 14,
        dir: DIRS.UP,
        mode: 'house',
        releaseDots: thresholds.inky,
        targetPlayerId: 2,
        reversePending: false,
        frightenedQueued: false,
      },
      {
        id: 'clyde',
        name: 'Clyde',
        color: '#ff9f1c',
        x: 15.2,
        y: 14,
        dir: DIRS.UP,
        mode: 'house',
        releaseDots: thresholds.clyde,
        targetPlayerId: 1,
        reversePending: false,
        frightenedQueued: false,
      },
    ];

    state.frightenedTimer = 0;
    state.ghostCombo = 0;
    state.modeTimer = 0;
    state.modePhaseIndex = 0;
    state.scatterMode = true;
  }

  function createGhosts(state) {
    setupGhosts(state, false);
  }

  function onDotEatenForHouse(state) {
    state.houseDotsCounter = (state.houseDotsCounter || 0) + 1;
    state.dotInactivityTimer = 0;
  }

  function updateHouseRelease(state, dt) {
    if (!state.levelSpec) return;
    state.houseExitCooldown = Math.max(0, state.houseExitCooldown - dt);
    state.dotInactivityTimer += dt;

    if (state.houseExitCooldown > 0) return;

    const order = ['pinky', 'inky', 'clyde'];
    const waiting = order
      .map((id) => state.ghosts.find((g) => g.id === id))
      .find((g) => g && g.mode === 'house');

    if (!waiting) return;

    const byDots = state.houseDotsCounter >= waiting.releaseDots;
    const byTimer = state.dotInactivityTimer >= state.levelSpec.inactivityLimit;

    if (byDots || byTimer) {
      if (byTimer) state.dotInactivityTimer = 0;
      waiting.mode = 'exiting';
      state.houseExitCooldown = 1.2;
      if (waiting.id === 'clyde') {
        state.elroySuspended = false;
      }
    }
  }

  function activateFrightenedMode(state) {
    state.frightenedTimer = state.levelSpec.frightDuration;
    state.ghostCombo = 0;
    state.ghosts.forEach((g) => {
      if (g.mode === 'active') {
        g.mode = 'frightened';
        g.reversePending = true;
      } else if (g.mode === 'frightened') {
        g.reversePending = true;
      } else if (g.mode === 'house' || g.mode === 'exiting') {
        g.frightenedQueued = true;
      }
    });
  }

  function requestModeReversal(state) {
    state.ghosts.forEach((g) => {
      if (g.mode === 'active') {
        g.reversePending = true;
      }
    });
  }

  function getGhostSpeed(state, g) {
    const { BASE_SPEED } = PacManDuo.Config;
    const { wrapCol, isTunnelTile } = PacManDuo.Labyrinthe;
    const spec = state.levelSpec;

    if (g.mode === 'eaten' || g.mode === 'entering') return BASE_SPEED * 1.85;
    if (g.mode === 'exiting') return spec.ghostTunnelSpeed;
    if (isTunnelTile(wrapCol(Math.round(g.x)), Math.round(g.y))) {
      return spec.ghostTunnelSpeed;
    }
    if (g.mode === 'frightened') return spec.ghostFrightSpeed;
    if (PacManDuo.FantomesIA.isBlinkyElroy(state, g)) {
      return state.pelletsRemaining <= spec.elroy2Dots ? spec.elroy2Speed : spec.elroy1Speed;
    }
    return spec.ghostNormalSpeed;
  }

  function moveToward(current, target, maxStep) {
    const delta = target - current;
    if (Math.abs(delta) <= maxStep) return target;
    return current + Math.sign(delta) * maxStep;
  }

  function updateGhost(state, g, dt) {
    const { COLS, DIRS } = PacManDuo.Config;
    const { wrapCol, canEntityPass, oppositeDir, isAtCenter, distToNextCenter } =
      PacManDuo.Labyrinthe;
    const { chooseGhostDirection } = PacManDuo.FantomesIA;

    if (g.mode === 'house') {
      g.y = 14 + Math.sin(state.animTime * 5 + g.x) * 0.22;
      return;
    }

    const speed = getGhostSpeed(state, g);

    if (g.mode === 'exiting') {
      const step = speed * dt;
      if (Math.abs(g.x - 13.5) > 1e-4) {
        g.dir = g.x < 13.5 ? DIRS.RIGHT : DIRS.LEFT;
        g.x = moveToward(g.x, 13.5, step);
        return;
      }
      g.x = 13.5;
      g.dir = DIRS.UP;
      g.y = moveToward(g.y, 11.0, step);
      if (g.y <= 11.0) {
        g.y = 11.0;
        g.dir = DIRS.LEFT;
        g.reversePending = false;
        g.mode = g.frightenedQueued && state.frightenedTimer > 0 ? 'frightened' : 'active';
        g.frightenedQueued = false;
      }
      return;
    }

    if (g.mode === 'entering') {
      const step = speed * dt;
      if (Math.abs(g.x - 13.5) > 1e-4) {
        g.dir = g.x < 13.5 ? DIRS.RIGHT : DIRS.LEFT;
        g.x = moveToward(g.x, 13.5, step);
        return;
      }
      g.x = 13.5;
      g.dir = DIRS.DOWN;
      g.y = moveToward(g.y, 14.0, step);
      if (g.y >= 14.0) {
        g.y = 14.0;
        g.frightenedQueued = false;
        g.mode = 'exiting';
      }
      return;
    }

    let remaining = speed * dt;
    let guard = 0;

    while (remaining > 1e-5 && guard < 4) {
      guard++;

      if (isAtCenter(g.x) && isAtCenter(g.y)) {
        const cx = wrapCol(Math.round(g.x));
        const cy = Math.round(g.y);
        g.x = cx;
        g.y = cy;

        if (g.mode === 'eaten' && cy === 11 && (cx === 13 || cx === 14)) {
          g.mode = 'entering';
          break;
        }

        if (g.reversePending) {
          g.reversePending = false;
          const rev = oppositeDir(g.dir);
          if (rev !== DIRS.NONE && canEntityPass(state, cx + rev.x, cy + rev.y, true, false)) {
            g.dir = rev;
          } else {
            g.dir = chooseGhostDirection(state, g, cx, cy);
          }
        } else {
          g.dir = chooseGhostDirection(state, g, cx, cy);
        }

        if (g.dir === DIRS.NONE) break;
      }

      const stepToCenter = Math.min(
        distToNextCenter(g.x, g.dir.x),
        distToNextCenter(g.y, g.dir.y)
      );
      const move = Math.min(remaining, stepToCenter);
      g.x += g.dir.x * move;
      g.y += g.dir.y * move;

      if (g.x < -0.5) g.x += COLS;
      else if (g.x >= COLS - 0.5) g.x -= COLS;

      remaining -= move;
    }
  }

  function handleCollisions(state, callbacks) {
    for (const p of state.players) {
      if (!p.alive) continue;

      for (const g of state.ghosts) {
        if (g.mode === 'house' || g.mode === 'exiting' || g.mode === 'entering' || g.mode === 'eaten') {
          continue;
        }

        const dx = p.x - g.x;
        const dy = p.y - g.y;
        if (dx * dx + dy * dy < 0.42) {
          if (g.mode === 'frightened') {
            g.mode = 'eaten';
            state.ghostCombo++;
            const pts = 200 * Math.pow(2, state.ghostCombo - 1);
            callbacks.addScore(p, pts, g.x, g.y - 0.4);
            callbacks.sfx.eatGhost();
          } else if (p.invulnTimer <= 0) {
            callbacks.onPlayerHit(p);
            if (state.phase !== 'playing') return;
            break;
          }
        }
      }
    }
  }

  PacManDuo.Fantomes = {
    setupGhosts,
    createGhosts,
    onDotEatenForHouse,
    updateHouseRelease,
    activateFrightenedMode,
    requestModeReversal,
    getGhostSpeed,
    updateGhost,
    handleCollisions,
  };
})(window);
