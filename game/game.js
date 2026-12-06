// MORPH PATH: a ten-turn word-morph game.
// Each turn offers legal one-edit morphs from the current word. The player
// chooses a path through real words, chasing letter value, growth combos,
// and wild-letter doubles before the tenth turn ends.
const LETTER_VALUES = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1, m: 3,
  n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8, y: 4, z: 10,
};
const MAX_TURNS = 10;
const TARGET_SCORE = 150;
const COMBO_STEP = 8;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
const WORD_SET = new Set((window.MORPH_WORDS || []).filter((word) => /^[a-z]{3,8}$/.test(word)));
const SEED_WORDS = (window.MORPH_SEED_WORDS || []).filter((word) => WORD_SET.has(word));

function createSeededRandom(seed) {
  let state = (Number(seed) || 1) >>> 0;
  return function nextRandom() {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRandom(items, random) {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function scoreWord(word) {
  return word.split("").reduce((total, letter) => total + (LETTER_VALUES[letter] || 0), 0);
}

function findOneEditNeighbors(currentWord, usedWords) {
  const movesByWord = new Map();
  const addMove = (word, type, description) => {
    if (word === currentWord || usedWords.has(word) || !WORD_SET.has(word) || movesByWord.has(word)) return;
    movesByWord.set(word, { word, type, description });
  };

  for (let index = 0; index < currentWord.length; index += 1) {
    for (const letter of ALPHABET) {
      if (letter === currentWord[index]) continue;
      const word = currentWord.slice(0, index) + letter + currentWord.slice(index + 1);
      addMove(word, "change", `Change ${currentWord[index].toUpperCase()} to ${letter.toUpperCase()}`);
    }
  }

  for (let first = 0; first < currentWord.length; first += 1) {
    for (let second = first + 1; second < currentWord.length; second += 1) {
      if (currentWord[first] === currentWord[second]) continue;
      const letters = currentWord.split("");
      [letters[first], letters[second]] = [letters[second], letters[first]];
      addMove(letters.join(""), "swap", `Swap ${currentWord[first].toUpperCase()} and ${currentWord[second].toUpperCase()}`);
    }
  }

  if (currentWord.length < 8) {
    for (let index = 0; index <= currentWord.length; index += 1) {
      for (const letter of ALPHABET) {
        const word = currentWord.slice(0, index) + letter + currentWord.slice(index);
        addMove(word, "insert", `Insert ${letter.toUpperCase()}`);
      }
    }
  }

  if (currentWord.length > 3) {
    for (let index = 0; index < currentWord.length; index += 1) {
      const word = currentWord.slice(0, index) + currentWord.slice(index + 1);
      addMove(word, "remove", `Remove ${currentWord[index].toUpperCase()}`);
    }
  }

  return [...movesByWord.values()];
}

function calculateTurnScore(state, move) {
  const base = scoreWord(move.word);
  const grows = move.type !== "fresh" && move.word.length > state.currentWord.length;
  const nextStreak = grows ? state.growthStreak + 1 : 0;
  const comboBonus = grows ? nextStreak * COMBO_STEP : 0;
  const wildApplied = Boolean(state.wildLetter && move.word.includes(state.wildLetter));
  const subtotal = base + comboBonus;
  return {
    base,
    comboBonus,
    wildApplied,
    wildMultiplier: wildApplied ? 2 : 1,
    subtotal,
    total: subtotal * (wildApplied ? 2 : 1),
    nextStreak,
    grows,
  };
}

function chooseWildLetter(state, neighbors) {
  const lettersInNeighbors = [...new Set(neighbors.flatMap((move) => move.word.split("")))];
  const freshLetters = lettersInNeighbors.filter((letter) => !state.currentWord.includes(letter));
  const pool = freshLetters.length > 0 ? freshLetters : lettersInNeighbors;
  if (pool.length === 0) return ALPHABET[Math.floor(state.rng() * ALPHABET.length)];
  return pool[Math.floor(state.rng() * pool.length)];
}

function chooseFreshSeed(state) {
  const candidates = SEED_WORDS.filter((word) => {
    if (state.used.has(word)) return false;
    const usedWithCandidate = new Set(state.used);
    usedWithCandidate.add(word);
    return findOneEditNeighbors(word, usedWithCandidate).length >= 3;
  });
  const pool = candidates.length > 0 ? candidates : SEED_WORDS.filter((word) => !state.used.has(word));
  if (pool.length === 0) return null;
  return pool[Math.floor(state.rng() * pool.length)];
}

function countFutureNeighbors(state, move) {
  const usedWithMove = new Set(state.used);
  usedWithMove.add(move.word);
  return findOneEditNeighbors(move.word, usedWithMove).length;
}

function chooseMorphCards(state, neighbors) {
  const scored = neighbors.map((move) => {
    const score = calculateTurnScore(state, move);
    const futureCount = countFutureNeighbors(state, move);
    return { ...move, score, futureCount, rank: score.total + Math.min(futureCount, 6) };
  });
  const shuffled = shuffleWithRandom(scored, state.rng);
  shuffled.sort((a, b) => b.rank - a.rank || b.score.total - a.score.total || b.score.base - a.score.base || a.word.localeCompare(b.word));

  const picked = [];
  const pick = (move) => {
    if (move && !picked.some((card) => card.word === move.word)) picked.push(move);
  };

  pick(shuffled[0]);
  if (state.wildLetter) pick(shuffled.find((move) => move.score.wildApplied));
  for (const move of shuffled) {
    if (picked.length >= 3) break;
    if (!picked.some((card) => card.type === move.type)) pick(move);
  }
  for (const move of shuffled) {
    if (picked.length >= 3) break;
    pick(move);
  }

  const cards = picked.slice(0, 3);
  if (neighbors.length < 3) {
    const freshWord = chooseFreshSeed(state);
    if (freshWord) {
      const freshMove = { word: freshWord, type: "fresh", description: "Fresh seed: start a new branch" };
      cards.push({ ...freshMove, score: calculateTurnScore(state, freshMove) });
    }
  }
  return cards;
}

function prepareTurn(state) {
  const neighbors = findOneEditNeighbors(state.currentWord, state.used);
  state.wildLetter = state.turn % 3 === 0 ? chooseWildLetter(state, neighbors) : null;
  state.cards = chooseMorphCards(state, neighbors);
  if (state.cards.length === 0) {
    const freshWord = chooseFreshSeed(state);
    if (freshWord) {
      const freshMove = { word: freshWord, type: "fresh", description: "Fresh seed: start a new branch" };
      state.cards = [{ ...freshMove, score: calculateTurnScore(state, freshMove) }];
    }
  }
  return state;
}

function chooseInitialSeed(random) {
  const candidates = SEED_WORDS.filter((word) => findOneEditNeighbors(word, new Set([word])).length >= 4);
  const pool = candidates.length > 0 ? candidates : SEED_WORDS;
  return pool[Math.floor(random() * pool.length)];
}

function createGameState(seed) {
  const numericSeed = Number(seed) || 1;
  const rng = createSeededRandom(numericSeed);
  const seedWord = chooseInitialSeed(rng);
  const state = {
    seed: numericSeed,
    rng,
    turn: 1,
    maxTurns: MAX_TURNS,
    target: TARGET_SCORE,
    score: 0,
    currentWord: seedWord,
    seedWord,
    path: [seedWord],
    used: new Set([seedWord]),
    growthStreak: 0,
    wildLetter: null,
    cards: [],
    feedback: "Choose a morph card to begin your path.",
    lastMove: null,
    history: [],
    finished: false,
    won: false,
  };
  return prepareTurn(state);
}

function describeScoreBreakdown(breakdown) {
  const parts = [`letters ${breakdown.base}`];
  if (breakdown.comboBonus > 0) parts.push(`growth combo +${breakdown.comboBonus}`);
  if (breakdown.wildApplied) parts.push("wild letter ×2");
  return parts.join(" · ");
}

function applyMorphChoice(state, cardIndex) {
  const card = state.cards[cardIndex];
  if (!card || state.finished) return state;

  const from = state.currentWord;
  const to = card.word;
  const breakdown = card.score;
  state.score += breakdown.total;
  state.used.add(to);
  state.path.push(to);
  state.currentWord = to;
  state.growthStreak = breakdown.nextStreak;
  state.lastMove = { turn: state.turn, from, to, description: card.description, breakdown };
  state.history.push(state.lastMove);
  state.feedback = `${from.toUpperCase()} → ${to.toUpperCase()}: ${card.description}. +${breakdown.total} points (${describeScoreBreakdown(breakdown)}).`;

  if (state.turn >= MAX_TURNS) {
    state.finished = true;
    state.won = state.score >= TARGET_SCORE;
    state.cards = [];
    state.wildLetter = null;
    state.feedback = state.won
      ? `Path complete: ${state.score} points. You reached the ${TARGET_SCORE}-point target.`
      : `Path complete: ${state.score} points. The target was ${TARGET_SCORE}; try a bolder route.`;
  } else {
    state.turn += 1;
    prepareTurn(state);
  }
  return state;
}

function chooseGreedyCardIndex(state) {
  let bestIndex = 0;
  for (let index = 1; index < state.cards.length; index += 1) {
    if (state.cards[index].score.total > state.cards[bestIndex].score.total) bestIndex = index;
  }
  return bestIndex;
}

function choosePathwiseCardIndex(state) {
  let bestIndex = 0;
  let bestValue = -Infinity;
  state.cards.forEach((card, index) => {
    const futureCount = card.type === "fresh" ? 0 : countFutureNeighbors(state, card);
    const value = card.score.total * 2 + Math.min(futureCount, 6) * 2 - (card.type === "fresh" ? 25 : 0);
    if (value > bestValue) {
      bestValue = value;
      bestIndex = index;
    }
  });
  return bestIndex;
}

function simulateGameState(seed, strategy = "greedy") {
  const state = createGameState(seed);
  while (!state.finished) {
    const index = strategy === "first" ? 0 : strategy === "pathwise" ? choosePathwiseCardIndex(state) : chooseGreedyCardIndex(state);
    applyMorphChoice(state, index);
  }
  return state;
}

function summarizeGameState(state) {
  return {
    seed: state.seed,
    seedWord: state.seedWord,
    score: state.score,
    won: state.won,
    turns: state.history.length,
    finalWord: state.currentWord,
    path: state.path.slice(),
  };
}

function setupScreenshotState(shot, seed) {
  if (shot === "play") {
    const state = createGameState(seed);
    while (!state.finished && state.turn < 3) applyMorphChoice(state, choosePathwiseCardIndex(state));
    return state;
  }
  if (shot === "end") return simulateGameState(seed, "pathwise");
  return null;
}

window.MorphPath = {
  LETTER_VALUES,
  MAX_TURNS,
  TARGET_SCORE,
  COMBO_STEP,
  WORD_SET,
  SEED_WORDS,
  createSeededRandom,
  scoreWord,
  findOneEditNeighbors,
  calculateTurnScore,
  countFutureNeighbors,
  prepareTurn,
  createGameState,
  applyMorphChoice,
  chooseGreedyCardIndex,
  choosePathwiseCardIndex,
  simulateGameState,
  summarizeGameState,
  setupScreenshotState,
};

function changedLetterIndexes(state) {
  const changed = new Set();
  if (!state.lastMove || state.lastMove.to !== state.currentWord) return changed;
  const from = state.lastMove.from;
  const to = state.lastMove.to;
  if (from.length === to.length) {
    for (let index = 0; index < to.length; index += 1) {
      if (from[index] !== to[index]) changed.add(index);
    }
  } else if (to.length === from.length + 1) {
    let index = 0;
    while (index < from.length && from[index] === to[index]) index += 1;
    changed.add(index);
  }
  return changed;
}

function makeLetterTile(letter, options = {}) {
  const tile = document.createElement("span");
  tile.className = `letter-tile${options.changed ? " changed" : ""}${options.wild ? " wild" : ""}`;
  const letterSpan = document.createElement("span");
  letterSpan.className = "tile-letter";
  letterSpan.textContent = letter.toUpperCase();
  const valueSpan = document.createElement("span");
  valueSpan.className = "tile-value";
  valueSpan.textContent = LETTER_VALUES[letter] || 0;
  tile.append(letterSpan, valueSpan);
  return tile;
}

function renderWordTiles(container, word, state) {
  container.textContent = "";
  const changed = state ? changedLetterIndexes(state) : new Set();
  word.split("").forEach((letter, index) => {
    container.append(makeLetterTile(letter, {
      changed: changed.has(index),
      wild: Boolean(state && state.wildLetter === letter),
    }));
  });
}

function renderPathTrail(container, path) {
  container.textContent = "";
  path.forEach((word, index) => {
    const chip = document.createElement("span");
    chip.className = "path-chip";
    chip.textContent = word.toUpperCase();
    container.append(chip);
    if (index < path.length - 1) {
      const arrow = document.createElement("span");
      arrow.className = "path-arrow";
      arrow.textContent = "→";
      container.append(arrow);
    }
  });
}

function bootMorphPathGame() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get("shot");
  const seedParam = Number(params.get("seed")) || 1;
  const screens = {
    start: document.getElementById("startScreen"),
    play: document.getElementById("playScreen"),
    end: document.getElementById("endScreen"),
  };
  const elements = {
    startButton: document.getElementById("startButton"),
    restartButton: document.getElementById("restartButton"),
    playAgainButton: document.getElementById("playAgainButton"),
    backToStartButton: document.getElementById("backToStartButton"),
    turnValue: document.getElementById("turnValue"),
    scoreValue: document.getElementById("scoreValue"),
    targetValue: document.getElementById("targetValue"),
    streakValue: document.getElementById("streakValue"),
    wildBanner: document.getElementById("wildBanner"),
    currentWord: document.getElementById("currentWord"),
    feedbackLine: document.getElementById("feedbackLine"),
    morphCards: document.getElementById("morphCards"),
    pathTrail: document.getElementById("pathTrail"),
    endTitle: document.getElementById("endTitle"),
    endMessage: document.getElementById("endMessage"),
    finalScore: document.getElementById("finalScore"),
    finalPath: document.getElementById("finalPath"),
    finalHistory: document.getElementById("finalHistory"),
  };
  let state = null;
  let activeSeed = seedParam;

  function showScreen(name) {
    for (const [screenName, element] of Object.entries(screens)) {
      element.classList.toggle("hidden", screenName !== name);
    }
  }

  function renderCards() {
    elements.morphCards.textContent = "";
    state.cards.forEach((card, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `morph-card ${card.type}${card.score.wildApplied ? " wild-card" : ""}`;
      button.setAttribute("aria-label", `Card ${index + 1}: ${card.description}, new word ${card.word}, ${card.score.total} points`);

      const top = document.createElement("span");
      top.className = "card-top";
      const key = document.createElement("span");
      key.className = "card-key";
      key.textContent = index + 1;
      const type = document.createElement("span");
      type.className = "card-type";
      type.textContent = card.type === "fresh" ? "FRESH SEED" : card.type.toUpperCase();
      top.append(key, type);

      const word = document.createElement("span");
      word.className = "card-word";
      card.word.split("").forEach((letter) => word.append(makeLetterTile(letter, { wild: state.wildLetter === letter })));

      const description = document.createElement("span");
      description.className = "card-description";
      description.textContent = `${state.currentWord.toUpperCase()} → ${card.word.toUpperCase()} · ${card.description}`;

      const score = document.createElement("span");
      score.className = "card-score";
      score.textContent = `+${card.score.total} pts · ${describeScoreBreakdown(card.score)}`;

      button.append(top, word, description, score);
      button.addEventListener("click", () => chooseCard(index));
      elements.morphCards.append(button);
    });
  }

  function renderPlay() {
    elements.turnValue.textContent = `${state.turn} / ${MAX_TURNS}`;
    elements.scoreValue.textContent = state.score;
    elements.targetValue.textContent = TARGET_SCORE;
    elements.streakValue.textContent = state.growthStreak > 0 ? `×${state.growthStreak} growth` : "—";
    elements.wildBanner.classList.toggle("hidden", !state.wildLetter);
    if (state.wildLetter) {
      elements.wildBanner.textContent = `Wild letter: ${state.wildLetter.toUpperCase()} — include it to double this turn.`;
    }
    renderWordTiles(elements.currentWord, state.currentWord, state);
    elements.feedbackLine.textContent = state.feedback;
    renderCards();
    renderPathTrail(elements.pathTrail, state.path);
  }

  function renderEnd() {
    elements.endTitle.textContent = state.won ? "Path complete — you win" : "Path complete";
    elements.endMessage.textContent = state.won
      ? `Your word path reached ${state.score} points and cleared the ${TARGET_SCORE}-point target.`
      : `Your word path reached ${state.score} points. The target was ${TARGET_SCORE}; grow longer words and chase wild letters.`;
    elements.finalScore.textContent = state.score;
    renderPathTrail(elements.finalPath, state.path);
    elements.finalHistory.textContent = "";
    state.history.forEach((move) => {
      const item = document.createElement("li");
      item.textContent = `Turn ${move.turn}: ${move.from.toUpperCase()} → ${move.to.toUpperCase()} · ${move.description} · +${move.breakdown.total}`;
      elements.finalHistory.append(item);
    });
  }

  function chooseCard(index) {
    if (!state || state.finished) return;
    applyMorphChoice(state, index);
    if (state.finished) {
      renderEnd();
      showScreen("end");
    } else {
      renderPlay();
    }
  }

  function startGame(seed) {
    activeSeed = seed;
    state = createGameState(seed);
    renderPlay();
    showScreen("play");
  }

  elements.startButton.addEventListener("click", () => startGame(seedParam));
  elements.restartButton.addEventListener("click", () => startGame(activeSeed));
  elements.playAgainButton.addEventListener("click", () => startGame(activeSeed + 1));
  elements.backToStartButton.addEventListener("click", () => showScreen("start"));

  document.addEventListener("keydown", (event) => {
    if (!screens.play.classList.contains("hidden") && ["1", "2", "3"].includes(event.key)) {
      chooseCard(Number(event.key) - 1);
    } else if (!screens.play.classList.contains("hidden") && event.key.toLowerCase() === "r") {
      startGame(activeSeed);
    } else if (!screens.start.classList.contains("hidden") && (event.key === "Enter" || event.key === " ")) {
      startGame(seedParam);
    } else if (!screens.end.classList.contains("hidden") && (event.key === "Enter" || event.key === " ")) {
      startGame(activeSeed + 1);
    }
  });

  if (shot === "play" || shot === "end") {
    state = setupScreenshotState(shot, seedParam);
    activeSeed = seedParam;
    if (shot === "play") {
      renderPlay();
      showScreen("play");
    } else {
      renderEnd();
      showScreen("end");
    }
  } else {
    showScreen("start");
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootMorphPathGame);
  else bootMorphPathGame();
}
