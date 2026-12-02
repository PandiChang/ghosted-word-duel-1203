// ai.js — how the Ghost plays, at three tempers.
//
// The Ghost thinks with trie.js's perfect solver, then its temper decides
// how much of that perfection it uses: Friendly blunders often and only
// sometimes spots a bluff, Sharp rarely slips, and Ruthless never does —
// and when almost no words are left it may call a challenge it cannot be
// sure of, betting the human cannot find the proof in time.

import { analyse, completions, proofWord } from './trie.js';

export const LEVELS = {
  friendly: { label: 'Friendly', blunder: 0.35, spot: 0.5, bluffAt: 0, bluffChance: 0 },
  sharp: { label: 'Sharp', blunder: 0.12, spot: 0.85, bluffAt: 1, bluffChance: 0.25 },
  ruthless: { label: 'Ruthless', blunder: 0, spot: 1, bluffAt: 2, bluffChance: 0.5 },
};

function pickPressuring(letters, fragment, minLen, rng) {
  // Among near-best letters (fewest words left for the opponent), pick one
  // at random so the Ghost does not play the same line every match.
  const scored = letters.map((ch) => ({ ch, left: completions(fragment + ch, minLen) }));
  const best = Math.min(...scored.map((s) => s.left));
  const near = scored.filter((s) => s.left <= best + 2).map((s) => s.ch);
  return near[Math.floor(rng() * near.length)];
}

// The letter the Ghost adds at this fragment. Never a letter that finishes
// a word while any other letter exists; a finished word only when cornered.
export function chooseLetter(fragment, minLen, levelKey, rng) {
  const level = LEVELS[levelKey];
  const { winning, safe, suicide } = analyse(fragment, minLen);
  const alive = [...winning, ...safe];
  if (alive.length === 0) {
    if (suicide.length > 0) return suicide[Math.floor(rng() * suicide.length)];
    return 'abcdefghijklmnopqrstuvwxyz'[Math.floor(rng() * 26)]; // bluffing into the void
  }
  if (winning.length > 0 && rng() >= level.blunder) {
    return pickPressuring(winning, fragment, minLen, rng);
  }
  if (rng() < level.blunder) {
    return alive[Math.floor(rng() * alive.length)]; // a human sort of mistake
  }
  return pickPressuring(alive, fragment, minLen, rng);
}

// True when the Ghost calls a challenge instead of adding a letter: it has
// spotted that no word grows out of the fragment (with its temper's
// eyesight), or it bluffs when the surviving words are few enough that the
// human may fail to prove one in time.
export function decideChallenge(fragment, minLen, levelKey, rng) {
  const level = LEVELS[levelKey];
  if (proofWord(fragment, minLen) === null) {
    return rng() < level.spot;
  }
  if (level.bluffAt > 0 && completions(fragment, minLen) <= level.bluffAt) {
    return rng() < level.bluffChance;
  }
  return false;
}
