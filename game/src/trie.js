// trie.js — the dictionary as a prefix tree, plus the solver the Ghost thinks with.
//
// The tree is built once from dictionary.js. Every node knows:
//   word      — a dictionary word ends exactly here
//   grow4/3   — how many dictionary words of 4+ / 3+ letters grow out of this
//               fragment (words strictly longer than the fragment itself)
//   prove4/3  — the commonest such word (the dictionary is frequency ordered,
//               so the first one found is the one a person would name)
// The solver plays Ghost perfectly on this tree: a position is a WIN for the
// player to move when some letter leads to a LOSE for the opponent, where
// completing a word loses on the spot and a fragment no word grows out of is
// a winning challenge for the player who spots it.

import { WORD_BLOBS } from './dictionary.js';

function newNode() {
  return { kids: new Map(), word: false, grow4: 0, grow3: 0, prove4: null, prove3: null };
}

const root = newNode();
let wordTotal = 0;

function insert(word) {
  let node = root;
  const path = [root];
  for (const ch of word) {
    if (!node.kids.has(ch)) node.kids.set(ch, newNode());
    node = node.kids.get(ch);
    path.push(node);
  }
  node.word = true;
  wordTotal += 1;
  // Every proper prefix of this word gains one word that grows out of it.
  for (let depth = 0; depth < path.length - 1; depth += 1) {
    const at = path[depth];
    if (word.length >= 3) {
      at.grow3 += 1;
      if (at.prove3 === null) at.prove3 = word;
    }
    if (word.length >= 4) {
      at.grow4 += 1;
      if (at.prove4 === null) at.prove4 = word;
    }
  }
}

for (const word of WORD_BLOBS.join(' ').split(' ')) {
  if (word) insert(word);
}

export function dictionarySize() {
  return wordTotal;
}

export function nodeFor(fragment) {
  let node = root;
  for (const ch of fragment) {
    node = node.kids.get(ch);
    if (!node) return null;
  }
  return node;
}

export function isWord(text) {
  const node = nodeFor(text);
  return node !== null && node.word;
}

export function isPrefix(fragment) {
  return nodeFor(fragment) !== null;
}

// How many scoring words still grow out of this fragment at this minimum
// word length (4 in a normal round, 3 in a haunt round).
export function completions(fragment, minLen) {
  const node = nodeFor(fragment);
  if (!node) return 0;
  return minLen <= 3 ? node.grow3 : node.grow4;
}

// The word that proves a fragment is alive: the commonest word it grows
// into, or the fragment itself when it already is a word. Null when the
// fragment is a dead end and a challenge against it would land.
export function proofWord(fragment, minLen) {
  const node = nodeFor(fragment);
  if (!node) return null;
  const grown = minLen <= 3 ? node.prove3 : node.prove4;
  if (grown !== null) return grown;
  return node.word ? fragment : null;
}

// A proof typed by a player counts when it is a dictionary word that begins
// with the fragment and either grows it into a scoring word or is the
// fragment itself, already a word.
export function isProof(fragment, text, minLen) {
  if (!text.startsWith(fragment)) return false;
  if (!isWord(text)) return false;
  if (text === fragment) return true;
  return text.length >= minLen && text.length > fragment.length;
}

// --- the solver -------------------------------------------------------------

const solveCache = new Map();

// 'WIN' or 'LOSE' for the player whose turn it is to add a letter (or to
// challenge) at this fragment, with both sides playing perfectly.
export function solve(fragment, minLen) {
  const key = `${minLen}:${fragment}`;
  const hit = solveCache.get(key);
  if (hit) return hit;
  let result;
  const node = nodeFor(fragment);
  if (!node || proofWord(fragment, minLen) === null) {
    result = 'WIN'; // challenge the last letter and take the round
  } else {
    result = 'LOSE';
    for (const [ch, child] of node.kids) {
      const finishes = child.word && fragment.length + 1 >= minLen;
      if (finishes) continue; // a letter that completes a word loses at once
      if (solve(fragment + ch, minLen) === 'LOSE') {
        result = 'WIN';
        break;
      }
    }
  }
  solveCache.set(key, result);
  return result;
}

// Every letter the player to move could add, sorted into the ones that win
// against perfect defence, the ones that merely stay alive, and the ones
// that finish a word and lose the round on the spot.
export function analyse(fragment, minLen) {
  const node = nodeFor(fragment);
  const winning = [];
  const safe = [];
  const suicide = [];
  if (node) {
    for (const [ch, child] of node.kids) {
      if (child.word && fragment.length + 1 >= minLen) suicide.push(ch);
      else if (solve(fragment + ch, minLen) === 'LOSE') winning.push(ch);
      else safe.push(ch);
    }
  }
  const pressure = (a, b) => completions(fragment + a, minLen) - completions(fragment + b, minLen);
  winning.sort(pressure);
  safe.sort(pressure);
  return { winning, safe, suicide };
}
