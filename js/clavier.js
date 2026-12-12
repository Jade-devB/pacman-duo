(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function bindKeyboard(state, actions) {
    const { DIRS } = PacManDuo.Config;
    const { queueDirection } = PacManDuo.Joueurs;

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
        actions.toggleSound();
        return;
      }

      if (lower === 'p' || key === ' ' || key === 'Escape') {
        if (state.phase === 'playing' || state.phase === 'paused') {
          actions.togglePause();
          return;
        }
      }

      if (
        lower === 'r' &&
        (state.phase === 'playing' || state.phase === 'paused' || state.phase === 'gameover')
      ) {
        actions.startNewGame();
        return;
      }

      if (key === 'Enter' && (state.phase === 'menu' || state.phase === 'gameover')) {
        actions.startNewGame();
        return;
      }

      if (state.phase !== 'playing' && state.phase !== 'ready') return;

      // Joueur 1 : Flèches directionnelles
      if (key === 'ArrowUp') queueDirection(state, 0, DIRS.UP);
      else if (key === 'ArrowDown') queueDirection(state, 0, DIRS.DOWN);
      else if (key === 'ArrowLeft') queueDirection(state, 0, DIRS.LEFT);
      else if (key === 'ArrowRight') queueDirection(state, 0, DIRS.RIGHT);

      // Joueur 2 : ZQSD (AZERTY) ou WASD (QWERTY)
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
  }

  PacManDuo.Clavier = { bindKeyboard };
})(window);
