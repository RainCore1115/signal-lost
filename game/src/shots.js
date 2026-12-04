// shots.js — the three deterministic screenshot scenes behind ?shot=start|play|end.
// Each scene is driven through state.js's real functions, then only the values the brief fixes
// (signal, feedback) are set. No randomness, no timers, no Date.

import { ECHO_MESSAGE, beginTransmission, computeScore, continueGame, createGame, guessLetter, rankFor, solveWord } from './state.js';

/** Solve every word of the current fragment, in order, through the real SOLVE rule. */
function solveCurrentTransmission(game) {
  const transmission = game.transmissions[game.transmissionIndex];
  for (const word of transmission.words) solveWord(game, word.word);
}

function buildStart() {
  return createGame();
}

function buildPlay() {
  const game = createGame();
  game.phase = 'play';
  beginTransmission(game, 0);

  // Bring the log as far as fragment 4: fragments 1–3 restored, beacon restored.
  solveCurrentTransmission(game);
  continueGame(game);
  solveCurrentTransmission(game);
  continueGame(game);
  solveCurrentTransmission(game);
  continueGame(game);
  solveWord(game, 'beacon');

  // dark is the fragment's ECHO word; it is current, with D revealed free and A guessed.
  guessLetter(game, 'a');

  // The brief fixes the meter at 71 and the feedback line to the ECHO notice.
  game.signal = 71;
  game.feedback = ECHO_MESSAGE;
  game.feedbackTone = 'echo';
  return game;
}

function buildEnd() {
  const game = createGame();
  game.phase = 'play';
  beginTransmission(game, 0);

  // Fragments 1–4 restored.
  solveCurrentTransmission(game);
  continueGame(game);
  solveCurrentTransmission(game);
  continueGame(game);
  solveCurrentTransmission(game);
  continueGame(game);
  solveCurrentTransmission(game);
  continueGame(game);

  // Fragment 5 is lost: drop the battery to 1 and miss, so the deduction takes SIGNAL to 0.
  game.signal = 1;
  guessLetter(game, 'q');

  // Fragments 6 and 7 restored after the emergency battery.
  continueGame(game);
  solveCurrentTransmission(game);
  continueGame(game);
  solveCurrentTransmission(game);

  // Carry a believable final signal into the ending and close the log for real.
  game.signal = 63;
  continueGame(game);

  game.finalScore = computeScore(game);
  game.finalRank = rankFor(
    game.transmissions.filter((transmission) => transmission.words.every((word) => word.solved)).length,
  );
  return game;
}

/** Build the state named by a ?shot= value, or null when the value is unknown. */
export function buildShot(name) {
  switch (name) {
    case 'start':
      return buildStart();
    case 'play':
      return buildPlay();
    case 'end':
      return buildEnd();
    default:
      return null;
  }
}
