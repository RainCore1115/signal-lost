// state.js — the whole rulebook, and nothing else. Pure game logic: no DOM, no network, no
// clocks, no Math.random. Every function mutates the game object it is given and leaves the
// rendering to render.js. The state is a plain object so a shot scene can drive the same
// functions the player does.

import { ENDINGS, TRANSMISSIONS } from './story.js';

// ---- the numbers from the brief, in one place ----
export const STARTING_SIGNAL = 100;
export const EMERGENCY_SIGNAL = 30;
export const HIT_REWARD = 3; // signal per revealed letter
export const MISS_COST = 5;
export const AMPLIFY_COST = 10;
export const HINT_COST = 8;
export const WRONG_SOLVE_COST = 8;
export const SOLVE_REWARD = 20;
export const ECHO_SOLVE_REWARD = 40;
export const WORD_SCORE = 25;
export const ECHO_WORD_SCORE = 10;
export const TOTAL_TRANSMISSIONS = TRANSMISSIONS.length;

export const ECHO_MESSAGE =
  'ECHO — the Meridian said this word before: its first letter comes free.';

// Rank tiers, by number of transmissions fully restored.
export const RANKS = [
  { min: 0, title: 'STATIC LISTENER' },
  { min: 3, title: 'NIGHT OPERATOR' },
  { min: 5, title: 'SIGNAL KEEPER' },
  { min: 7, title: 'VOICE OF THE MERIDIAN' },
];

/** Split a sentence into display tokens and pin each target to its single occurrence. */
function buildTokens(text, targetWords) {
  const tokens = [];
  const assigned = new Set();
  const pattern = /[A-Za-z0-9']+|[^A-Za-z0-9']+/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const value = match[0];
    const isWord = /[A-Za-z0-9']/.test(value[0]);
    let targetIndex = null;
    if (isWord) {
      const lower = value.toLowerCase();
      const found = targetWords.findIndex((word, i) => word === lower && !assigned.has(i));
      if (found !== -1) {
        targetIndex = found;
        assigned.add(found);
      }
    }
    tokens.push({ value, targetIndex });
  }
  return tokens;
}

/** A fresh game, parked on the title screen. */
export function createGame() {
  const transmissions = TRANSMISSIONS.map((source, index) => {
    const words = source.targets.map((target) => ({
      word: target.word.toLowerCase(),
      clue: target.clue,
      // One boolean per letter; solved words simply have every slot true.
      revealed: new Array(target.word.length).fill(false),
      guessed: new Set(),
      clueBought: false,
      solved: false,
      echo: false,
    }));
    return {
      index,
      text: source.text,
      tokens: buildTokens(source.text, source.targets.map((t) => t.word.toLowerCase())),
      words,
      currentWordIndex: 0,
      lost: false,
      restored: false,
    };
  });

  return {
    phase: 'title',
    signal: STARTING_SIGNAL,
    transmissionIndex: 0,
    transmissions,
    wordsRestored: 0,
    echoWordsRestored: 0,
    feedback: '',
    feedbackTone: 'info',
    draft: '',
    focusInput: false,
    finalScore: 0,
    finalRank: '',
    finalEnding: '',
  };
}

export function currentTransmission(game) {
  return game.transmissions[game.transmissionIndex];
}

export function currentWord(game) {
  const transmission = currentTransmission(game);
  return transmission ? transmission.words[transmission.currentWordIndex] : null;
}

export function hasHiddenLetters(word) {
  return word.revealed.some((shown) => !shown);
}

/** Was this word already restored in an earlier transmission? Decides ECHO status. */
export function isEcho(game, transmissionIndex, word) {
  const lower = word.toLowerCase();
  return game.transmissions.some(
    (transmission) =>
      transmission.index < transmissionIndex &&
      transmission.words.some((candidate) => candidate.word === lower && candidate.solved),
  );
}

function allRevealed(word) {
  return !hasHiddenLetters(word);
}

function markSolved(game, word) {
  if (word.solved) return;
  word.solved = true;
  game.wordsRestored += 1;
  if (word.echo) game.echoWordsRestored += 1;
}

