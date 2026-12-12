(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});
  const HIGHSCORE_KEY = 'pacman_duo_highscore_v1';
  const MODE_SCHEDULE = [7, 20, 7, 20, 5, 20, 5, Infinity];

  function loadHighScore() {
    try {
      return Number(global.localStorage.getItem(HIGHSCORE_KEY) || 0) || 0;
    } catch (_) {
      return 0;
    }
  }

  function saveHighScore(val) {
    try {
      global.localStorage.setItem(HIGHSCORE_KEY, String(val));
    } catch (_) {
      // Ignorer si le stockage local est bloqué (ex: file:// strict)
    }
  }

  function initGame() {
    const errorBanner = document.getElementById('error-banner');
    function showError(msg) {
      if (errorBanner) {
        errorBanner.textContent = msg;
        errorBanner.classList.remove('hidden');
      }
    }

    if (!PacManDuo.Labyrinthe || !PacManDuo.Joueurs || !PacManDuo.Fantomes || !PacManDuo.SoundFX) {
      showError(
        'Erreur de chargement des scripts du jeu. Vérifiez que le dossier "js/" est bien au même niveau que index.html.'
      );
      return;
    }

    const { COLS, TILE, DIRS, parseGrid, oppositeDir, drawMaze, drawFruit } = PacManDuo.Labyrinthe;
    const { createPlayers, queueDirection, updatePlayer, drawPacMan } = PacManDuo.Joueurs;
    const {
      createGhosts,
      activateFrightenedMode,
      updateGhost,
      handleGhostPlayerCollisions,
      drawGhost,
    } = PacManDuo.Fantomes;

    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');

    const elP1Score = document.getElementById('p1-score');
    const elP2Score = document.getElementById('p2-score');
    const elP1Lives = document.getElementById('p1-lives');
    const elP2Lives = document.getElementById('p2-lives');
    const elP2Card = document.getElementById('p2-card');
    const elP2Hint = document.getElementById('p2-controls-hint');
    const elLevel = document.getElementById('level-display');
    const elHighScore = document.getElementById('highscore-display');
    const elCoopWrap = document.getElementById('coop-total-wrap');
    const elTeamScore = document.getElementById('team-score');

    const menuOverlay = document.getElementById('menu-overlay');
    const statusOverlay = document.getElementById('status-overlay');
    const statusTitle = document.getElementById('status-title');
    const statusMessage = document.getElementById('status-message');
    const statusScores = document.getElementById('status-scores');

    const btnStart = document.getElementById('btn-start');
    const btnResume = document.getElementById('btn-resume');
    const btnRestart = document.getElementById('btn-restart');
    const btnBackMenu = document.getElementById('btn-back-menu');
    const btnPause = document.getElementById('btn-pause');
    const btnSound = document.getElementById('btn-sound');
    const btnLayout = document.getElementById('btn-layout');
    const btnMenu = document.getElementById('btn-menu');
    const menuP2Keys = document.getElementById('menu-p2-keys');
    const menuToggleKeys = document.getElementById('menu-toggle-keys');
    const modeButtons = Array.from(document.querySelectorAll('.mode-btn'));

    const sfx = new PacManDuo.SoundFX();

    const state = {
      mode: 'coop',
      p2Layout: 'zqsd',
      phase: 'menu',
      level: 1,
      highScore: loadHighScore(),
      grid: [],
      pelletsRemaining: 0,
      totalPellets: 0,
      players: [],
      ghosts: [],
      popups: [],
      fruit: null,
      fruitSpawnedCount: 0,
      frightenedTimer: 0,
      frightenedDuration: 7.5,
      ghostCombo: 0,
      modeTimer: 0,
      modePhaseIndex: 0,
      scatterMode: true,
      readyTimer: 0,
      levelClearTimer: 0,
      animTime: 0,
    };

    function renderLives(container, lives, cls) {
      if (lives <= 0) {
        container.innerHTML =
          '<span style="font-size:0.72rem;color:#ff3b5c;font-weight:700;">KO</span>';
        return;
      }
      let html = '';
      for (let i = 0; i < lives; i++) {
        html += `<span class="life-pip ${cls}"></span>`;
      }
      container.innerHTML = html;
    }

    function updateHUD() {
      const p1 = state.players[0];
      const p2 = state.players[1];

      elP1Score.textContent = p1 ? p1.score : 0;
      elLevel.textContent = state.level;
      elHighScore.textContent = state.highScore;

      renderLives(elP1Lives, p1 ? p1.lives : 0, 'p1');

      if (state.mode === 'solo' || !p2) {
        elP2Card.classList.add('inactive');
        elP2Score.textContent = '-';
        elP2Lives.innerHTML = '';
        elCoopWrap.classList.add('hidden');
      } else {
        elP2Card.classList.remove('inactive');
        elP2Score.textContent = p2.score;
        renderLives(elP2Lives, p2.lives, 'p2');
        if (state.mode === 'coop') {
          elCoopWrap.classList.remove('hidden');
          elTeamScore.textContent = (p1 ? p1.score : 0) + p2.score;
        } else {
          elCoopWrap.classList.add('hidden');
        }
      }
    }

    function addScore(player, pts, popupX, popupY) {
      player.score += pts;
      if (popupX !== undefined && popupY !== undefined) {
        state.popups.push({
          x: popupX,
          y: popupY,
          text: `+${pts}`,
          color: player.color,
          life: 0.9,
        });
      }

      const bestNow =
        state.mode === 'coop' && state.players[1]
          ? state.players[0].score + state.players[1].score
          : Math.max(...state.players.map((p) => p.score));

      if (bestNow > state.highScore) {
        state.highScore = bestNow;
        saveHighScore(state.highScore);
      }
    }

    function showStatusOverlay(title, message, canResume) {
      statusTitle.textContent = title;
      statusMessage.textContent = message;
      btnResume.style.display = canResume ? 'block' : 'none';

      if (canResume) {
        statusScores.classList.add('hidden');
      } else {
        statusScores.classList.remove('hidden');
        const p1 = state.players[0];
        const p2 = state.players[1];
        let html = `<div>🟡 Joueur 1 : <strong>${p1 ? p1.score : 0}</strong> pts</div>`;
        if (p2) {
          html += `<div>🟢 Joueur 2 : <strong>${p2.score}</strong> pts</div>`;
          if (state.mode === 'coop') {
            html += `<div>🤝 Total Équipe : <strong>${p1.score + p2.score}</strong> pts</div>`;
          }
        }
        statusScores.innerHTML = html;
      }

      statusOverlay.classList.remove('hidden');
    }

    function triggerGameOver() {
      state.phase = 'gameover';
      const p1 = state.players[0];
      const p2 = state.players[1];
      let title = 'GAME OVER';
      let msg = `Niveau atteint : ${state.level}`;

      if (state.mode === 'versus' && p1 && p2) {
        if (p1.score > p2.score) title = '🏆 JOUEUR 1 GAGNE !';
        else if (p2.score > p1.score) title = '🏆 JOUEUR 2 GAGNE !';
        else title = '🤝 ÉGALITÉ PARFAITE !';
        msg = `Duel terminé au niveau ${state.level}`;
      } else if (state.mode === 'coop' && p1 && p2) {
        msg = `Score d'équipe : ${p1.score + p2.score} pts (Niveau ${state.level})`;
      }

      showStatusOverlay(title, msg, false);
    }

    function startNewGame() {
      state.level = 1;
      state.fruit = null;
      state.fruitSpawnedCount = 0;
      state.popups = [];
      state.frightenedDuration = 7.5;
      parseGrid(state);
      createPlayers(state, false);
      createGhosts(state);
      state.phase = 'ready';
      state.readyTimer = 1.6;
      menuOverlay.classList.add('hidden');
      statusOverlay.classList.add('hidden');
      updateHUD();
      sfx.startJingle();
    }

    function startNextLevel() {
      state.level += 1;
      state.fruit = null;
      state.fruitSpawnedCount = 0;
      state.popups = [];
      state.frightenedDuration = Math.max(2.8, 7.5 - (state.level - 1) * 0.7);
      parseGrid(state);
      createPlayers(state, true);
      createGhosts(state);
      state.phase = 'ready';
      state.readyTimer = 1.5;
      updateHUD();
      sfx.startJingle();
    }

    function togglePause() {
      if (state.phase === 'playing') {
        state.phase = 'paused';
        showStatusOverlay('PAUSE', 'Appuyez sur Espace ou P pour reprendre.', true);
      } else if (state.phase === 'paused') {
        state.phase = 'playing';
        statusOverlay.classList.add('hidden');
      }
    }

    function showMenu() {
      state.phase = 'menu';
      statusOverlay.classList.add('hidden');
      menuOverlay.classList.remove('hidden');
    }

    function toggleSound() {
      sfx.muted = !sfx.muted;
      btnSound.textContent = sfx.muted ? '🔇 Muet' : '🔊 Son';
    }

    function toggleP2Layout() {
      state.p2Layout = state.p2Layout === 'zqsd' ? 'wasd' : 'zqsd';
      const label = state.p2Layout.toUpperCase();
      btnLayout.textContent = `⌨️ J2: ${label}`;
      elP2Hint.textContent = `Touches ${label.split('').join(' ')}`;
      menuP2Keys.textContent = label.split('').join(' ');
      menuToggleKeys.textContent =
        state.p2Layout === 'zqsd' ? 'Passer en WASD' : 'Passer en ZQSD';
    }

    // Liaison des boutons de l'interface
    modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        modeButtons.forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.mode = btn.dataset.mode;
      });
    });

    btnStart.addEventListener('click', startNewGame);
    btnRestart.addEventListener('click', startNewGame);
    btnResume.addEventListener('click', togglePause);
    btnBackMenu.addEventListener('click', showMenu);
    btnMenu.addEventListener('click', showMenu);
    btnPause.addEventListener('click', togglePause);
    btnSound.addEventListener('click', toggleSound);
    btnLayout.addEventListener('click', toggleP2Layout);
    menuToggleKeys.addEventListener('click', toggleP2Layout);

    // Contrôles clavier J1 (Flèches) et J2 (ZQSD ou WASD)
    global.addEventListener('keydown', (e) => {
      const key = e.key;
      const lower = key.toLowerCase();

      if (
        key === 'ArrowUp' ||
        key === 'ArrowDown' ||
        key === 'ArrowLeft' ||
        key === 'ArrowRight' ||
        key === ' '
      ) {
        e.preventDefault();
      }

      if (lower === 'm') {
        toggleSound();
        return;
      }

      if (lower === 'p' || key === ' ' || key === 'Escape') {
        if (state.phase === 'playing' || state.phase === 'paused') {
          togglePause();
          return;
        }
      }

      if (
        lower === 'r' &&
        (state.phase === 'playing' || state.phase === 'paused' || state.phase === 'gameover')
      ) {
        startNewGame();
        return;
      }

      if (key === 'Enter' && (state.phase === 'menu' || state.phase === 'gameover')) {
        startNewGame();
        return;
      }

      if (state.phase !== 'playing' && state.phase !== 'ready') return;

      if (key === 'ArrowUp') queueDirection(state, 0, DIRS.UP);
      else if (key === 'ArrowDown') queueDirection(state, 0, DIRS.DOWN);
      else if (key === 'ArrowLeft') queueDirection(state, 0, DIRS.LEFT);
      else if (key === 'ArrowRight') queueDirection(state, 0, DIRS.RIGHT);

      if (state.players.length > 1) {
        if (state.p2Layout === 'zqsd') {
          if (lower === 'z') queueDirection(state, 1, DIRS.UP);
          else if (lower === 's') queueDirection(state, 1, DIRS.DOWN);
          else if (lower === 'q') queueDirection(state, 1, DIRS.LEFT);
          else if (lower === 'd') queueDirection(state, 1, DIRS.RIGHT);
        } else {
          if (lower === 'w') queueDirection(state, 1, DIRS.UP);
          else if (lower === 's') queueDirection(state, 1, DIRS.DOWN);
          else if (lower === 'a') queueDirection(state, 1, DIRS.LEFT);
          else if (lower === 'd') queueDirection(state, 1, DIRS.RIGHT);
        }
      }
    });

    const callbacks = {
      sfx,
      addScore,
      activateFrightenedMode: () => activateFrightenedMode(state),
      updateHUD,
      triggerGameOver,
    };

    function update(dt) {
      state.animTime += dt;

      for (let i = state.popups.length - 1; i >= 0; i--) {
        state.popups[i].y -= dt * 0.9;
        state.popups[i].life -= dt;
        if (state.popups[i].life <= 0) {
          state.popups.splice(i, 1);
        }
      }

      if (state.phase === 'ready') {
        state.readyTimer -= dt;
        if (state.readyTimer <= 0) state.phase = 'playing';
        return;
      }

      if (state.phase === 'level_clear') {
        state.levelClearTimer -= dt;
        if (state.levelClearTimer <= 0) startNextLevel();
        return;
      }

      if (state.phase !== 'playing') return;

      if (state.frightenedTimer > 0) {
        state.frightenedTimer -= dt;
        if (state.frightenedTimer <= 0) {
          state.frightenedTimer = 0;
          state.ghosts.forEach((g) => {
            if (g.mode === 'frightened') g.mode = 'active';
          });
        }
      } else {
        state.modeTimer += dt;
        const limit = MODE_SCHEDULE[state.modePhaseIndex] ?? Infinity;
        if (state.modeTimer >= limit) {
          state.modeTimer = 0;
          state.modePhaseIndex++;
          state.scatterMode = !state.scatterMode;
          state.ghosts.forEach((g) => {
            if (g.mode === 'active') g.dir = oppositeDir(g.dir);
          });
        }
      }

      if (state.fruit) {
        state.fruit.timer -= dt;
        if (state.fruit.timer <= 0) state.fruit = null;
      }

      for (const p of state.players) {
        updatePlayer(state, p, dt, callbacks);
      }

      if (state.pelletsRemaining <= 0) {
        state.phase = 'level_clear';
        state.levelClearTimer = 2.0;
        sfx.levelClear();
        updateHUD();
        return;
      }

      for (const g of state.ghosts) {
        updateGhost(state, g, dt);
      }

      handleGhostPlayerCollisions(state, callbacks);
      updateHUD();
    }

    function drawPopups() {
      for (const pop of state.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life));
        ctx.fillStyle = pop.color;
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pop.text, (pop.x + 0.5) * TILE, (pop.y + 0.5) * TILE);
        ctx.restore();
      }
    }

    function drawBanner() {
      if (state.phase === 'ready') {
        ctx.save();
        ctx.fillStyle = 'rgba(5, 8, 20, 0.75)';
        ctx.fillRect(COLS * TILE * 0.25, 16.2 * TILE, COLS * TILE * 0.5, 2.2 * TILE);
        ctx.fillStyle = '#ffd700';
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PRÊT !', (COLS * TILE) / 2, 17.3 * TILE);
        ctx.restore();
      } else if (state.phase === 'level_clear') {
        ctx.save();
        ctx.fillStyle = 'rgba(5, 8, 20, 0.78)';
        ctx.fillRect(COLS * TILE * 0.2, 16.1 * TILE, COLS * TILE * 0.6, 2.4 * TILE);
        ctx.fillStyle = '#22ff88';
        ctx.font = '900 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`NIVEAU ${state.level} TERMINÉ !`, (COLS * TILE) / 2, 17.3 * TILE);
        ctx.restore();
      }
    }

    function render() {
      ctx.fillStyle = '#03040a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      drawMaze(ctx, state);
      drawFruit(ctx, state);
      for (const p of state.players) drawPacMan(ctx, state, p);
      for (const g of state.ghosts) drawGhost(ctx, state, g);
      drawPopups();
      drawBanner();
    }

    parseGrid(state);
    createPlayers(state, false);
    createGhosts(state);
    updateHUD();

    let lastTime = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      update(dt);
      render();
      global.requestAnimationFrame(frame);
    }
    global.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGame);
  } else {
    initGame();
  }
})(window);
