(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function loadHighScore() {
    try {
      return Number(global.localStorage.getItem(PacManDuo.Config.HIGHSCORE_KEY) || 0) || 0;
    } catch (_) {
      return 0;
    }
  }

  function saveHighScore(val) {
    try {
      global.localStorage.setItem(PacManDuo.Config.HIGHSCORE_KEY, String(val));
    } catch (_) {
      // Ignorer si le stockage local est restreint
    }
  }

  function createInterface() {
    const dom = {
      errorBanner: document.getElementById('error-banner'),
      p1Score: document.getElementById('p1-score'),
      p2Score: document.getElementById('p2-score'),
      p1Lives: document.getElementById('p1-lives'),
      p2Lives: document.getElementById('p2-lives'),
      p2Card: document.getElementById('p2-card'),
      p2Hint: document.getElementById('p2-controls-hint'),
      level: document.getElementById('level-display'),
      highScore: document.getElementById('highscore-display'),
      coopWrap: document.getElementById('coop-total-wrap'),
      teamScore: document.getElementById('team-score'),
      menuOverlay: document.getElementById('menu-overlay'),
      statusOverlay: document.getElementById('status-overlay'),
      statusTitle: document.getElementById('status-title'),
      statusMessage: document.getElementById('status-message'),
      statusScores: document.getElementById('status-scores'),
      btnStart: document.getElementById('btn-start'),
      btnResume: document.getElementById('btn-resume'),
      btnRestart: document.getElementById('btn-restart'),
      btnBackMenu: document.getElementById('btn-back-menu'),
      btnPause: document.getElementById('btn-pause'),
      btnSound: document.getElementById('btn-sound'),
      btnLayout: document.getElementById('btn-layout'),
      btnMenu: document.getElementById('btn-menu'),
      menuP2Keys: document.getElementById('menu-p2-keys'),
      menuToggleKeys: document.getElementById('menu-toggle-keys'),
      modeButtons: Array.from(document.querySelectorAll('.mode-btn')),
    };

    // Cache pour éviter de modifier le DOM à chaque frame si rien n'a changé
    const last = {};

    function renderLives(container, lives, cls) {
      if (lives <= 0) {
        container.innerHTML = '<span class="ko-label">KO</span>';
        return;
      }
      let html = '';
      for (let i = 0; i < lives; i++) {
        html += `<span class="life-pip ${cls}"></span>`;
      }
      container.innerHTML = html;
    }

    function updateHUD(state) {
      const p1 = state.players[0];
      const p2 = state.players[1];
      const p1Score = p1 ? p1.score : 0;
      const p1Lives = p1 ? p1.lives : 0;
      const p2Score = p2 ? p2.score : -1;
      const p2Lives = p2 ? p2.lives : -1;

      if (last.p1Score !== p1Score) {
        dom.p1Score.textContent = p1Score;
        last.p1Score = p1Score;
      }
      if (last.level !== state.level) {
        dom.level.textContent = state.level;
        last.level = state.level;
      }
      if (last.highScore !== state.highScore) {
        dom.highScore.textContent = state.highScore;
        last.highScore = state.highScore;
      }
      if (last.p1Lives !== p1Lives) {
        renderLives(dom.p1Lives, p1Lives, 'p1');
        last.p1Lives = p1Lives;
      }

      const isSolo = state.mode === 'solo' || !p2;
      if (last.isSolo !== isSolo || last.mode !== state.mode) {
        dom.p2Card.classList.toggle('inactive', isSolo);
        dom.coopWrap.classList.toggle('hidden', isSolo || state.mode !== 'coop');
        if (isSolo) {
          dom.p2Score.textContent = '-';
          dom.p2Lives.innerHTML = '';
        }
        last.isSolo = isSolo;
        last.mode = state.mode;
      }

      if (!isSolo) {
        if (last.p2Score !== p2Score) {
          dom.p2Score.textContent = p2Score;
          last.p2Score = p2Score;
        }
        if (last.p2Lives !== p2Lives) {
          renderLives(dom.p2Lives, p2Lives, 'p2');
          last.p2Lives = p2Lives;
        }
        if (state.mode === 'coop') {
          const team = p1Score + p2Score;
          if (last.team !== team) {
            dom.teamScore.textContent = team;
            last.team = team;
          }
        }
      }
    }

    function showMenu() {
      dom.statusOverlay.classList.add('hidden');
      dom.menuOverlay.classList.remove('hidden');
    }

    function hideOverlays() {
      dom.menuOverlay.classList.add('hidden');
      dom.statusOverlay.classList.add('hidden');
    }

    function showStatus(title, message, canResume, state) {
      dom.statusTitle.textContent = title;
      dom.statusMessage.textContent = message;
      dom.btnResume.style.display = canResume ? 'block' : 'none';

      if (canResume) {
        dom.statusScores.classList.add('hidden');
      } else {
        dom.statusScores.classList.remove('hidden');
        const p1 = state.players[0];
        const p2 = state.players[1];
        let html = `<div>🟡 Joueur 1 : <strong>${p1 ? p1.score : 0}</strong> pts</div>`;
        if (p2) {
          html += `<div>🟢 Joueur 2 : <strong>${p2.score}</strong> pts</div>`;
          if (state.mode === 'coop') {
            html += `<div>🤝 Total Équipe : <strong>${p1.score + p2.score}</strong> pts</div>`;
          }
        }
        dom.statusScores.innerHTML = html;
      }
      dom.statusOverlay.classList.remove('hidden');
    }

    function updateSoundLabel(muted) {
      dom.btnSound.textContent = muted ? '🔇 Muet' : '🔊 Son';
    }

    function updateLayoutLabel(layout) {
      const label = layout.toUpperCase();
      dom.btnLayout.textContent = `⌨️ J2: ${label}`;
      dom.p2Hint.textContent = `Touches ${label.split('').join(' ')}`;
      dom.menuP2Keys.textContent = label.split('').join(' ');
      dom.menuToggleKeys.textContent = layout === 'zqsd' ? 'Passer en WASD' : 'Passer en ZQSD';
    }

    function bindButtons(actions) {
      dom.modeButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          dom.modeButtons.forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
          actions.setMode(btn.dataset.mode);
        });
      });

      dom.btnStart.addEventListener('click', actions.startNewGame);
      dom.btnRestart.addEventListener('click', actions.startNewGame);
      dom.btnResume.addEventListener('click', actions.togglePause);
      dom.btnBackMenu.addEventListener('click', actions.openMenu);
      dom.btnMenu.addEventListener('click', actions.openMenu);
      dom.btnPause.addEventListener('click', actions.togglePause);
      dom.btnSound.addEventListener('click', actions.toggleSound);
      dom.btnLayout.addEventListener('click', actions.toggleLayout);
      dom.menuToggleKeys.addEventListener('click', actions.toggleLayout);
    }

    return {
      updateHUD,
      showMenu,
      hideOverlays,
      showStatus,
      updateSoundLabel,
      updateLayoutLabel,
      bindButtons,
    };
  }

  PacManDuo.Interface = {
    loadHighScore,
    saveHighScore,
    createInterface,
  };
})(window);
