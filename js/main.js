(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function initGame() {
    const errorBanner = document.getElementById('error-banner');
    const required = ['Config', 'SoundFX', 'Labyrinthe', 'Joueurs', 'FantomesIA', 'Fantomes', 'Rendu', 'Interface', 'Clavier'];
    if (required.some((mod) => !PacManDuo[mod])) {
      if (errorBanner) {
        errorBanner.textContent = 'Erreur de chargement des modules du jeu. Vérifiez le dossier "js/".';
        errorBanner.classList.remove('hidden');
      }
      return;
    }

    const { EXTRA_LIFE_SCORE, getLevelSpec } = PacManDuo.Config;
    const { parseGrid } = PacManDuo.Labyrinthe;
    const { createPlayers, resetPlayersPositions, updatePlayer } = PacManDuo.Joueurs;
    const { setupGhosts, onDotEatenForHouse, updateHouseRelease, activateFrightenedMode, requestModeReversal, updateGhost, handleCollisions } =
      PacManDuo.Fantomes;
    const render = PacManDuo.Rendu.createRenderer(document.getElementById('game-canvas'));
    const ui = PacManDuo.Interface.createInterface();
    const sfx = new PacManDuo.SoundFX();

    const state = {
      mode: 'coop', p2Layout: 'zqsd', phase: 'menu', level: 1,
      levelSpec: getLevelSpec(1, true),
      highScore: PacManDuo.Interface.loadHighScore(),
      grid: [], houseDist: null, pelletsRemaining: 0, totalPellets: 0,
      players: [], ghosts: [], popups: [], fruit: null, fruitSpawnedCount: 0,
      frightenedTimer: 0, frightenedDuration: 6.0, ghostCombo: 0,
      elroySuspended: false, houseDotsCounter: 0, dotInactivityTimer: 0, houseExitCooldown: 0.5,
      modeTimer: 0, modePhaseIndex: 0, scatterMode: true,
      readyTimer: 0, levelClearTimer: 0,
      dyingTimer: 0, dyingDuration: 1.15, dyingPlayerId: null, dyingProgress: 0,
      animTime: 0,
    };

    function addScore(player, pts, popupX, popupY) {
      player.score += pts;
      if (!player.extraLifeAwarded && player.score >= EXTRA_LIFE_SCORE) {
        player.extraLifeAwarded = true;
        player.lives += 1;
        state.popups.push({ x: player.x, y: player.y - 0.6, text: '1UP!', color: '#22ff88', life: 1.4 });
        sfx.extraLife();
      }
      if (popupX !== undefined && popupY !== undefined) {
        state.popups.push({ x: popupX, y: popupY, text: `+${pts}`, color: player.color, life: 0.9 });
      }
      const bestNow = state.mode === 'coop' && state.players[1]
        ? state.players[0].score + state.players[1].score
        : Math.max(...state.players.map((p) => p.score));
      if (bestNow > state.highScore) {
        state.highScore = bestNow;
        PacManDuo.Interface.saveHighScore(state.highScore);
      }
    }

    function initLevel(preserveScores) {
      state.levelSpec = getLevelSpec(state.level, state.mode !== 'solo');
      state.frightenedDuration = state.levelSpec.frightDuration;
      state.fruit = null;
      state.fruitSpawnedCount = 0;
      state.popups = [];
      state.dyingTimer = 0;
      state.dyingPlayerId = null;
      state.dyingProgress = 0;
      parseGrid(state);
      createPlayers(state, preserveScores);
      setupGhosts(state, false);
      state.phase = 'ready';
      state.readyTimer = preserveScores ? 1.5 : 1.6;
      ui.updateHUD(state);
      sfx.startJingle();
    }

    function startNewGame() {
      state.level = 1;
      ui.hideOverlays();
      initLevel(false);
    }

    function triggerGameOver() {
      state.phase = 'gameover';
      const [p1, p2] = state.players;
      let title = 'GAME OVER';
      let msg = `Niveau atteint : ${state.level}`;
      if (state.mode === 'versus' && p1 && p2) {
        title = p1.score > p2.score ? '🏆 JOUEUR 1 GAGNE !' : p2.score > p1.score ? '🏆 JOUEUR 2 GAGNE !' : '🤝 ÉGALITÉ PARFAITE !';
        msg = `Duel terminé au niveau ${state.level}`;
      } else if (state.mode === 'coop' && p1 && p2) {
        msg = `Score d'équipe : ${p1.score + p2.score} pts (Niveau ${state.level})`;
      }
      ui.updateHUD(state);
      ui.showStatus(title, msg, false, state);
    }

    function onPlayerHit(p) {
      p.lives -= 1;
      sfx.death();

      if (state.players.some((pl) => pl.id !== p.id && pl.alive)) {
        p.alive = false;
        if (p.lives > 0) {
          p.respawnTimer = 2.0;
          state.popups.push({ x: p.x, y: p.y - 0.3, text: `${p.name} -1 ❤️`, color: '#ff3b5c', life: 1.3 });
        } else {
          state.popups.push({ x: p.x, y: p.y - 0.3, text: `${p.name} KO!`, color: '#ff3b5c', life: 1.6 });
        }
        ui.updateHUD(state);
        return;
      }

      // Dernier joueur debout : animation de défaite + reset plateau
      state.players.forEach((pl) => { if (pl.id !== p.id) pl.alive = false; });
      p.alive = true;
      state.phase = 'dying';
      state.dyingTimer = state.dyingDuration;
      state.dyingPlayerId = p.id;
      state.dyingProgress = 0;
      ui.updateHUD(state);
    }

    const actions = {
      setMode: (mode) => { state.mode = mode; },
      startNewGame,
      togglePause: () => {
        if (state.phase === 'playing') {
          state.phase = 'paused';
          ui.showStatus('PAUSE', 'Appuyez sur Espace ou P pour reprendre.', true, state);
        } else if (state.phase === 'paused') {
          state.phase = 'playing';
          ui.hideOverlays();
        }
      },
      openMenu: () => { state.phase = 'menu'; ui.showMenu(); },
      toggleSound: () => { sfx.muted = !sfx.muted; ui.updateSoundLabel(sfx.muted); },
      toggleLayout: () => { state.p2Layout = state.p2Layout === 'zqsd' ? 'wasd' : 'zqsd'; ui.updateLayoutLabel(state.p2Layout); },
    };

    ui.bindButtons(actions);
    PacManDuo.Clavier.bindKeyboard(state, actions);

    const callbacks = {
      sfx,
      addScore,
      onDotEaten: () => onDotEatenForHouse(state),
      activateFrightenedMode: () => activateFrightenedMode(state),
      onPlayerHit,
    };

    function update(dt) {
      state.animTime += dt;
      for (let i = state.popups.length - 1; i >= 0; i--) {
        state.popups[i].y -= dt * 0.9;
        if ((state.popups[i].life -= dt) <= 0) state.popups.splice(i, 1);
      }

      if (state.phase === 'ready') {
        if ((state.readyTimer -= dt) <= 0) state.phase = 'playing';
        return;
      }

      if (state.phase === 'dying') {
        state.dyingTimer -= dt;
        state.dyingProgress = Math.min(1, 1 - state.dyingTimer / state.dyingDuration);
        if (state.dyingTimer <= 0) {
          const dying = state.players.find((pl) => pl.id === state.dyingPlayerId);
          if (dying) dying.alive = false;
          state.dyingPlayerId = null;
          if (!state.players.some((pl) => pl.lives > 0)) {
            triggerGameOver();
          } else {
            resetPlayersPositions(state);
            setupGhosts(state, true);
            state.phase = 'ready';
            state.readyTimer = 1.3;
            ui.updateHUD(state);
          }
        }
        return;
      }

      if (state.phase === 'level_clear') {
        if ((state.levelClearTimer -= dt) <= 0) { state.level += 1; initLevel(true); }
        return;
      }
      if (state.phase !== 'playing') return;

      if (state.frightenedTimer > 0) {
        if ((state.frightenedTimer -= dt) <= 0) {
          state.frightenedTimer = 0;
          state.ghosts.forEach((g) => {
            g.frightenedQueued = false;
            if (g.mode === 'frightened') g.mode = 'active';
          });
        }
      } else {
        state.modeTimer += dt;
        const limit = state.levelSpec.modeSchedule[state.modePhaseIndex] ?? Infinity;
        if (state.modeTimer >= limit) {
          state.modeTimer = 0;
          state.modePhaseIndex++;
          state.scatterMode = !state.scatterMode;
          requestModeReversal(state);
        }
      }

      updateHouseRelease(state, dt);
      if (state.fruit && (state.fruit.timer -= dt) <= 0) state.fruit = null;
      for (const p of state.players) updatePlayer(state, p, dt, callbacks);

      if (state.pelletsRemaining <= 0) {
        state.phase = 'level_clear';
        state.levelClearTimer = 2.0;
        sfx.levelClear();
        ui.updateHUD(state);
        return;
      }

      for (const g of state.ghosts) updateGhost(state, g, dt);
      handleCollisions(state, callbacks);
      ui.updateHUD(state);
    }

    parseGrid(state);
    createPlayers(state, false);
    setupGhosts(state, false);
    ui.updateHUD(state);

    let lastTime = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      update(dt);
      render(state);
      global.requestAnimationFrame(frame);
    }
    global.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGame);
  else initGame();
})(window);
