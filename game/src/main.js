// main.js — boots the game and conducts the duel: it owns the clocks the
// rules file refuses to (the Ghost's thinking pause, the proof countdown,
// the banner's linger), feeds the player's letters into game.js, asks ai.js
// for the Ghost's answers, and paints everything through render.js.
//
// It also poses the game for its screenshots: ?shot=duel, ?shot=challenge
// and ?shot=end set up fixed mid-game states (shots.json lists them), the
// same trick the kit's starter uses, so the maker's screenshots are real
// renders of states the game itself can reach.

import {
  advance, callChallenge, createMatch, describeEnd, failProof, playLetter, submitProof,
} from './game.js';
import { chooseLetter, decideChallenge } from './ai.js';
import { dictionarySize } from './trie.js';
import {
  buildKeyboard, renderBanner, renderBest, renderEnd, renderFragment, renderKeyboard,
  renderMessage, renderMeter, renderProof, renderScoreboard, renderTurn, showScreen,
} from './render.js';
import { attachInputs } from './input.js';
import {
  isMuted, playChallenge, playFinished, playGhostLetter, playLetter as soundLetter,
  playRejected, playRoundLost, playRoundWon, setMuted,
} from './sound.js';

const rng = Math.random;
let match = null;
let selectedLevel = 'sharp';
let aiTimer = null;
let proofTimer = null;
let bannerTimer = null;
let best = null;

try {
  const saved = window.localStorage.getItem('ghosted-best');
  if (saved !== null) best = Number(saved);
} catch { /* a private window keeps no best; the game still plays */ }

function clearTimers() {
  for (const t of [aiTimer, proofTimer, bannerTimer]) if (t !== null) clearTimeout(t);
  if (proofTimer !== null) clearInterval(proofTimer);
  aiTimer = proofTimer = bannerTimer = null;
}

function paint() {
  renderScoreboard(match);
  renderFragment(match);
  renderMeter(match);
  renderTurn(match);
  renderKeyboard(match, match.level === 'friendly');
  renderProof(match);
  renderBanner(match);
}

function startMatch(level) {
  clearTimers();
  match = createMatch(level);
  showScreen('game');
  paint();
  renderMessage(match.haunt ? '' : `The dictionary is loaded: ${dictionarySize().toLocaleString('en-US')} words. Your move.`);
  if (match.turn === 'ghost') scheduleGhost();
}

function scheduleGhost() {
  aiTimer = setTimeout(ghostTurn, 800 + rng() * 500);
}

function ghostTurn() {
  aiTimer = null;
  if (!match || match.phase !== 'play' || match.turn !== 'ghost') return;
  if (match.frag.length > 0 && decideChallenge(match.frag, match.minLen, match.level, rng)) {
    const event = callChallenge(match, 'ghost');
    if (event.type === 'proof-needed') {
      playChallenge();
      paint();
      renderMessage('The Ghost challenges you: “No word begins with that.” Prove it wrong.', 'warn');
      startProofClock();
      document.getElementById('proof-input').focus();
      return;
    }
  }
  const letter = chooseLetter(match.frag, match.minLen, match.level, rng);
  const event = playLetter(match, 'ghost', letter);
  playGhostLetter(match.frag.length);
  settleEvent(event, `The Ghost adds ${letter.toUpperCase()}.`);
}

function playerLetter(letter) {
  if (!match || match.phase !== 'play' || match.turn !== 'you') return;
  const event = playLetter(match, 'you', letter);
  if (event.type === 'ignored') return;
  soundLetter(match.frag.length);
  settleEvent(event, `You add ${letter.toUpperCase()}.`);
}

function settleEvent(event, narration) {
  if (!match) return;
  if (event.type === 'letter') {
    paint();
    if (event.deadEnd) {
      renderMessage(`${narration} — and no word begins with ${event.frag.toUpperCase()}—. ${event.who === 'you' ? 'The Ghost may challenge.' : 'Challenge it!'}`, 'warn');
    } else {
      renderMessage(narration);
    }
    if (match.turn === 'ghost' && match.phase === 'play') scheduleGhost();
    return;
  }
  if (event.type === 'roundOver') {
    finishRound(event);
  }
}

function finishRound(event) {
  stopProofClock();
  paint();
  if (event.reason === 'finished') playFinished();
  if (event.winner === 'you') playRoundWon(); else playRoundLost();
  renderMessage(describeEnd(event), event.winner === 'you' ? 'good' : 'warn');
  bannerTimer = setTimeout(proceed, 6000);
}

function proceed() {
  if (bannerTimer !== null) clearTimeout(bannerTimer);
  bannerTimer = null;
  if (!match) return;
  if (match.phase === 'matchOver') {
    if (best === null || match.score > best) {
      best = match.score;
      try { window.localStorage.setItem('ghosted-best', String(best)); } catch { /* as above */ }
    }
    renderEnd(match);
    renderBest(best);
    showScreen('end');
    return;
  }
  advance(match);
  document.getElementById('proof-input').value = '';
  paint();
  renderMessage(match.haunt ? 'HAUNT ROUND — even a 3-letter word finishes you.' : '');
  if (match.turn === 'ghost') scheduleGhost();
}

