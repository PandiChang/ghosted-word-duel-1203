// render.js — everything the player sees, drawn from the match state.
// game.js owns the rules; this file only paints: the fragment tiles, the
// ghost-letter trackers, the words-left meter, the keyboard, the proof
// panel, the round banner and the end screen. All dynamic text goes through
// textContent, never markup, so a typed proof word can never inject HTML.

import { analyse, completions } from './trie.js';
import { GHOST_LETTERS, PROOF_SECONDS, describeEnd } from './game.js';

const el = (id) => document.getElementById(id);

const screens = {
  title: el('screen-title'),
  game: el('screen-game'),
  end: el('screen-end'),
};

export function showScreen(name) {
  for (const [key, node] of Object.entries(screens)) {
    node.hidden = key !== name;
  }
}

export function renderBest(score) {
  const line = el('best-line');
  line.textContent = score === null ? '' : `Your best score so far: ${score}`;
}

function renderTrack(node, taken) {
  node.replaceChildren();
  for (let i = 0; i < GHOST_LETTERS.length; i += 1) {
    const slot = document.createElement('span');
    slot.className = i < taken ? 'slot taken' : 'slot';
    slot.textContent = GHOST_LETTERS[i];
    node.appendChild(slot);
  }
}

export function renderScoreboard(state) {
  renderTrack(el('track-you'), state.letters.you);
  renderTrack(el('track-ghost'), state.letters.ghost);
  el('round-label').textContent = state.haunt ? `ROUND ${state.round} · HAUNT` : `ROUND ${state.round}`;
  el('round-label').classList.toggle('haunt', state.haunt);
  el('score-label').textContent = `SCORE ${state.score}`;
  el('side-you').classList.toggle('active', state.turn === 'you' && state.phase === 'play');
  el('side-ghost').classList.toggle('active', state.turn === 'ghost' && state.phase === 'play');
}

export function renderFragment(state) {
  const row = el('frag-row');
  row.replaceChildren();
  row.style.setProperty('--tiles', String(Math.max(state.frag.length + 1, 4)));
  [...state.frag].forEach((ch, index) => {
    const tile = document.createElement('span');
    tile.className = 'tile' + (index === state.frag.length - 1 ? ' fresh' : '');
    tile.textContent = ch.toUpperCase();
    row.appendChild(tile);
  });
  if (state.phase === 'play' || state.phase === 'proof') {
    const next = document.createElement('span');
    next.className = 'tile next';
    next.textContent = '?';
    row.appendChild(next);
  }
  if (state.frag.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'frag-hint';
    hint.textContent = state.turn === 'you' ? 'Open with any letter' : 'The Ghost opens…';
    row.appendChild(hint);
  }
}

export function renderMeter(state) {
  const fill = el('meter-fill');
  const text = el('meter-text');
  if (state.frag.length === 0) {
    fill.style.width = '100%';
    fill.className = 'safe';
    text.textContent = 'Every word in the dictionary is still possible.';
    return;
  }
  const left = completions(state.frag, state.minLen);
  const pct = left === 0 ? 0 : Math.min(100, 18 * Math.log10(left + 1));
  fill.style.width = `${Math.max(pct, 3)}%`;
  fill.className = left === 0 ? 'dead' : left <= 10 ? 'danger' : left <= 60 ? 'warm' : 'safe';
  const frag = state.frag.toUpperCase();
  if (left === 0) {
    text.textContent = `ZERO words begin with ${frag}— — someone is bluffing. Challenge!`;
  } else if (left === 1) {
    text.textContent = `Only 1 word still begins with ${frag}—. Careful.`;
  } else {
    text.textContent = `${left} words still begin with ${frag}—.`;
  }
}

