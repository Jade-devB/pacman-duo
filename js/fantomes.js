(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function createGhosts(state) {
    const { DIRS } = PacManDuo.Labyrinthe;
    const speedBoost = Math.min(2.0, (state.level - 1) * 0.28);
    const baseSpeed = 6.3 + speedBoost;

    state.ghosts = [
      {
        name: 'Blinky',
        color: '#ff3b5c',
        x: 13,
        y: 11,
        dir: DIRS.LEFT,
        homeX: 25,
        homeY: 1,
        mode: 'active', // 'house' | 'exiting' | 'active' | 'frightened' | 'eaten'
        houseTimer: 0,
        speed: baseSpeed + 0.15,
      },
      {
        name: 'Pinky',
        color: '#ff77cc',
        x: 13,
        y: 14,
        dir: DIRS.UP,
        homeX: 2,
        homeY: 1,
        mode: 'house',
        houseTimer: 0.9,
        speed: baseSpeed,
      },
      {
        name: 'Inky',
        color: '#22e6ff',
        x: 12,
        y: 14,
        dir: DIRS.UP,
        homeX: 25,
        homeY: 29,
        mode: 'house',
        houseTimer: Math.max(1.2, 3.0 - (state.level - 1) * 0.3),
        speed: baseSpeed - 0.1,
      },
      {
        name: 'Clyde',
        color: '#ff9f1c',
        x: 15,
        y: 14,
        dir: DIRS.UP,
        homeX: 2,
        homeY: 29,
        mode: 'house',
        houseTimer: Math.max(2.0, 5.2 - (state.level - 1) * 0.4),
        speed: baseSpeed - 0.15,
      },
    ];

    state.frightenedTimer = 0;
    state.ghostCombo = 0;
    state.modeTimer = 0;
    state.modePhaseIndex = 0;
    state.scatterMode = true;
  }

  function activateFrightenedMode(state) {
    const { oppositeDir } = PacManDuo.Labyrinthe;
    state.frightenedTimer = state.frightenedDuration;
    state.ghostCombo = 0;
    state.ghosts.forEach((g) => {
      if (g.mode === 'active' || g.mode === 'frightened') {
        g.mode = 'frightened';
        g.dir = oppositeDir(g.dir);
      }
    });
  }

  function getNearestAlivePlayer(state, gx, gy) {
    let best = null;
    let bestDist = Infinity;
    for (const p of state.players) {
      if (!p.alive) continue;
      const d = (p.x - gx) ** 2 + (p.y - gy) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function getGhostTarget(state, g) {
    if (g.mode === 'eaten') return { x: 13, y: 14 };
    if (g.mode === 'exiting') return { x: 13, y: 11 };

    if (state.scatterMode) {
      return { x: g.homeX, y: g.homeY };
    }

    const targetPlayer = getNearestAlivePlayer(state, g.x, g.y);
    if (!targetPlayer) return { x: g.homeX, y: g.homeY };

    if (g.name === 'Blinky') {
      return { x: targetPlayer.x, y: targetPlayer.y };
    }

    if (g.name === 'Pinky') {
      return {
        x: targetPlayer.x + targetPlayer.dir.x * 4,
        y: targetPlayer.y + targetPlayer.dir.y * 4,
      };
    }

    if (g.name === 'Inky') {
      const blinky = state.ghosts[0];
      const aheadX = targetPlayer.x + targetPlayer.dir.x * 2;
      const aheadY = targetPlayer.y + targetPlayer.dir.y * 2;
      return {
        x: aheadX + (aheadX - blinky.x),
        y: aheadY + (aheadY - blinky.y),
      };
    }

    const distSq = (targetPlayer.x - g.x) ** 2 + (targetPlayer.y - g.y) ** 2;
    if (distSq > 64) {
      return { x: targetPlayer.x, y: targetPlayer.y };
    }
    return { x: g.homeX, y: g.homeY };
  }

  function chooseGhostDirection(state, g, col, row) {
    const { DIRS, DIR_LIST, canEntityPass, oppositeDir } = PacManDuo.Labyrinthe;
    const allowGate = g.mode === 'exiting' || g.mode === 'eaten';
    const rev = oppositeDir(g.dir);

    let options = DIR_LIST.filter(
      (d) => d !== rev && canEntityPass(state, col + d.x, row + d.y, true, allowGate)
    );

    if (options.length === 0) {
      options = DIR_LIST.filter((d) =>
        canEntityPass(state, col + d.x, row + d.y, true, allowGate)
      );
    }
    if (options.length === 0) return DIRS.NONE;

    if (g.mode === 'frightened') {
      return options[Math.floor(Math.random() * options.length)];
    }

    const target = getGhostTarget(state, g);
    let bestDir = options[0];
    let bestDist = Infinity;

    for (const d of options) {
      const nx = col + d.x;
      const ny = row + d.y;
      const dist = (nx - target.x) ** 2 + (ny - target.y) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }
    return bestDir;
  }

  function updateGhost(state, g, dt) {
    const {
      COLS,
      DIRS,
      wrapCol,
      isAtCenter,
      distToNextCenter,
    } = PacManDuo.Labyrinthe;

    if (g.mode === 'house') {
      g.houseTimer -= dt;
      g.y = 14 + Math.sin(state.animTime * 5 + g.x) * 0.18;
      if (g.houseTimer <= 0) {
        g.y = 14;
        g.x = Math.round(g.x);
        g.mode = 'exiting';
        g.dir = DIRS.UP;
      }
      return;
    }

    let currentSpeed = g.speed;
    if (g.mode === 'frightened') currentSpeed = g.speed * 0.62;
    else if (g.mode === 'eaten') currentSpeed = g.speed * 1.85;
    else if (Math.round(g.y) === 14 && (g.x < 5 || g.x > 22)) currentSpeed = g.speed * 0.65;

    let remaining = currentSpeed * dt;
    let guard = 0;

    while (remaining > 1e-5 && guard < 4) {
      guard++;

      if (isAtCenter(g.x) && isAtCenter(g.y)) {
        const cx = wrapCol(Math.round(g.x));
        const cy = Math.round(g.y);
        g.x = cx;
        g.y = cy;

        if (g.mode === 'exiting' && cy === 11) {
          g.mode = state.frightenedTimer > 0 ? 'frightened' : 'active';
        } else if (g.mode === 'eaten' && cy === 14 && (cx === 13 || cx === 14)) {
          g.mode = 'exiting';
          g.dir = DIRS.UP;
        }

        g.dir = chooseGhostDirection(state, g, cx, cy);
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

  function handleGhostPlayerCollisions(state, callbacks) {
    for (const p of state.players) {
      if (!p.alive) continue;

      for (const g of state.ghosts) {
        if (g.mode === 'house' || g.mode === 'eaten') continue;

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
            p.lives -= 1;
            p.alive = false;
            callbacks.sfx.death();

            if (p.lives > 0) {
              p.respawnTimer = 1.6;
              state.popups.push({
                x: p.x,
                y: p.y - 0.3,
                text: `${p.name} -1 ❤️`,
                color: '#ff3b5c',
                life: 1.3,
              });
            } else {
              state.popups.push({
                x: p.x,
                y: p.y - 0.3,
                text: `${p.name} KO!`,
                color: '#ff3b5c',
                life: 1.6,
              });
            }

            const anyAliveOrRespawning = state.players.some((pl) => pl.lives > 0);
            if (!anyAliveOrRespawning) {
              callbacks.updateHUD();
              callbacks.triggerGameOver();
              return;
            }
          }
        }
      }
    }
  }

  function drawGhost(ctx, state, g) {
    const { TILE } = PacManDuo.Labyrinthe;
    const cx = (g.x + 0.5) * TILE;
    const cy = (g.y + 0.5) * TILE;
    const r = TILE * 0.45;

    let bodyColor = g.color;
    const isFright = g.mode === 'frightened';
    const isEaten = g.mode === 'eaten';

    if (isFright) {
      const blinking = state.frightenedTimer < 2.2 && Math.floor(state.animTime * 10) % 2 === 0;
      bodyColor = blinking ? '#f8fafc' : '#2563eb';
    }

    ctx.save();
    ctx.translate(cx, cy);

    if (!isEaten) {
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 8;
      ctx.fillStyle = bodyColor;

      ctx.beginPath();
      ctx.arc(0, -1, r, Math.PI, 0, false);
      ctx.lineTo(r, r);
      const wave = Math.sin(state.animTime * 14 + g.x) * 1.4;
      ctx.lineTo(r * 0.55, r - 2.5 + wave);
      ctx.lineTo(r * 0.18, r);
      ctx.lineTo(-r * 0.18, r - 2.5 - wave);
      ctx.lineTo(-r * 0.55, r);
      ctx.lineTo(-r, r - 2 + wave);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    if (isFright) {
      const eyeColor = bodyColor === '#f8fafc' ? '#ef4444' : '#fde047';
      ctx.fillStyle = eyeColor;
      ctx.fillRect(-4, -3, 2.5, 2.5);
      ctx.fillRect(1.5, -3, 2.5, 2.5);
      ctx.strokeStyle = eyeColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, 3);
      ctx.lineTo(-2.5, 1.5);
      ctx.lineTo(0, 3);
      ctx.lineTo(2.5, 1.5);
      ctx.lineTo(5, 3);
      ctx.stroke();
    } else {
      const lx = g.dir.x * 1.8;
      const ly = g.dir.y * 1.8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-3.4, -2, 3.1, 0, Math.PI * 2);
      ctx.arc(3.4, -2, 3.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-3.4 + lx, -2 + ly, 1.6, 0, Math.PI * 2);
      ctx.arc(3.4 + lx, -2 + ly, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  PacManDuo.Fantomes = {
    createGhosts,
    activateFrightenedMode,
    updateGhost,
    handleGhostPlayerCollisions,
    drawGhost,
  };
})(window);