function playerChallenge() {
  if (!match || match.phase !== 'play' || match.turn !== 'you') return;
  const event = callChallenge(match, 'you');
  if (event.type !== 'roundOver') return;
  playChallenge();
  settleEvent(event, 'You challenge.');
}

function startProofClock() {
  stopProofClock();
  proofTimer = setInterval(() => {
    if (!match || match.phase !== 'proof') return stopProofClock();
    match.proofLeft = Math.max(0, match.proofLeft - 0.1);
    renderProof(match);
    if (match.proofLeft <= 0) {
      stopProofClock();
      settleEvent(failProof(match), 'The clock runs out.');
    }
  }, 100);
}

function stopProofClock() {
  if (proofTimer !== null) clearInterval(proofTimer);
  proofTimer = null;
}

function playerProof(text) {
  if (!match || match.phase !== 'proof') return;
  const event = submitProof(match, text);
  if (event.type === 'proof-rejected') {
    playRejected();
    renderProof(match, `“${event.word.toUpperCase()}” doesn't prove it — another word, or concede.`);
    const panel = document.getElementById('proof-panel');
    panel.classList.remove('shake');
    void panel.offsetWidth;
    panel.classList.add('shake');
    return;
  }
  stopProofClock();
  document.getElementById('proof-input').value = '';
  settleEvent(event, 'You prove it.');
}

function playerConcede() {
  if (!match || match.phase !== 'proof') return;
  stopProofClock();
  settleEvent(failProof(match), 'You concede the proof.');
}

// --- wiring -----------------------------------------------------------------

buildKeyboard(playerLetter);
attachInputs({ onLetter: playerLetter, onProof: playerProof, onConcede: playerConcede });
renderBest(best);

document.querySelectorAll('.level-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedLevel = btn.dataset.level;
    document.querySelectorAll('.level-btn').forEach((b) => b.classList.toggle('selected', b === btn));
  });
});
document.getElementById('play-btn').addEventListener('click', () => startMatch(selectedLevel));
document.getElementById('again-btn').addEventListener('click', () => startMatch(match ? match.level : selectedLevel));
document.getElementById('menu-btn').addEventListener('click', () => { clearTimers(); showScreen('title'); });
document.getElementById('help-btn').addEventListener('click', () => { clearTimers(); showScreen('title'); });
document.getElementById('quit-btn').addEventListener('click', () => { clearTimers(); showScreen('title'); });
document.getElementById('challenge-btn').addEventListener('click', playerChallenge);
document.getElementById('banner-btn').addEventListener('click', proceed);
document.getElementById('mute-btn').addEventListener('click', (event) => {
  setMuted(!isMuted());
  event.target.textContent = isMuted() ? 'Sound: off' : 'Sound: on';
});

// --- screenshot poses ---------------------------------------------------------

function poseDuel() {
  startMatch('sharp');
  Object.assign(match, {
    round: 4, haunt: false, minLen: 4, score: 486,
    frag: 'spir', turn: 'you', lastMover: 'ghost',
  });
  match.letters.you = 2;
  match.letters.ghost = 1;
  paint();
  renderMessage('The Ghost adds R, and grins. The noose tightens.');
}

function poseChallenge() {
  startMatch('sharp');
  Object.assign(match, {
    round: 2, score: 268, frag: 'qui', turn: 'you', lastMover: 'you', phase: 'proof', proofLeft: 13,
  });
  match.letters.you = 1;
  match.letters.ghost = 1;
  paint();
  renderMessage('The Ghost challenges you: “No word begins with QUI—.” Prove it wrong.', 'warn');
}

function poseEnd() {
  match = createMatch('sharp');
  const entry = (round, haunt, frag, word, loser, reason) => ({ round, haunt, frag, word, loser, reason });
  Object.assign(match, {
    phase: 'matchOver', winner: 'you', score: 1240,
    log: [
      entry(1, false, 'train', 'train', 'ghost', 'finished'),
      entry(2, false, 'qui', 'quick', 'ghost', 'proved'),
      entry(3, true, 'cat', 'cat', 'you', 'finished'),
      entry(4, false, 'spirit', 'spirit', 'you', 'finished'),
      entry(5, false, 'zq', null, 'ghost', 'challenge'),
      entry(6, true, 'dog', 'dog', 'ghost', 'finished'),
      entry(7, false, 'planet', 'planet', 'ghost', 'finished'),
    ],
    stats: { challengesWon: 2, longestFragment: 6, roundsWon: 5 },
  });
  match.letters.you = 2;
  match.letters.ghost = 5;
  renderEnd(match);
  showScreen('end');
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  document.body.classList.add('shot');
  if (shot === 'duel') poseDuel();
  else if (shot === 'challenge') poseChallenge();
  else if (shot === 'end') poseEnd();
}
