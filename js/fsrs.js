// A tiny FSRS-5 spaced-repetition scheduler (https://github.com/open-spaced-repetition) using the
// published default parameters, no optimiser. A card is { s, d, due, last, reps, lapses }:
// stability in days (≈ days until recall drops to 90%), difficulty 1–10, and times in ms.
// Grades: 1 = Again (forgot), 2 = Hard, 3 = Good, 4 = Easy.
window.FSRS = (() => {
  const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
    1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const DECAY = -0.5;
  const FACTOR = 19 / 81; // makes recall exactly 90% when the elapsed time equals the stability
  const RETENTION = 0.9; // aim to review when recall has dropped to 90%
  const DAY = 24 * 60 * 60 * 1000;

  const clampDifficulty = (d) => Math.min(10, Math.max(1, d));
  const initialDifficulty = (grade) => clampDifficulty(W[4] - Math.exp(W[5] * (grade - 1)) + 1);

  // Probability (0–1) of still remembering the word now.
  function retrievability(card, now = Date.now()) {
    const days = Math.max(0, now - card.last) / DAY;
    return Math.pow(1 + (FACTOR * days) / card.s, DECAY);
  }

  function nextDifficulty(d, grade) {
    const damped = d - W[6] * (grade - 3) * ((10 - d) / 9);
    return clampDifficulty(W[7] * initialDifficulty(4) + (1 - W[7]) * damped);
  }

  function nextStability(card, grade, elapsedDays, r) {
    if (elapsedDays < 1) return card.s * Math.exp(W[17] * (grade - 3 + W[18])); // same-day review
    if (grade === 1) {
      const forgot = W[11] * Math.pow(card.d, -W[12]) * (Math.pow(card.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
      return Math.min(forgot, card.s);
    }
    const hard = grade === 2 ? W[15] : 1;
    const easy = grade === 4 ? W[16] : 1;
    const growth = Math.exp(W[8]) * (11 - card.d) * Math.pow(card.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1);
    return card.s * (growth * hard * easy + 1);
  }

  const intervalDays = (s) => Math.max(1, Math.round((s / FACTOR) * (Math.pow(RETENTION, 1 / DECAY) - 1)));

  // Returns the card after answering with `grade`; pass null for a word seen for the first time.
  function review(card, grade, now = Date.now()) {
    const next = card
      ? {
          s: nextStability(card, grade, Math.max(0, now - card.last) / DAY, retrievability(card, now)),
          d: nextDifficulty(card.d, grade),
          reps: card.reps + 1,
          lapses: card.lapses + (grade === 1 ? 1 : 0),
        }
      : { s: W[grade - 1], d: initialDifficulty(grade), reps: 1, lapses: grade === 1 ? 1 : 0 };
    next.s = Math.max(0.1, next.s);
    next.last = now;
    next.due = now + intervalDays(next.s) * DAY;
    return next;
  }

  return { review, retrievability, DAY };
})();
