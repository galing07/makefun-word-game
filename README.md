# MORPH PATH

![Bounty](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)
![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/galing07/makefun-word-game/rank.svg)
![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/galing07/makefun-word-game/reward.svg)

Entry for the make.fun bounty [Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) by @erwin-rubiyanto.

## Concept

MORPH PATH is a ten-turn word trail. You start with a seed word, then choose one morph card per turn. Each card turns the current word into a new valid English word by changing one letter, swapping two letters, inserting a letter, or removing a letter.

Example path: `STONE → STORE → STORM → STORMS`.

## How to play

1. Press **Start game**.
2. Read the current word and its letter values.
3. Pick one of the three morph cards by clicking it or pressing `1`, `2`, or `3`.
4. Watch the feedback line: it names the exact change and the points earned.
5. After 10 turns, compare your score with the 150-point target and play again.

Press `R` during a run to restart the same seed.

## Scoring

- Base score: sum of the new word's letter values.
- Growth combo: if the new word is longer than the previous word, the combo grows and adds +8, then +16, then +24, and so on. A non-growing move resets the combo.
- Wild letter: on turns 3, 6, and 9, including the announced wild letter doubles that turn's score.
- Words cannot repeat. If a word has fewer than three legal morphs, a fresh-seed card starts a new branch.

Letter values: 1 for A E I L N O R S T U; 2 for D G; 3 for B C M P; 4 for F H V W Y; 5 for K; 8 for J X; 10 for Q Z.

## Originality

The twist is path-building under one-edit pressure: every move must be a real word, but the best move is not always the highest immediate score. Growing the word builds a combo, wild letters reward planning, and the no-repeat rule makes early choices shape the late game. The game generates its morph cards from an embedded word list by computing legal one-edit neighbors, so each run is a small route-planning puzzle rather than a fixed quiz.

## Files

- `game/index.html` — screens and controls.
- `game/styles.css` — visual presentation.
- `game/game.js` — morph engine, scoring, rendering, keyboard/mouse input, and screenshot states.
- `game/words.js` — embedded word list and seed words.
- `main.ts` — official hand-in program; copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — official dossier library from the bounty kit, copied unchanged.

Serve `game/` with any static file server and open `index.html` in desktop Chrome. No network access, build step, or external assets are required.
