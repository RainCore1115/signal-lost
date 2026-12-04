// render.js — turns a game state into DOM. Four phases, one function each; the only state it
// reads is the state passed in. The decorative static row is a pure hash of the current signal
// and fragment index, so it is identical on every load and every screenshot.

import {
  ECHO_SOLVE_REWARD,
  SOLVE_REWARD,
  TOTAL_TRANSMISSIONS,
  computeScore,
  currentTransmission,
  currentWord,
  hasHiddenLetters,
} from './state.js';

const LETTER_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const METER_SEGMENTS = 20;
const STATIC_BARS = 26;

/** Small element helper. Text goes in as textContent, never as markup. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, className) {
  const node = el('button', className, label);
  node.type = 'button';
  return node;
}

/** A deterministic 32-bit mix of three integers: no clocks, no randomness. */
function mix(a, b, c) {
  let hash = 2166136261 >>> 0;
  for (const value of [a, b, c]) {
    hash ^= value | 0;
    hash = Math.imul(hash, 16777619) >>> 0;
    hash ^= hash >>> 13;
  }
  return hash >>> 0;
}

/** The decorative row: one height per bar, derived only from signal and fragment. */
function staticRow(game) {
  const row = el('div', 'static-row');
  row.setAttribute('aria-hidden', 'true');
  const seed = currentTransmission(game)?.index ?? 0;
  for (let i = 0; i < STATIC_BARS; i += 1) {
    const bar = el('span', 'static-bar');
    bar.style.height = `${5 + (mix(game.signal + 512, seed + 1, i * 7 + 3) % 29)}px`;
    row.append(bar);
  }
  return row;
}

/** Header: relay designation, fragment counter, segmented SIGNAL meter. */
function renderHeader(game, header) {
  header.hidden = game.phase === 'title';

  const left = el('div', 'relay');
  left.append(el('span', 'relay-post', 'LISTENING POST K-7'), el('span', 'relay-arrow', ' ▸ '), el('span', 'relay-ship', 'MERIDIAN RELAY'));

  const centre = el('div', 'fragment-counter');
  if (game.phase === 'final') {
    centre.textContent = 'LOG COMPLETE';
  } else if (game.phase === 'play' || game.phase === 'restored') {
    centre.textContent = `TRANSMISSION ${game.transmissionIndex + 1} / ${TOTAL_TRANSMISSIONS}`;
  } else {
    centre.textContent = 'STANDBY';
  }

  const meterWrap = el('div', 'signal');
  const meterLabel = el('span', 'signal-label', 'SIGNAL');
  const meter = el('div', 'meter');
  meter.setAttribute('role', 'img');
  meter.setAttribute('aria-label', `SIGNAL ${game.signal}`);
  const shown = Math.max(0, game.signal);
  const filled = Math.max(0, Math.min(METER_SEGMENTS, Math.round((shown / 100) * METER_SEGMENTS)));
  for (let i = 0; i < METER_SEGMENTS; i += 1) {
    meter.append(el('span', i < filled ? 'segment on' : 'segment'));
  }
  if (game.signal <= 20) meter.classList.add('low');
  const number = el('span', game.signal <= 20 ? 'signal-number low' : 'signal-number', String(game.signal));
  meterWrap.append(meterLabel, meter, number);

  header.replaceChildren(left, centre, meterWrap);
}

function tileRow(word) {
  const tiles = el('div', 'tiles');
  if (word.echo) tiles.classList.add('echo');
  tiles.setAttribute('aria-label', `Current word, ${word.word.length} letters`);

  for (let i = 0; i < word.word.length; i += 1) {
    const tile = el('span', 'tile');
    if (word.echo) tile.classList.add('echo');
    if (word.revealed[i]) {
      tile.textContent = word.word[i];
      tile.classList.add('revealed');
    } else {
      tile.textContent = '';
      tile.classList.add('hidden');
    }
    if (word.echo && i === 0) tile.classList.add('free');
    tiles.append(tile);
  }
  if (word.echo) {
    const tag = el('span', 'echo-tag', 'ECHO');
    tiles.append(tag);
  }
  return tiles;
}

