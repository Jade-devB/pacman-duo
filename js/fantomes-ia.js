(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  function distance(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  /**
   * Répartit la pression entre J1 et J2 pour éviter que les 4 fantômes
   * ne convergent tous vers le même joueur (dogpiling).
   */
  function selectTargetPlayer(state, ghost) {
    const alive = state.players.filter((p) => p.alive);
    if (alive.length === 0) return null;
    if (alive.length === 1) {
      ghost.targetPlayerId = alive[0].id;
      return alive[0];
    }

    const p1 = alive[0];
    const p2 = alive[1];
    const d1 = distance(ghost.x, ghost.y, p1.x, p1.y);
    const d2 = distance(ghost.x, ghost.y, p2.x, p2.y);

    if (ghost.id === 'blinky') {
      if (ghost.targetPlayerId === p2.id) {
        if (d1 <= d2 + 1) ghost.targetPlayerId = p1.id;
      } else if (d2 + 5 < d1) {
        ghost.targetPlayerId = p2.id;
      } else {
        ghost.targetPlayerId = p1.id;
      }
      return ghost.targetPlayerId === p2.id ? p2 : p1;
    }

    if (ghost.id === 'pinky') {
      if (ghost.targetPlayerId === p1.id) {
        if (d2 <= d1 + 1) ghost.targetPlayerId = p2.id;
      } else if (d1 + 5 < d2) {
        ghost.targetPlayerId = p1.id;
      } else {
        ghost.targetPlayerId = p2.id;
      }
      return ghost.targetPlayerId === p1.id ? p1 : p2;
    }

    if (ghost.id === 'inky') {
      const blinky = state.ghosts[0];
      const target = blinky && blinky.targetPlayerId === p1.id ? p2 : p1;
      ghost.targetPlayerId = target.id;
      return target;
    }

    // Clyde : joueur le plus proche avec hystérésis de 2 cases
    if (ghost.targetPlayerId === p2.id) {
      if (d1 + 2 < d2) ghost.targetPlayerId = p1.id;
    } else if (d2 + 2 < d1) {
      ghost.targetPlayerId = p2.id;
    } else {
      ghost.targetPlayerId = p1.id;
    }
    return ghost.targetPlayerId === p2.id ? p2 : p1;
  }

  /**
   * Cruise Elroy : lorsque peu de gommes restent et qu'il n'est pas suspendu
   * après une perte de vie, Blinky accélère et chasse même en mode Scatter.
   */
  function isBlinkyElroy(state, ghost) {
    return (
      ghost.id === 'blinky' &&
      !state.elroySuspended &&
      state.levelSpec &&
      state.pelletsRemaining <= state.levelSpec.elroy1Dots
    );
  }

  function getChaseOrScatterTarget(state, ghost) {
    const { SCATTER_TARGETS } = PacManDuo.Config;
    const corner = SCATTER_TARGETS[ghost.id] || SCATTER_TARGETS.blinky;

    if (state.scatterMode && !isBlinkyElroy(state, ghost)) {
      return corner;
    }

    const target = selectTargetPlayer(state, ghost);
    if (!target) return corner;

    if (ghost.id === 'blinky') {
      return { x: target.x, y: target.y };
    }

    if (ghost.id === 'pinky') {
      return {
        x: target.x + target.dir.x * 4,
        y: target.y + target.dir.y * 4,
      };
    }

    if (ghost.id === 'inky') {
      const blinky = state.ghosts[0];
      const pivotX = target.x + target.dir.x * 2;
      const pivotY = target.y + target.dir.y * 2;
      return {
        x: 2 * pivotX - blinky.x,
        y: 2 * pivotY - blinky.y,
      };
    }

    // Clyde : s'enfuit vers son coin dès qu'un joueur vivant est à <= 8 cases
    const tooClose = state.players.some(
      (p) => p.alive && (p.x - ghost.x) ** 2 + (p.y - ghost.y) ** 2 <= 64
    );
    return tooClose ? corner : { x: target.x, y: target.y };
  }

  function chooseGhostDirection(state, ghost, col, row) {
    const { DIRS, DIR_LIST } = PacManDuo.Config;
    const { wrapCol, canEntityPass, oppositeDir, isNoUpTurnTile } = PacManDuo.Labyrinthe;
    const rev = oppositeDir(ghost.dir);

    let options = DIR_LIST.filter(
      (d) => d !== rev && canEntityPass(state, col + d.x, row + d.y, true, false)
    );
    if (options.length === 0) {
      options = DIR_LIST.filter((d) =>
        canEntityPass(state, col + d.x, row + d.y, true, false)
      );
    }
    if (options.length === 0) return DIRS.NONE;

    // Règle des 4 zones rouges : interdiction de tourner vers le haut
    if (ghost.mode === 'active' && isNoUpTurnTile(col, row) && options.length > 1) {
      const filtered = options.filter((d) => d !== DIRS.UP);
      if (filtered.length > 0) options = filtered;
    }

    if (ghost.mode === 'frightened') {
      return options[Math.floor(Math.random() * options.length)];
    }

    if (ghost.mode === 'eaten' && state.houseDist) {
      let bestDir = options[0];
      let bestDist = Infinity;
      for (const d of options) {
        const nc = wrapCol(col + d.x);
        const nr = row + d.y;
        const dist = state.houseDist[nr] ? state.houseDist[nr][nc] : Infinity;
        if (dist < bestDist) {
          bestDist = dist;
          bestDir = d;
        }
      }
      return bestDir;
    }

    const target = getChaseOrScatterTarget(state, ghost);
    let bestDir = options[0];
    let bestDist = Infinity;
    for (const d of options) {
      const nx = col + d.x;
      const ny = row + d.y;
      const dist = (nx - target.x) ** 2 + (ny - target.y) ** 2;
      // Inégalité stricte pour conserver l'ordre Namco UP > LEFT > DOWN > RIGHT
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }
    return bestDir;
  }

  PacManDuo.FantomesIA = {
    selectTargetPlayer,
    isBlinkyElroy,
    getChaseOrScatterTarget,
    chooseGhostDirection,
  };
})(window);
