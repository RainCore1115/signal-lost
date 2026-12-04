// main.js — boot and wiring only. The state lives in state.js, the pixels in render.js.
// Keys and clicks are translated into state calls here; every action ends with one render.

import { buildShot } from './shots.js';
import { render, statusText } from './render.js';
import {
  amplify,
  askHint,
  continueGame,
  createGame,
  guessLetter,
  solveWord,
  startGame,
} from './state.js';

const header = document.getElementById('header');
const main = document.getElementById('main');
const status = document.getElementById('status');

const shotName = new URLSearchParams(window.location.search).get('shot');
let game = buildShot(shotName) ?? createGame();

function paint() {
  render(game, main, header);
  status.textContent = statusText(game);
}

function start() {
  if (game.phase !== 'title') return;
  startGame(game);
  paint();
}

function restart() {
  game = createGame();
  paint();
}

function keep() {
  if (game.phase !== 'play') return false;
  return true;
}

/** One click handler for the whole panel, so rebuilt buttons need no new listeners. */
main.addEventListener('click', (event) => {
  const key = event.target.closest('[data-letter]');
  if (key && keep()) {
    guessLetter(game, key.dataset.letter);
    paint();
    return;
  }

  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;

  switch (action) {
    case 'begin':
      start();
      break;
    case 'amplify':
      if (keep()) {
        amplify(game);
        paint();
      }
      break;
    case 'ask':
      if (keep()) {
        askHint(game);
        paint();
      }
      break;
    case 'solve': {
      if (!keep()) break;
      const input = main.querySelector('.solve-input');
      solveWord(game, input?.value ?? game.draft);
      paint();
      break;
    }
    case 'continue':
      continueGame(game);
      paint();
      break;
    case 'restart':
      restart();
      break;
    default:
      break;
  }
});

/** Track the box's text across renders, and let Enter solve from inside it. */
main.addEventListener('input', (event) => {
  if (!event.target.classList.contains('solve-input')) return;
  game.draft = event.target.value;
  const solveButton = main.querySelector('[data-action="solve"]');
  if (solveButton) solveButton.disabled = game.draft.trim() === '';
});

main.addEventListener('focusin', (event) => {
  if (event.target.classList.contains('solve-input')) game.focusInput = true;
});

main.addEventListener('focusout', (event) => {
  if (event.target.classList.contains('solve-input')) game.focusInput = false;
});

main.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  if (event.target.classList.contains('solve-input')) {
    event.preventDefault();
    solveWord(game, event.target.value);
    paint();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const inBox = event.target instanceof HTMLInputElement && event.target.classList.contains('solve-input');

  if (event.key === 'Enter') {
    if (inBox) return; // the box's own handler solves

    if (game.phase === 'play') {
      // Enter on a focused action button keeps its native click; otherwise it reaches the box.
      if (event.target instanceof HTMLButtonElement && event.target.dataset.action) return;
      event.preventDefault();
      const input = main.querySelector('.solve-input');
      if (input) {
        game.focusInput = true;
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
      return;
    }

    event.preventDefault();
    if (game.phase === 'title') start();
    else if (game.phase === 'restored') {
      continueGame(game);
      paint();
    } else if (game.phase === 'final') restart();
    return;
  }

  if (game.phase !== 'play' || inBox) return;

  if (/^[a-z]$/i.test(event.key)) {
    event.preventDefault();
    guessLetter(game, event.key);
    paint();
    return;
  }

  if (event.key === 'Backspace') {
    event.preventDefault();
    const input = main.querySelector('.solve-input');
    if (input) {
      game.focusInput = true;
      input.focus();
    }
  }
});

paint();
window.scrollTo(0, 0);