function keyboard(game) {
  const word = currentWord(game);
  const pad = el('div', 'keyboard');
  pad.setAttribute('aria-label', 'Letter keyboard');

  for (const row of LETTER_ROWS) {
    const rowNode = el('div', 'key-row');
    for (const letter of row) {
      const lower = letter.toLowerCase();
      const key = button(letter, 'key');
      key.dataset.letter = lower;
      if (word && word.guessed.has(lower)) {
        key.disabled = true;
        key.classList.add(word.word.includes(lower) ? 'hit' : 'miss');
      }
      rowNode.append(key);
    }
    pad.append(rowNode);
  }
  return pad;
}

function sentence(game, transmission, { finalView = false } = {}) {
  const line = el('p', 'sentence');
  const current = transmission.currentWordIndex;
  const showCurrent =
    !finalView &&
    game.phase === 'play' &&
    !transmission.lost &&
    transmission.index === game.transmissionIndex;

  transmission.tokens.forEach((token) => {
    if (token.targetIndex === null) {
      line.append(document.createTextNode(token.value));
      return;
    }
    const word = transmission.words[token.targetIndex];
    const span = el('span');
    if (word.solved) {
      span.className = 'word solved';
      span.textContent = token.value;
    } else if (showCurrent && token.targetIndex === current) {
      span.className = 'word current';
      // Revealed letters keep their casing; the rest is an amber underscore slot.
      for (let i = 0; i < token.value.length; i += 1) {
        if (word.revealed[i]) {
          span.append(document.createTextNode(token.value[i]));
        } else {
          const slot = el('span', 'slot', '_');
          span.append(slot);
        }
      }
    } else {
      span.className = 'word pending';
      span.textContent = '▓'.repeat(token.value.length);
    }
    line.append(span);
  });
  return line;
}

function feedbackLine(game) {
  const line = el('p', `feedback tone-${game.feedbackTone}`, game.feedback);
  line.setAttribute('role', 'status');
  return line;
}

function playPhase(game, root) {
  const transmission = currentTransmission(game);
  const word = currentWord(game);

  const panel = el('section', 'panel play');
  panel.append(el('h1', 'sr-only', 'Transmission in progress'));
  const top = el('div', 'transmission');
  top.append(sentence(game, transmission), staticRow(game));
  panel.append(top);

  panel.append(tileRow(word));
  panel.append(feedbackLine(game));

  const controls = el('div', 'controls');

  const amplifyButton = button('AMPLIFY −10', 'action amplify');
  amplifyButton.dataset.action = 'amplify';
  amplifyButton.disabled = !word || !hasHiddenLetters(word);
  const askButton = button(word.clueBought ? 'CLUE BOUGHT' : 'ASK THE SHIP −8', 'action ask');
  askButton.dataset.action = 'ask';
  askButton.disabled = !word || word.clueBought;
  if (word?.echo) askButton.classList.add('echo');
  const solveButton = button(word?.echo ? `SOLVE +${ECHO_SOLVE_REWARD}` : `SOLVE +${SOLVE_REWARD}`, 'action solve');
  solveButton.dataset.action = 'solve';

  const input = el('input', 'solve-input');
  input.type = 'text';
  input.value = game.draft;
  input.maxLength = 24;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = 'type the word…';
  input.setAttribute('aria-label', 'Type the whole word');

  controls.append(amplifyButton, askButton, input, solveButton);
  panel.append(controls);

  const clue = el('div', 'clue');
  if (word?.clueBought) {
    clue.append(el('span', 'clue-label', 'THE SHIP:'), el('span', 'clue-text', word.clue));
  } else {
    clue.append(el('span', 'clue-text dim', 'The ship waits for a question.'));
  }
  panel.append(clue);

  panel.append(keyboard(game));

  const footer = el('footer', 'footer');
  footer.append(
    el('span', 'footer-words', `${game.wordsRestored} words restored`),
    el('span', 'footer-score', `SCORE ${computeScore(game)}`),
  );
  panel.append(footer);

  root.append(panel);

  if (game.focusInput) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
}

