[![make.fun competition](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![make.fun rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/PandiChang/ghosted-word-duel-1203/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard)
[![make.fun reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/PandiChang/ghosted-word-duel-1203/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# GHOSTED! — the word duel where finishing loses

Entry for the make.fun bounty [Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

You and the Ghost take turns adding **one letter** to a growing word fragment. Complete a word of 4+ letters and you **lose** the round and collect the next letter of G-H-O-S-T; collect all five and the match is gone. Think the fragment is a dead end? **Challenge**: if no word begins with it, the player who added the last letter loses instead. Challenged yourself, you have 20 seconds to type a real word the fragment grows into. Every 3rd round is a **haunt round**, where even a 3-letter word finishes you.

The twist is the tension: every letter you add is safe only while the fragment stays unfinished *and* believable — push too greedily and you complete the word; bluff into a dead end and a challenge ends you. A public counter shows how many words still begin with the fragment, so the noose visibly tightens.

## Play it

The game is the static site in `game/` — no build step, no network. Serve that folder with any static server and open `index.html`:

```bash
node serve.ts   # then open http://localhost:8080
```

Controls: click the letter keys or type on a physical keyboard. Three tempers of Ghost: Friendly (it blunders, and finishing letters are marked for you), Sharp, and Ruthless (it plays the dictionary perfectly and bluff-challenges when few words remain).

## How it is built

- `game/src/dictionary.js` — the word bank: the 9,502 commonest English words (3–13 letters, frequency order). Only common words, so every proof is a word a person knows.
- `game/src/trie.js` — the dictionary as a prefix tree, plus an exact solver: a fragment is winning when some letter leaves the opponent only losing replies, where completing a word loses at once.
- `game/src/ai.js` — the Ghost's three tempers on top of the solver: blunder rates, bluff-spotting, and pressure challenges.
- `game/src/game.js` — the match state machine (rounds, haunt rounds, challenges, proofs, scoring), with no screen and no clock in it.
- `game/src/render.js`, `game/src/input.js`, `game/src/sound.js`, `game/src/main.js` — painting, keys, synthesized sound (no audio files), and the conductor that owns the timers.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored house library in `vendor/` (copied unchanged from the kit, as the rules require).
- `screenshots/` — four real renders of the game (title + how-to, a duel mid-round, a challenge under the clock, the end screen), posed with the `?shot=` states listed in `shots.json`.

## License

MIT — see `LICENSE`. The vendored `vendor/makefun-game.ts` is make.fun's library, included under the bounty kit's terms.