/** Put the next unsolved word in front of the operator, applying ECHO's free letter. */
function makeWordCurrent(game, transmission, wordIndex) {
  transmission.currentWordIndex = wordIndex;
  const word = transmission.words[wordIndex];
  game.draft = '';
  game.focusInput = false;
  word.echo = isEcho(game, transmission.index, word.word);

  if (word.echo && !word.revealed[0]) {
    word.revealed[0] = true;
    word.guessed.add(word.word[0]);
    game.feedback = ECHO_MESSAGE;
    game.feedbackTone = 'echo';
  }
  // A one-letter ECHO word can be finished by its free letter alone.
  if (allRevealed(word)) {
    markSolved(game, word);
    const next = transmission.words.findIndex((candidate) => !candidate.solved);
    if (next !== -1) makeWordCurrent(game, transmission, next);
    else finishTransmission(game, transmission);
  }
}

/** After a word is settled: move on, or close the fragment. The caller keeps the feedback. */
function advance(game, transmission) {
  const next = transmission.words.findIndex((candidate) => !candidate.solved);
  if (next !== -1) {
    makeWordCurrent(game, transmission, next);
  } else {
    finishTransmission(game, transmission);
  }
}

function finishTransmission(game, transmission) {
  transmission.restored = true;
  game.phase = 'restored';
  game.feedback = `TRANSMISSION ${transmission.index + 1} RESTORED.`;
  game.feedbackTone = 'good';
  game.draft = '';
}

/** A restoration can spend the last of the battery; only a fragment with words left can be lost. */
function checkForLoss(game) {
  if (game.phase !== 'play') return;
  const transmission = currentTransmission(game);
  const unsolved = transmission.words.some((word) => !word.solved);
  if (game.signal <= 0 && unsolved) {
    transmission.lost = true;
    game.phase = 'restored';
    game.signal = EMERGENCY_SIGNAL;
    game.feedback = `SIGNAL LOST — transmission ${transmission.index + 1} stays in the static. Emergency battery set to 30.`;
    game.feedbackTone = 'bad';
    game.draft = '';
  }
}

/** Begin transmission 1 (or a later one) of the play phase. */
export function beginTransmission(game, index) {
  game.phase = 'play';
  game.transmissionIndex = index;
  const transmission = currentTransmission(game);
  transmission.lost = false;
  transmission.restored = false;
  game.draft = '';
  game.feedback = `Fragment ${index + 1} of ${TOTAL_TRANSMISSIONS} incoming. Restore the burned-out words.`;
  game.feedbackTone = 'info';
  const first = transmission.words.findIndex((word) => !word.solved);
  if (first !== -1) makeWordCurrent(game, transmission, first);
}

/** Title screen → first transmission. */
export function startGame(game) {
  if (game.phase !== 'title') return;
  game.signal = STARTING_SIGNAL;
  beginTransmission(game, 0);
}

/** CONTINUE, from a restored or lost fragment. */
export function continueGame(game) {
  if (game.phase !== 'restored') return;
  if (game.transmissionIndex + 1 >= TOTAL_TRANSMISSIONS) {
    game.phase = 'final';
    game.finalScore = computeScore(game);
    game.finalRank = rankFor(transmissionsRestored(game));
    game.finalEnding = ENDINGS[game.finalRank] ?? '';
    game.feedback = 'End of the log.';
    game.feedbackTone = 'info';
    return;
  }
  beginTransmission(game, game.transmissionIndex + 1);
}

/**
 * Guess one letter for the current word. Hits reveal every copy and pay 3 per letter; a miss
 * costs 5 and feeds the static. A letter already guessed is inert.
 */
