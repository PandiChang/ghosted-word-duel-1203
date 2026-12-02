// game.js — the match itself, with no screen and no clock in it.
//
// A match is a duel over a growing word fragment. Players alternate adding
// one letter; whoever completes a word of the round's minimum length (4, or
// 3 in a haunt round) loses the round and collects the next letter of
// G-H-O-S-T. Collect all five and the match is lost. A player who believes
// the fragment grows into no word at all may challenge instead: the player
// who added the last letter must then prove a word, or lose the round.

import { completions, isProof, isWord, proofWord } from './trie.js';

export const GHOST_LETTERS = 'GHOST';
export const PROOF_SECONDS = 20;

const ROUND_POINTS = { finished: 120, challenge: 160, proved: 140, bluffed: 160 };
const LETTER_POINT = 6;
const HAUNT_BONUS = 40;

export function createMatch(levelKey) {
  const state = {
    level: levelKey,
    round: 0,
    starter: 'you',
    phase: 'play', // play | proof | roundOver | matchOver
    winner: null,
    score: 0,
    letters: { you: 0, ghost: 0 },
    log: [],
    stats: { challengesWon: 0, longestFragment: 0, roundsWon: 0 },
    frag: '',
    minLen: 4,
    haunt: false,
    turn: 'you',
    lastMover: null,
    proofLeft: PROOF_SECONDS,
    endInfo: null,
  };
  startRound(state);
  return state;
}

export function startRound(state) {
  state.round += 1;
  state.haunt = state.round % 3 === 0;
  state.minLen = state.haunt ? 3 : 4;
  state.frag = '';
  state.turn = state.starter;
  state.lastMover = null;
  state.phase = 'play';
  state.endInfo = null;
  state.proofLeft = PROOF_SECONDS;
}

// Add one letter for the player whose turn it is. Returns an event the
// screen can narrate: { type: 'letter', ... } while play goes on, or the
// round's ending when the letter completes a word.
export function playLetter(state, who, letter) {
  if (state.phase !== 'play' || state.turn !== who) return { type: 'ignored' };
  state.frag += letter;
  state.lastMover = who;
  const done = state.frag.length >= state.minLen && isWord(state.frag);
  if (done) {
    return endRound(state, who, 'finished', state.frag);
  }
  state.turn = who === 'you' ? 'ghost' : 'you';
  const left = completions(state.frag, state.minLen);
  return {
    type: 'letter',
    who,
    letter,
    frag: state.frag,
    completions: left,
    deadEnd: proofWord(state.frag, state.minLen) === null,
  };
}

// The player whose turn it is calls the previous player's bluff. When the
// Ghost is challenged the answer is instant; when the human is challenged
// the match waits in the proof phase for a word, or for the clock.
export function callChallenge(state, who) {
  if (state.phase !== 'play' || state.turn !== who || state.lastMover === null) {
    return { type: 'ignored' };
  }
  if (who === 'ghost') {
    state.phase = 'proof';
    state.proofLeft = PROOF_SECONDS;
    return { type: 'proof-needed', frag: state.frag, seconds: PROOF_SECONDS };
  }
  const proof = proofWord(state.frag, state.minLen);
  if (proof === null) {
    return endRound(state, 'ghost', 'challenge', null);
  }
  return endRound(state, 'you', 'bluffed', proof);
}

// The human answers the Ghost's challenge with a word.
export function submitProof(state, text) {
  if (state.phase !== 'proof') return { type: 'ignored' };
  const word = text.toLowerCase().trim();
  if (isProof(state.frag, word, state.minLen)) {
    return endRound(state, 'ghost', 'proved', word);
  }
  return { type: 'proof-rejected', word };
}

// The proof clock ran out, or the human concedes the proof.
export function failProof(state) {
  if (state.phase !== 'proof') return { type: 'ignored' };
  const proof = proofWord(state.frag, state.minLen);
  return endRound(state, 'you', 'unproven', proof);
}

function endRound(state, loser, reason, word) {
  const winner = loser === 'you' ? 'ghost' : 'you';
  state.letters[loser] += 1;
  if (winner === 'you') {
    state.stats.roundsWon += 1;
    if (reason === 'challenge' || reason === 'bluffed') state.stats.challengesWon += 1;
    state.score += (ROUND_POINTS[reason] ?? 120) + LETTER_POINT * state.frag.length;
    if (state.haunt) state.score += HAUNT_BONUS;
  }
  state.stats.longestFragment = Math.max(state.stats.longestFragment, state.frag.length);
  const info = {
    type: 'roundOver',
    round: state.round,
    loser,
    winner,
    reason,
    word,
    frag: state.frag,
    haunt: state.haunt,
  };
  state.log.push(info);
  state.endInfo = info;
  state.starter = loser; // the loser of a round opens the next one
  if (state.letters[loser] >= GHOST_LETTERS.length) {
    state.phase = 'matchOver';
    state.winner = winner;
    info.matchWinner = winner;
    if (winner === 'you') state.score += 250;
  } else {
    state.phase = 'roundOver';
  }
  return info;
}

// After a round ends, move on: the next round, unless the match is over.
export function advance(state) {
  if (state.phase === 'roundOver') startRound(state);
  return state.phase;
}

// The sentence the screen shows for a round's ending.
export function describeEnd(info) {
  const word = info.word ? info.word.toUpperCase() : null;
  switch (info.reason) {
    case 'finished':
      return info.loser === 'you'
        ? `You finished the word ${word}. The round is the Ghost's.`
        : `The Ghost finished the word ${word} — and loses the round.`;
    case 'challenge':
      return `No word begins with ${info.frag.toUpperCase()}—. Your challenge lands.`;
    case 'bluffed':
      return `The Ghost proves it: ${word} was there all along. Your challenge costs you the round.`;
    case 'proved':
      return `Proved: ${word}. The Ghost's challenge costs it the round.`;
    case 'unproven':
      return word
        ? `Time. ${word} would have proved it — the round is the Ghost's.`
        : `No word begins with ${info.frag.toUpperCase()}—. The Ghost's challenge lands.`;
    default:
      return 'The round ends.';
  }
}
