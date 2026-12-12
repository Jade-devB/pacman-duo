(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function initGame() {
    const errorBanner = document.getElementById('error-banner');
    const required = [
      'Config',
      'SoundFX',
      'Labyrinthe',
      'Joueurs',
      'Fantomes',
      'Rendu',
      'Interface',
      'Clavier',
    ];
    if (required.some((mod) => !PacManDuo[mod])) {
      if (errorBanner) {
        errorBanner.textContent =
          'Erreur de chargement des modules du jeu. Vérifiez le dossier "js/".';
        errorBanner.classList.remove('hidden');
      }
      return;
    }

    const { MODE_SCHEDULE } = PacManDuo.Config;
    const { parseGrid, oppositeDir } = PacManDuo.Labyrinthe;
    const { createPlayers, updatePlayer } = PacManDuo.Joueurs;
    const { createGhosts, activateFrightenedMode, updateGhost, handleCollisions } =
      PacManDuo.Fantomes;
    const render = PacManDuo.Rendu.createRenderer(document.getElementById('game-canvas'));
    const ui = PacManDuo.Interface.createInterface();
    const sfx = new PacManDuo.SoundFX();

    const state = {
      mode: 'coop',
      p2Layout: 'zqsd',
      phase: 'menu',
      level: 1,
      highScore: PacManDuo.Interface.loadHighScore(),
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

    function addScore(player, pts, popupX, popupY) {
      player.score += pts;
      if (popupX !== undefined && popupY !== undefined) {
        state.popups.push({ x: popupX, y: popupY, text: `+${pts}`, color: player.color, life: 0.9 });
      }
      const bestNow =
        state.mode === 'coop' && state.players[1]
          ? state.players[0].score + state.players[1].score
          : Math.max(...state.players.map((p) => p.score));

      if (bestNow > state.highScore) {
        state.highScore = bestNow;
        PacManDuo.Interface.saveHighScore(state.highScore);
      }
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
      ui.hideOverlays();
      ui.updateHUD(state);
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
      ui.updateHUD(state);
      sfx.startJingle();
    }

    function triggerGameOver() {
      state.phase = 'gameover';
      const [p1, p2] = state.players;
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

      ui.updateHUD(state);
      ui.showStatus(title, msg, false, state);
    }

    const actions = {
      setMode: (mode) => {
        state.mode = mode;
      },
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
      openMenu: () => {
        state.phase = 'menu';
        ui.showMenu();
      },
      toggleSound: () => {
        sfx.muted = !sfx.muted;
        ui.updateSoundLabel(sfx.muted);
      },
      toggleLayout: () => {
        state.p2Layout = state.p2Layout === 'zqsd' ? 'wasd' : 'zqsd';
        ui.updateLayoutLabel(state.p2Layout);
      },
    };

    ui.bindButtons(actions);
    PacManDuo.Clavier.bindKeyboard(state, actions);

    const callbacks = {
      sfx,
      addScore,
      activateFrightenedMode: () => activateFrightenedMode(state),
      onGameOver: triggerGameOver,
    };

    function update(dt) {
      state.animTime += dt;

      for (let i = state.popups.length - 1; i >= 0; i--) {
        state.popups[i].y -= dt * 0.9;
        state.popups[i].life -= dt;
        if (state.popups[i].life <= 0) state.popups.splice(i, 1);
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
    createGhosts(state);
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGame);
  } else {
    initGame();
  }
})(window);