export function renderTurn(state) {
  const line = el('turn-line');
  if (state.phase === 'proof') line.textContent = 'Prove a word — the clock is running.';
  else if (state.phase !== 'play') line.textContent = '';
  else if (state.turn === 'you') line.textContent = state.haunt
    ? 'Your move — remember, in a haunt round even 3-letter words finish you.'
    : 'Your move — add a letter, or challenge a bluff.';
  else line.textContent = 'The Ghost is thinking…';
}

export function renderMessage(text, kind = '') {
  const line = el('message-line');
  line.textContent = text;
  line.className = kind;
}

export function buildKeyboard(onLetter) {
  const board = el('keyboard');
  board.replaceChildren();
  for (const row of ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']) {
    const rowNode = document.createElement('div');
    rowNode.className = 'key-row';
    for (const ch of row) {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'key';
      key.dataset.letter = ch.toLowerCase();
      key.textContent = ch;
      key.addEventListener('click', () => onLetter(ch.toLowerCase()));
      rowNode.appendChild(key);
    }
    board.appendChild(rowNode);
  }
}

export function renderKeyboard(state, markSuicide) {
  const enabled = state.phase === 'play' && state.turn === 'you';
  let suicide = new Set();
  if (enabled && markSuicide && state.frag.length > 0) {
    suicide = new Set(analyse(state.frag, state.minLen).suicide);
  }
  for (const key of document.querySelectorAll('#keyboard .key')) {
    key.disabled = !enabled;
    const isSuicide = suicide.has(key.dataset.letter);
    key.classList.toggle('suicide', isSuicide);
    key.title = isSuicide ? 'That letter finishes a word — it would lose the round' : '';
  }
  el('challenge-btn').disabled = !(enabled && state.frag.length > 0);
}

export function renderProof(state, note = '') {
  const panel = el('proof-panel');
  panel.hidden = state.phase !== 'proof';
  if (state.phase === 'proof') {
    el('proof-clock-fill').style.width = `${(state.proofLeft / PROOF_SECONDS) * 100}%`;
    el('proof-note').textContent = note;
  }
}

export function renderBanner(state) {
  const banner = el('banner');
  const info = state.endInfo;
  banner.hidden = info === null;
  if (!info) return;
  el('banner-word').textContent = info.word
    ? info.word.toUpperCase()
    : `${info.frag.toUpperCase()}— NOTHING`;
  el('banner-text').textContent = describeEnd(info)
    + (state.phase === 'matchOver'
      ? ` That spells ${GHOST_LETTERS} for ${info.loser === 'you' ? 'you' : 'the Ghost'} — the match is over.`
      : ` ${info.loser === 'you' ? 'You take' : 'The Ghost takes'} the letter ${GHOST_LETTERS[state.letters[info.loser] - 1]}.`);
  el('banner-btn').textContent = state.phase === 'matchOver' ? 'See the result' : 'Next round';
}

export function renderEnd(state) {
  const youWon = state.winner === 'you';
  el('end-title').textContent = youWon ? 'You win — the Ghost is ghosted!' : 'GHOSTED!';
  el('end-sub').textContent = youWon
    ? 'The Ghost collected all five letters. It fades back into the dictionary.'
    : 'You collected G-H-O-S-T. The Ghost remains at large in the dictionary.';
  el('end-score').textContent = `Final score: ${state.score}`;
  el('end-stats').textContent =
    `${state.log.length} rounds · ${state.stats.roundsWon} rounds won · `
    + `${state.stats.challengesWon} challenges won · longest fragment ${state.stats.longestFragment} letters`;
  const list = el('recap-list');
  list.replaceChildren();
  for (const entry of state.log) {
    const item = document.createElement('li');
    const word = entry.word ? entry.word.toUpperCase() : 'a dead end';
    item.textContent = `Round ${entry.round}${entry.haunt ? ' (haunt)' : ''}: fragment ${entry.frag.toUpperCase()}— `
      + `ended on ${word}; ${entry.loser === 'you' ? 'you took a letter' : 'the Ghost took a letter'}.`;
    list.appendChild(item);
  }
}