function restoredPhase(game, root) {
  const transmission = currentTransmission(game);
  const lost = transmission.lost;
  const panel = el('section', `panel restored ${lost ? 'lost' : 'carried'}`);

  panel.append(
    el('p', 'eyebrow', `FRAGMENT ${transmission.index + 1} OF ${TOTAL_TRANSMISSIONS}`),
    el('h1', lost ? 'headline lost' : 'headline', `TRANSMISSION ${transmission.index + 1} ${lost ? 'LOST' : 'RESTORED'}`),
  );

  const sentenceWrap = el('div', 'restored-sentence');
  sentenceWrap.append(sentence(game, transmission));
  panel.append(sentenceWrap, staticRow(game));

  const carry = el('div', lost ? 'carry lost' : 'carry');
  if (lost) {
    carry.append(
      el('span', 'carry-label', 'EMERGENCY BATTERY'),
      el('span', 'carry-number', String(game.signal)),
      el('span', 'carry-note', 'carried into the next fragment'),
    );
  } else {
    carry.append(
      el('span', 'carry-label', 'SIGNAL CARRIED'),
      el('span', 'carry-number', String(game.signal)),
      el('span', 'carry-note', `${game.wordsRestored} words restored so far`),
    );
  }
  panel.append(carry);

  if (game.feedback && game.feedback.trim()) {
    panel.append(feedbackLine(game));
  }

  const cont = button('CONTINUE', 'action continue');
  cont.dataset.action = 'continue';
  panel.append(cont);

  root.append(panel);
  cont.focus();
}

function finalPhase(game, root) {
  const restoredCount = game.transmissions.filter((transmission) =>
    transmission.words.every((word) => word.solved),
  ).length;

  const panel = el('section', 'panel final');
  panel.append(
    el('p', 'eyebrow', 'K-7 NIGHT LOG — END OF CONTACT'),
    el('h1', 'headline', 'THE LOG, AS RESTORED'),
    el('p', 'final-sub', 'Every bright word is one the post pulled back out of the static. Every ▓ is one the static kept.'),
  );

  const log = el('ol', 'log');
  game.transmissions.forEach((transmission) => {
    const item = el('li', 'log-entry');
    item.append(el('span', 'log-number', String(transmission.index + 1).padStart(2, '0')));
    const text = el('span', 'log-text');
    text.append(sentence(game, transmission, { finalView: true }));
    if (transmission.lost) item.classList.add('lost');
    item.append(text);
    log.append(item);
  });

  const stats = el('dl', 'stats');
  const pairs = [
    ['TRANSMISSIONS RESTORED', `${restoredCount} / ${TOTAL_TRANSMISSIONS}`],
    ['WORDS RESTORED', String(game.wordsRestored)],
    ['FINAL SCORE', String(game.finalScore || computeScore(game))],
  ];
  for (const [label, value] of pairs) {
    const pair = el('div', 'stat');
    pair.append(el('dt', null, label), el('dd', null, value));
    stats.append(pair);
  }

  const rank = el('div', 'rank');
  rank.append(el('span', 'rank-label', 'RANK'), el('span', 'rank-title', game.finalRank));

  const again = button('LISTEN AGAIN', 'action restart');
  again.dataset.action = 'restart';

  const left = el('div', 'final-log');
  left.append(log);
  const side = el('div', 'final-side');
  side.append(stats, rank, el('p', 'ending', game.finalEnding), again);

  const body = el('div', 'final-body');
  body.append(left, side);
  panel.append(body);

  root.append(panel);
  again.focus({ preventScroll: true });
}

