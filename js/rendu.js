(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  /**
   * Pré-rend les murs néon sur un canvas hors-écran pour éviter de recalculer
   * 868 cases avec shadowBlur à chaque image (60 FPS).
   */
  function buildWallLayer(wallStroke, wallGlow) {
    const { COLS, ROWS, TILE, RAW_MAP } = PacManDuo.Config;
    const { isWall } = PacManDuo.Labyrinthe;

    const offscreen = document.createElement('canvas');
    offscreen.width = COLS * TILE;
    offscreen.height = ROWS * TILE;
    const octx = offscreen.getContext('2d');

    octx.fillStyle = '#03040a';
    octx.fillRect(0, 0, offscreen.width, offscreen.height);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = RAW_MAP[r][c];
        const px = c * TILE;
        const py = r * TILE;

        if (ch === '#') {
          octx.fillStyle = '#081233';
          octx.fillRect(px, py, TILE, TILE);

          octx.strokeStyle = wallStroke;
          octx.lineWidth = 2.2;
          octx.shadowColor = wallGlow;
          octx.shadowBlur = 6;

          const n = r > 0 ? RAW_MAP[r - 1][c] : 'X';
          const s = r < ROWS - 1 ? RAW_MAP[r + 1][c] : 'X';
          const w = c > 0 ? RAW_MAP[r][c - 1] : 'X';
          const e = c < COLS - 1 ? RAW_MAP[r][c + 1] : 'X';

          octx.beginPath();
          if (!isWall(n)) {
            octx.moveTo(px + 1, py + 2);
            octx.lineTo(px + TILE - 1, py + 2);
          }
          if (!isWall(s)) {
            octx.moveTo(px + 1, py + TILE - 2);
            octx.lineTo(px + TILE - 1, py + TILE - 2);
          }
          if (!isWall(w)) {
            octx.moveTo(px + 2, py + 1);
            octx.lineTo(px + 2, py + TILE - 1);
          }
          if (!isWall(e)) {
            octx.moveTo(px + TILE - 2, py + 1);
            octx.lineTo(px + TILE - 2, py + TILE - 1);
          }
          octx.stroke();
          octx.shadowBlur = 0;
        } else if (ch === '-') {
          octx.strokeStyle = '#f472b6';
          octx.lineWidth = 3;
          octx.beginPath();
          octx.moveTo(px, py + TILE / 2);
          octx.lineTo(px + TILE, py + TILE / 2);
          octx.stroke();
        }
      }
    }

    return offscreen;
  }

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d');
    const wallNormal = buildWallLayer('#3b82f6', '#1d4ed8');
    const wallFlash = buildWallLayer('#f8fafc', '#ffffff');

    function drawPellets(state) {
      const { COLS, ROWS, TILE } = PacManDuo.Config;
      const pulse = 5.2 + Math.sin(state.animTime * 8) * 1.4;

      // Dessine toutes les petites gommes en un seul chemin (très rapide)
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.grid[r][c] === '.') {
            const cx = c * TILE + TILE / 2;
            const cy = r * TILE + TILE / 2;
            ctx.moveTo(cx + 2.5, cy);
            ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();

      // Super-gommes pulsantes
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 10;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.grid[r][c] === 'o') {
            ctx.beginPath();
            ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, pulse, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.shadowBlur = 0;
    }

    function drawFruit(state) {
      if (!state.fruit) return;
      const { TILE } = PacManDuo.Config;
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

    function drawPacMan(state, p) {
      const { TILE, DIRS } = PacManDuo.Config;
      if (!p.alive) return;
      if (p.invulnTimer > 0 && Math.floor(state.animTime * 14) % 2 === 0) return;

      const cx = (p.x + 0.5) * TILE;
      const cy = (p.y + 0.5) * TILE;
      const radius = TILE * 0.46;
      const mouthOpen = p.dir === DIRS.NONE ? 0.25 : 0.08 + Math.abs(Math.sin(p.mouthPhase)) * 0.34;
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

    function drawGhost(state, g) {
      const { TILE } = PacManDuo.Config;
      const cx = (g.x + 0.5) * TILE;
      const cy = (g.y + 0.5) * TILE;
      const r = TILE * 0.45;
      const isFright = g.mode === 'frightened';
      const isEaten = g.mode === 'eaten';

      let bodyColor = g.color;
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

    function drawPopupsAndBanner(state) {
      const { COLS, TILE } = PacManDuo.Config;
      for (const pop of state.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life));
        ctx.fillStyle = pop.color;
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pop.text, (pop.x + 0.5) * TILE, (pop.y + 0.5) * TILE);
        ctx.restore();
      }

      if (state.phase === 'ready' || state.phase === 'level_clear') {
        const isReady = state.phase === 'ready';
        ctx.save();
        ctx.fillStyle = 'rgba(5, 8, 20, 0.78)';
        ctx.fillRect(COLS * TILE * 0.2, 16.1 * TILE, COLS * TILE * 0.6, 2.4 * TILE);
        ctx.fillStyle = isReady ? '#ffd700' : '#22ff88';
        ctx.font = '900 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          isReady ? 'PRÊT !' : `NIVEAU ${state.level} TERMINÉ !`,
          (COLS * TILE) / 2,
          17.3 * TILE
        );
        ctx.restore();
      }
    }

    return function render(state) {
      const flash =
        state.phase === 'level_clear' && Math.floor(state.animTime * 8) % 2 === 0;
      ctx.drawImage(flash ? wallFlash : wallNormal, 0, 0);
      drawPellets(state);
      drawFruit(state);
      for (const p of state.players) drawPacMan(state, p);
      for (const g of state.ghosts) drawGhost(state, g);
      drawPopupsAndBanner(state);
    };
  }

  PacManDuo.Rendu = { createRenderer };
})(window);
