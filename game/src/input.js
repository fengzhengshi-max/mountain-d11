// Keyboard input for When the Mountain Calls.
// One keypress is one turn: arrows, WASD and vi keys all move; bumping a
// foe attacks it; U drinks a herb; R restarts a finished run.

export const MOVE_KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  Y: [-1, -1], U: [1, -1], B: [-1, 1], N: [1, 1],
};

export function attachInput(game) {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (game.over && (key === 'r' || key === 'R' || key === 'Enter')) {
      event.preventDefault();
      game.restart();
      return;
    }
    if (game.mode === 'title') {
      event.preventDefault();
      game.start();
      return;
    }
    if (key === 'u' || key === 'U') {
      // U is both "up-right" in vi keys and "use herb": herb wins when held.
      if (game.gear.includes('herb')) {
        event.preventDefault();
        game.useHerb();
        return;
      }
    }
    const move = MOVE_KEYS[key];
    if (move) {
      event.preventDefault();
      game.playerTurn(move[0], move[1]);
    } else if (key === '.' || key === ' ') {
      event.preventDefault();
      game.waitTurn();
    }
  });
}