function titlePhase(game, root) {
  const panel = el('section', 'panel title');
  panel.append(
    el('p', 'eyebrow', 'LISTENING POST K-7 — NIGHT WATCH'),
    el('h1', 'title-big', 'SIGNAL LOST'),
    el('p', 'subtitle', 'Forty-one years ago the colony ship Meridian vanished. Tonight its final log arrives in seven fragments, and the static has burned the important words away.'),
  );

  const how = el('section', 'how');
  how.append(el('h2', 'how-title', 'HOW TO PLAY'));

  const rules = [
    'You have one shared SIGNAL battery: 100 for the whole night, all seven fragments. It carries between them.',
    'Restore the burned-out words one at a time, from the sentence around them and from letter guesses.',
    'Letter in the word: every copy is revealed, +3 SIGNAL per letter. Letter not in the word: −5 SIGNAL.',
    'AMPLIFY (−10) reveals the leftmost hidden letter. ASK THE SHIP (−8) shows the word’s clue, once per word.',
    'SOLVE the whole word in the box: correct +20 SIGNAL, wrong −8 SIGNAL. All letters revealed also solves a word, with no bonus.',
    'If a deduction takes SIGNAL to 0 with words still missing, the fragment is LOST. The battery resets to 30 and the missing words stay in the static.',
    'ECHO: a word the Meridian used in an earlier fragment arrives with its first letter revealed free. Solving it in the box pays double: +40 SIGNAL.',
  ];
  const list = el('ul', 'how-rules');
  for (const rule of rules) list.append(el('li', null, rule));
  how.append(list);

  const controls = el('div', 'how-controls');
  controls.append(
    el('h3', null, 'CONTROLS'),
    el('p', null, 'Mouse: click a letter key, a button, or the box.  Keyboard: A–Z guesses letters; Enter starts and continues; Enter in the box solves; Tab reaches every control.'),
  );
  how.append(controls);

  const scoring = el('p', 'how-score');
  scoring.textContent = 'End score: remaining SIGNAL + 25 per word restored + 10 per ECHO restored. Rank rises with whole fragments restored: STATIC LISTENER, NIGHT OPERATOR, SIGNAL KEEPER, VOICE OF THE MERIDIAN.';
  how.append(scoring);

  panel.append(how);

  const begin = button('BEGIN LISTENING', 'action begin');
  begin.dataset.action = 'begin';
  panel.append(begin);

  root.append(panel);
  begin.focus({ preventScroll: true });
}

/** Render the whole page for the current phase. */
export function render(game, root, header) {
  document.body.dataset.phase = game.phase;
  renderHeader(game, header);
  root.replaceChildren();
  switch (game.phase) {
    case 'title':
      titlePhase(game, root);
      break;
    case 'play':
      playPhase(game, root);
      break;
    case 'restored':
      restoredPhase(game, root);
      break;
    case 'final':
      finalPhase(game, root);
      break;
    default:
      break;
  }
}

/** The aria-live line reads out the last action, the meter and the score. */
export function statusText(game) {
  const parts = [];
  if (game.phase === 'title') {
    parts.push('SIGNAL LOST. How to play. Press Enter or BEGIN LISTENING to start.');
  } else if (game.phase === 'play') {
    const word = currentWord(game);
    parts.push(game.feedback);
    parts.push(`Signal ${game.signal}. Word ${word?.revealed.filter(Boolean).length ?? 0} of ${word?.word.length ?? 0} letters shown. Score ${computeScore(game)}.`);
  } else if (game.phase === 'restored') {
    const transmission = currentTransmission(game);
    parts.push(transmission.lost ? `Transmission ${transmission.index + 1} lost.` : `Transmission ${transmission.index + 1} restored.`);
    parts.push(`Signal ${game.signal}. Press Enter to continue.`);
  } else if (game.phase === 'final') {
    parts.push(`Log complete. Score ${game.finalScore}. Rank ${game.finalRank}.`);
  }
  return parts.join(' ');
}