export function guessLetter(game, letter) {
  if (game.phase !== 'play') return;
  const word = currentWord(game);
  if (!word || word.solved) return;

  const character = String(letter).toLowerCase();
  if (!/^[a-z]$/.test(character)) return;

  if (word.guessed.has(character)) {
    game.feedback = `“${character.toUpperCase()}” is already marked. The static holds nothing new.`;
    game.feedbackTone = 'info';
    return;
  }
  word.guessed.add(character);

  const hits = [];
  for (let i = 0; i < word.word.length; i += 1) {
    if (word.word[i] === character) hits.push(i);
  }

  if (hits.length === 0) {
    game.signal -= MISS_COST;
    game.feedback = 'Static burst — that letter is not in this word.';
    game.feedbackTone = 'bad';
    checkForLoss(game);
    return;
  }

  for (const i of hits) word.revealed[i] = true;
  game.signal += HIT_REWARD * hits.length;

  if (allRevealed(word)) {
    markSolved(game, word);
    game.feedback = 'All letters recovered — the word is restored, with no solve bonus.';
    game.feedbackTone = 'good';
    advance(game, currentTransmission(game));
    checkForLoss(game);
    return;
  }

  game.feedback =
    hits.length === 1
      ? 'Hit — one letter burns through the static. +3 SIGNAL.'
      : `Hit — ${hits.length} letters burn through the static. +${hits.length * HIT_REWARD} SIGNAL.`;
  game.feedbackTone = 'good';
  checkForLoss(game);
}

/** AMPLIFY: drag the leftmost hidden letter out of the static for 10 signal. */
export function amplify(game) {
  if (game.phase !== 'play') return;
  const word = currentWord(game);
  if (!word || word.solved || !hasHiddenLetters(word)) return;

  game.signal -= AMPLIFY_COST;
  const index = word.revealed.findIndex((shown) => !shown);
  word.revealed[index] = true;
  const character = word.word[index];
  word.guessed.add(character);

  if (allRevealed(word)) {
    markSolved(game, word);
    game.feedback = 'AMPLIFY — the last letter surfaces. −10 SIGNAL, no solve bonus.';
    game.feedbackTone = 'good';
    advance(game, currentTransmission(game));
    checkForLoss(game);
    return;
  }

  game.feedback = `AMPLIFY — “${character.toUpperCase()}” pulled from the static. −10 SIGNAL.`;
  game.feedbackTone = 'good';
  checkForLoss(game);
}

/** ASK THE SHIP: buy the word's clue once, for 8 signal. */
export function askHint(game) {
  if (game.phase !== 'play') return;
  const word = currentWord(game);
  if (!word || word.solved || word.clueBought) return;

  word.clueBought = true;
  game.signal -= HINT_COST;
  game.feedback = `THE SHIP ANSWERS — ${word.clue}`;
  game.feedbackTone = 'info';
  checkForLoss(game);
}

/** SOLVE: type the whole word. Right pays 20 (40 for an ECHO), wrong costs 8. */
export function solveWord(game, attempt) {
  if (game.phase !== 'play') return;
  const word = currentWord(game);
  if (!word || word.solved) return;

  const typed = String(attempt).trim().toLowerCase();
  if (typed === '') {
    game.feedback = 'Type the missing word in the box, then SOLVE.';
    game.feedbackTone = 'info';
    return;
  }

  if (typed === word.word) {
    for (let i = 0; i < word.revealed.length; i += 1) word.revealed[i] = true;
    if (word.echo) word.guessed.add(word.word[0]);
    markSolved(game, word);
    game.signal += word.echo ? ECHO_SOLVE_REWARD : SOLVE_REWARD;
    game.feedback = word.echo
      ? 'SOLVE — the ECHO locks in. Double payment: +40 SIGNAL.'
      : 'SOLVE — the word locks in. +20 SIGNAL.';
    game.feedbackTone = 'good';
    advance(game, currentTransmission(game));
    checkForLoss(game);
    return;
  }

  game.signal -= WRONG_SOLVE_COST;
  game.feedback = 'Wrong word — the static takes eight.';
  game.feedbackTone = 'bad';
  checkForLoss(game);
}

export function transmissionsRestored(game) {
  return game.transmissions.filter((transmission) => transmission.words.every((word) => word.solved)).length;
}

export function computeScore(game) {
  return (
    Math.max(0, game.signal) +
    WORD_SCORE * game.wordsRestored +
    ECHO_WORD_SCORE * game.echoWordsRestored
  );
}

export function rankFor(restoredCount) {
  let title = RANKS[0].title;
  for (const rank of RANKS) {
    if (restoredCount >= rank.min) title = rank.title;
  }
  return title;
}
