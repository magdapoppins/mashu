// Mashu's Diary: renders the pages, the word card, the ink game and the notebook.
(() => {
  const VOCAB = window.VOCAB;
  const ENTRIES = window.ENTRIES;
  const STORAGE_KEY = "mashu-diary-v1";
  const TOKEN = /\[([^\]]+)\]/g;

  // ---------- Story analysis ----------

  const tokensIn = (text) => [...text.matchAll(TOKEN)].map((m) => m[1]);
  const plain = (text) => text.replace(TOKEN, "$1");

  // Page index where each word first appears.
  const firstSeen = {};
  ENTRIES.forEach((entry, i) => {
    [...entry.paragraphs, entry.sentence.zh].flatMap(tokensIn).forEach((w) => {
      if (!VOCAB[w]) console.warn(`[mashu] "${w}" on page ${entry.id} is missing from vocab.js`);
      if (!(w in firstSeen)) firstSeen[w] = i;
    });
  });
  const learnable = Object.keys(firstSeen).filter((w) => VOCAB[w] && !VOCAB[w].name);

  // ---------- State (saved in this browser only) ----------

  // The diary is an open book: any page can be read in any order. `finished` marks pages whose
  // ink game is done; `practised` holds words typed correctly at least once (the HSK goal);
  // `srs` holds each practised word's review schedule (see js/fsrs.js); `written` holds characters
  // drawn correctly in writing practice. `version` lets releases migrate older saves and backups.
  const SAVE_VERSION = 3;
  const defaults = () => ({ version: SAVE_VERSION, page: 0, finished: [], collected: [], practised: [], srs: {}, written: [], pinyin: "auto" });
  const state = load();
  scheduleUnscheduled();

  function load() {
    try {
      return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
    } catch {
      return defaults();
    }
  }

  // Keeps only well-formed fields, so an old save or a hand-edited backup file can't break the app.
  function sanitize(data) {
    const clean = defaults();
    if (!data || typeof data !== "object") return clean;
    const words = (list) => (Array.isArray(list) ? [...new Set(list.filter((w) => typeof w === "string" && VOCAB[w]))] : []);
    if (Number.isInteger(data.page) && data.page >= 0) clean.page = Math.min(data.page, ENTRIES.length - 1);
    if (Array.isArray(data.finished)) {
      clean.finished = [...new Set(data.finished.filter((n) => Number.isInteger(n) && n >= 0 && n < ENTRIES.length))];
    }
    clean.collected = words(data.collected);
    clean.practised = words(data.practised);
    const isCard = (c) => c && ["s", "d", "due", "last", "reps", "lapses"].every((k) => Number.isFinite(c[k])) && c.s > 0;
    if (data.srs && typeof data.srs === "object") {
      for (const [w, card] of Object.entries(data.srs)) if (VOCAB[w] && isCard(card)) clean.srs[w] = card;
    }
    if (Array.isArray(data.written)) clean.written = [...new Set(data.written.filter((c) => typeof c === "string" && /^[\u4e00-\u9fff]$/.test(c)))];
    if (["auto", "always", "off"].includes(data.pinyin)) clean.pinyin = data.pinyin;
    return clean;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be unavailable (private mode); progress just won't persist.
    }
  }

  const isCollected = (w) => state.collected.includes(w);

  // Words practised before reviews existed (saves older than version 3) get a schedule,
  // spread over the next week so they don't all come due on the same day.
  function scheduleUnscheduled() {
    const now = Date.now();
    const waiting = state.practised.filter((w) => !state.srs[w]);
    waiting.forEach((w, n) => {
      const card = FSRS.review(null, 3, now);
      state.srs[w] = { ...card, due: now + (1 + (n % 7)) * FSRS.DAY };
    });
    if (waiting.length) save();
  }

  // ---------- Small helpers ----------

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const canSpeak = "speechSynthesis" in window;
  if (!canSpeak) document.body.classList.add("no-speech");

  // Only Mandarin voices that run on the device. Online voices (like Chrome's "Google 普通话")
  // would send the text to Google or Microsoft, and zh-HK voices speak Cantonese. Without a
  // suitable voice the 🔊 buttons are hidden rather than falling back to the browser's choice.
  let voice = null;
  function pickVoice() {
    const local = speechSynthesis.getVoices().filter((v) => v.localService);
    const byLang = (pattern) => local.find((v) => pattern.test(v.lang));
    voice = byLang(/^zh[-_]CN/i) || byLang(/^cmn/i) || byLang(/^zh[-_]TW/i) || null;
    document.body.classList.toggle("no-speech", !voice);
  }
  if (canSpeak) {
    pickVoice();
    speechSynthesis.addEventListener("voiceschanged", pickVoice); // Chrome loads voices late
  }

  function speak(text) {
    if (!voice) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.8;
    speechSynthesis.speak(utterance);
  }

  // ---------- Text rendering ----------

  function wordButton(w, pageIndex) {
    const btn = el("button", "word");
    btn.type = "button";
    btn.lang = "zh-CN";
    btn.dataset.word = w;
    btn.classList.toggle("new", firstSeen[w] === pageIndex && !VOCAB[w]?.name);
    btn.classList.toggle("collected", isCollected(w));
    const ruby = el("ruby", null, w);
    ruby.append(el("rt", null, VOCAB[w]?.py ?? ""));
    btn.append(ruby);
    return btn;
  }

  function smudge(source) {
    const blot = el("span", "smudge", plain(source));
    blot.setAttribute("aria-label", "smudged words");
    return blot;
  }

  // A small "EN" button that reveals the English meaning of a Chinese sentence.
  function translationToggle(en) {
    const wrap = el("span", "tr");
    const btn = el("button", "tr-btn", "EN");
    btn.type = "button";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "Show the English meaning");
    const text = el("span", "tr-text", en);
    text.hidden = true;
    btn.addEventListener("click", () => {
      text.hidden = !text.hidden;
      btn.setAttribute("aria-expanded", String(!text.hidden));
    });
    wrap.append(btn, text);
    return wrap;
  }

  // Turns "[我] am a [猫]." into text plus tappable words, and "{…}" into a translation
  // button. Every occurrence of `hidden` (a raw snippet like "[猫]" or "[我][很][冷]")
  // becomes an ink blot instead.
  function renderText(text, pageIndex, hidden) {
    const frag = document.createDocumentFragment();
    if (hidden) {
      text.split(hidden).forEach((part, n) => {
        if (n > 0) frag.append(smudge(hidden));
        frag.append(renderText(part, pageIndex));
      });
      return frag;
    }
    text.split(/\{([^}]+)\}/).forEach((part, n) => {
      if (n % 2 === 1) return frag.append(translationToggle(part));
      let last = 0;
      for (const m of part.matchAll(TOKEN)) {
        frag.append(part.slice(last, m.index), wordButton(m[1], pageIndex));
        last = m.index + m[0].length;
      }
      frag.append(part.slice(last));
    });
    return frag;
  }

  // ---------- Views ----------

  const app = document.getElementById("app");
  let view = "diary";

  function render() {
    document.body.dataset.pinyin = state.pinyin;
    document.getElementById("pinyin").value = state.pinyin;
    updateBadges();
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === view));
    const views = { diary: () => renderPage(state.page), review: renderReview, notebook: renderNotebook };
    app.replaceChildren(views[view]());
  }

  function goTo(i) {
    state.page = i;
    save();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderPage(i) {
    const entry = ENTRIES[i];
    const page = el("article", "page");

    const head = el("header", "page-head");
    const day = el("span", "day", entry.day);
    day.lang = "zh-CN";
    head.append(el("span", "week", `Week ${entry.week}`), day, el("span", "day-en", entry.dayEn));
    page.append(head, el("h2", "page-title", entry.title));
    const fresh = renderNewWords(i);
    if (fresh) page.append(fresh);

    entry.paragraphs.forEach((text) => {
      const p = el("p", "story");
      p.append(renderText(text, i));
      page.append(p);
    });

    page.append(renderSentence(entry, i), renderInkGame(i), renderPager(i));
    return page;
  }

  // ---------- HSK levels ----------

  // Levels follow the new HSK (HSK 3.0, 2026 syllabus). 3 means "HSK 3 and above"; 0 = fun bonus word.
  const levelOf = (w) => VOCAB[w]?.hsk ?? 0;
  const LEVEL_LABEL = { 1: "HSK 1", 2: "HSK 2", 3: "HSK 3+", 0: "Bonus" };

  // "New today: 3 HSK 1 · 4 HSK 2 · 1 bonus", so each page shows what it adds towards the goal.
  function renderNewWords(i) {
    const fresh = learnable.filter((w) => firstSeen[w] === i);
    if (fresh.length === 0) return null;
    const line = el("p", "new-words");
    line.append(el("span", "new-words-label", "New today:"));
    for (const level of [1, 2, 3, 0]) {
      const n = fresh.filter((w) => levelOf(w) === level).length;
      if (n) line.append(el("span", `level-tag level-${level}`, `${n} ${LEVEL_LABEL[level]}`));
    }
    return line;
  }

  function renderSentence(entry, i) {
    const box = el("section", "sentence");
    box.append(el("h3", null, "Mashu's sentence of the day"));

    const line = el("p", "sentence-zh");
    line.append(renderText(entry.sentence.zh, i));
    const listen = el("button", "icon-btn speak-only", "🔊");
    listen.type = "button";
    listen.setAttribute("aria-label", "Listen to the sentence");
    listen.addEventListener("click", () => speak(plain(entry.sentence.zh)));
    line.append(listen);

    const reveal = el("details", "sentence-en");
    reveal.append(el("summary", null, "What does it mean?"), el("p", null, entry.sentence.en));
    box.append(line, reveal);
    return box;
  }

  // ---------- Ink game: type what's hidden under the ink blots ----------
  // A page's `practice` (see entries.js) says how many of each kind of question to ask:
  // single words, phrases (2–5 words), lines (whole story sentences with a {translation}),
  // and the sentence of the day. Pages get harder as the diary goes on.

  const PRACTICE = {
    words: { words: 5, phrases: 0, lines: 0, daily: false },
    phrases: { words: 2, phrases: 3, lines: 0, daily: false },
    sentence: { words: 2, phrases: 2, lines: 0, daily: true },
    sentences: { words: 1, phrases: 2, lines: 2, daily: true },
    story: { words: 0, phrases: 1, lines: 4, daily: true },
  };
  const CONTEXT_CHARS = 70;
  const PUNCTUATION = /[\s，。！？、：“”…,.!?:;"']/g;
  // A fully Chinese sentence followed by its English meaning: “[我][很][冷]！”{I'm cold!}
  const LINE = /((?:\[[^\]]+\][，、。！？]?)+)”?\{([^}]+)\}/g;

  // Splits a paragraph after sentence-ending punctuation, but never inside a {translation},
  // whose own spaces are swapped for a placeholder while splitting.
  const KEEP = "\u0001";
  function splitSentences(paragraph) {
    return paragraph
      .replace(/\{[^}]+\}/g, (t) => t.replace(/\s/g, KEEP))
      .split(/(?<=[.!?。！？}])\s+/)
      .map((s) => s.replaceAll(KEEP, " "));
  }

  // The sentence containing `source`, plus up to two sentences before it (and one after)
  // until there's enough story around the blot to guess it.
  function contextFor(entry, source) {
    const sentences = entry.paragraphs.flatMap(splitSentences);
    const at = sentences.findIndex((s) => s.includes(source));
    if (at === -1) return { before: [], target: entry.sentence.zh, after: [], translation: entry.sentence.en };

    const length = (from, to) => sentences.slice(from, to).map(plain).join(" ").length;
    let start = at;
    let end = at + 1;
    while (start > 0 && at - start < 2 && length(start, end) < CONTEXT_CHARS) start--;
    if (end < sentences.length && length(start, end) < CONTEXT_CHARS) end++;
    return { before: sentences.slice(start, at), target: sentences[at], after: sentences.slice(at + 1, end) };
  }

  ENTRIES.forEach((entry) => {
    if (entry.practice && !PRACTICE[entry.practice]) {
      console.warn(`[mashu] page ${entry.id} has unknown practice "${entry.practice}"; using "words"`);
    }
  });
  const planFor = (entry) => PRACTICE[entry.practice] ?? PRACTICE.words;

  // Words missing from vocab.js only get a console warning, so keep them out of questions.
  const allKnown = (source) => tokensIn(source).every((w) => VOCAB[w]);

  // Shuffled, but with snippets containing one of the page's new words first.
  function preferNew(list, i, sourceOf = (x) => x) {
    const hasNew = (x) => tokensIn(sourceOf(x)).some((w) => firstSeen[w] === i && learnable.includes(w));
    return [...shuffle(list.filter(hasNew)), ...shuffle(list.filter((x) => !hasNew(x)))];
  }

  // When the sentence of the day gets its own question, don't ask it twice.
  const isDaily = (entry, source) => planFor(entry).daily && tokensIn(source).join() === tokensIn(entry.sentence.zh).join();

  // Runs of 2–5 words written together as Chinese, e.g. "[我][很][冷]" (words spaced out
  // inside English aren't real phrases).
  function phrasesIn(entry, i) {
    const runs = [...new Set(entry.paragraphs.flatMap((p) => p.match(/(?:\[[^\]]+\]){2,}/g) || []))]
      .filter((run) => {
        const tokens = tokensIn(run);
        return tokens.length <= 5 && allKnown(run) && !isDaily(entry, run) && tokens.some((w) => learnable.includes(w));
      });
    return preferNew(runs, i);
  }

  // Whole Chinese sentences (3+ words) that come with an English {translation}.
  function linesIn(entry, i) {
    const lines = entry.paragraphs.flatMap((p) => [...p.matchAll(LINE)])
      .map((m) => ({ source: m[1], translation: m[2] }))
      .filter(({ source }) => tokensIn(source).length >= 3 && allKnown(source) && !isDaily(entry, source));
    return preferNew(lines, i, (line) => line.source);
  }

  const question = (kind, source, context) => ({ kind, source, tokens: tokensIn(source), context });

  function buildQuiz(i) {
    const entry = ENTRIES[i];
    const plan = planFor(entry);

    // Hardest kinds first; slots a page can't fill fall through to the next easier kind.
    const lines = linesIn(entry, i).slice(0, plan.lines)
      .map(({ source, translation }) => question("line", source, { ...contextFor(entry, source), translation }));

    const phraseSlots = plan.phrases + plan.lines - lines.length;
    const phrases = phrasesIn(entry, i)
      .filter((run) => !lines.some((q) => q.source.includes(run)))
      .slice(0, phraseSlots)
      .map((run) => question("phrase", run, contextFor(entry, run)));

    const covered = new Set([...lines, ...phrases].flatMap((q) => q.tokens));
    const wordSlots = plan.words + phraseSlots - phrases.length;
    const words = shuffle(learnable.filter((w) => firstSeen[w] === i && !covered.has(w))).slice(0, wordSlots)
      .map((w) => question("word", `[${w}]`, contextFor(entry, `[${w}]`)));

    const daily = plan.daily && allKnown(entry.sentence.zh)
      ? [question("daily", entry.sentence.zh, { before: [], target: entry.sentence.zh, after: [], translation: entry.sentence.en })]
      : [];

    return [...words, ...phrases, ...lines, ...daily];
  }

  // The answer's words plus a couple of others, shuffled so the order isn't given away.
  function bankFor(q, i) {
    const others = shuffle(learnable.filter((w) => firstSeen[w] <= i && !q.tokens.includes(w)))
      .slice(0, q.kind === "word" ? 2 : 1);
    let bank = shuffle([...q.tokens, ...others]);
    for (let tries = 0; tries < 5 && q.tokens.length > 1 && inOrder(bank, q.tokens); tries++) bank = shuffle(bank);
    return bank;
  }
  const inOrder = (bank, tokens) => bank.filter((w) => tokens.includes(w)).join() === tokens.join();

  // A typed answer counts if it's the characters, or their pinyin ignoring tones, spaces and case.
  const toLetters = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/v/g, "u").replace(/[^a-z]/g, "");

  function answerMatches(answer, tokens) {
    if (answer.replace(PUNCTUATION, "") === tokens.join("")) return "hanzi";
    const letters = toLetters(answer);
    return letters && letters === tokens.map((w) => toLetters(VOCAB[w].py)).join("") ? "pinyin" : null;
  }

  // The characters at the start of a typed answer that are already correct.
  function rightSoFar(answer, tokens) {
    const typed = answer.replace(PUNCTUATION, "");
    const goal = tokens.join("");
    let n = 0;
    while (n < typed.length && typed[n] === goal[n]) n++;
    return goal.slice(0, n);
  }

  function renderContext(q, i) {
    const line = el("p", "ink-line");
    const part = (text, className) => {
      const span = el("span", className);
      span.append(renderText(text, i, q.source));
      return span;
    };
    q.context.before.forEach((s) => line.append(part(s, "ink-context"), " "));
    line.append(part(q.context.target, "ink-target"));
    q.context.after.forEach((s) => line.append(" ", part(s, "ink-context")));
    return line;
  }

  function renderInkGame(i) {
    const box = el("section", "ink");
    const questions = buildQuiz(i);

    // Nothing to ask (e.g. a review page with no new words): count the page as done.
    // The pager is rendered after this, so its ✓ is already up to date.
    if (questions.length === 0) {
      markFinished(i);
      box.append(el("h3", null, "No ink today"), el("p", "ink-done", "Mashu kept her paws clean. On to the next page! 🐾"));
      return box;
    }

    box.append(el("h3", null, "Oh no, Mashu walked through the ink!"));
    const keyboardTip = "Use a Chinese keyboard (on a Mac: Pinyin – Simplified), or just type the pinyin.";
    box.append(el("p", "hint", state.finished.includes(i)
      ? "You already cleaned this page ✓ Play again if you like."
      : planFor(ENTRIES[i]) === PRACTICE.words
        ? `Type the word that belongs under each ink blot. ${keyboardTip}`
        : `Type what belongs under each ink blot. Some blots hide several words: the word bank has all the pieces, you put them in order. ${keyboardTip}`));

    let left = questions.length;
    questions.forEach((q) => {
      box.append(renderQuestion(q, i, (result) => {
        practise(q.tokens, gradeFor(q, result));
        if (--left === 0) finishPage(i, box);
      }));
    });
    return box;
  }

  // One ink question: the blotted context, a word bank, an answer box and hints.
  // `i` is the diary page the context comes from; `onSolved` gets { how, misses, hinted }.
  function renderQuestion(q, i, onSolved) {
    const row = el("div", "ink-q");
    const label = { phrase: "Several words", line: "A whole sentence", daily: "Write Mashu's sentence of the day" }[q.kind];
    if (label) row.append(el("p", "ink-kind", label));
    const line = renderContext(q, i);
    row.append(line);
    if (q.context.translation) row.append(el("p", "ink-translation", `“${q.context.translation}”`));

    // Word bank: the answer's words plus others, visible but not clickable.
    const bank = el("div", "word-bank");
    bankFor(q, i).forEach((option) => {
      const chip = el("span", "bank-word");
      chip.lang = "zh-CN";
      chip.dataset.option = option;
      chip.append(el("span", "bank-zh", option), el("span", "bank-py", VOCAB[option].py));
      bank.append(chip);
    });
    const answerText = plain(q.source).replace(/\s+/g, "");

    const form = el("form", "answer");
    const input = el("input", "answer-input");
    input.type = "text";
    input.lang = "zh-CN";
    input.placeholder = { word: "Type the word…", phrase: "Type the missing words…", line: "Write the whole sentence…", daily: "Write the whole sentence…" }[q.kind];
    input.classList.toggle("long", q.kind !== "word");
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("aria-label", "Type the hidden word");
    const checkBtn = el("button", "btn", "Check");
    checkBtn.type = "submit";
    const hintBtn = el("button", "hint-btn", "💡 Hint");
    hintBtn.type = "button";
    form.append(input, checkBtn, hintBtn);

    const feedback = el("p", "ink-feedback");
    feedback.hidden = true;

    // Hints get stronger each time. A word: its meaning, then the highlighted chip.
    // Several words: reveal them from the start, one more each time (never the last).
    const maxHint = q.kind === "word" ? 2 : q.tokens.length - 1;
    let hintLevel = 0;
    let misses = 0;
    let solved = false;
    const showHint = (sofar = "") => {
      hintLevel = Math.min(hintLevel + 1, maxHint);
      let text;
      if (q.kind === "word") {
        text = `💡 The hidden word means “${VOCAB[q.tokens[0]].en}”.`;
        if (hintLevel >= 2) {
          text += " It's the highlighted one in the word bank.";
          bank.querySelector(`[data-option="${CSS.escape(q.tokens[0])}"]`).classList.add("hinted");
        }
      } else {
        text = `💡 It starts with: ${q.tokens.slice(0, hintLevel).join(" ")} …`;
      }
      feedback.hidden = false;
      feedback.textContent = (sofar ? `✓ “${sofar}” is right so far. ` : "") + text;
      hintBtn.hidden = hintLevel >= maxHint;
    };
    hintBtn.addEventListener("click", () => showHint());

    const solve = (how) => {
      solved = true;
      line.querySelectorAll(".smudge").forEach((s) => s.replaceWith(renderText(q.source, i)));
      input.value = answerText;
      input.classList.remove("wrong");
      input.disabled = checkBtn.disabled = true;
      hintBtn.hidden = true;
      bank.querySelectorAll(".bank-word").forEach((chip) => {
        chip.classList.remove("hinted");
        chip.classList.toggle("right", q.tokens.includes(chip.dataset.option));
      });
      feedback.hidden = false;
      feedback.classList.add("right");
      const shown = answerText.replace(/[。！？]+$/, "");
      feedback.textContent = how === "hanzi"
        ? `✓ ${shown}, well typed!`
        : `✓ That's it: ${shown}. Next time, try typing the characters with a Chinese keyboard.`;
      row.classList.add("done");
      onSolved({ how, misses, hinted: hintLevel > 0 });
    };

    // `final` is an explicit Check/Enter; plain typing only ever accepts, never scolds.
    const tryAnswer = (final) => {
      if (solved) return;
      const how = answerMatches(input.value, q.tokens);
      if (how) return solve(how);
      if (!final || !input.value.trim()) return;
      misses++;
      input.classList.remove("wrong");
      void input.offsetWidth; // restart the shake animation
      input.classList.add("wrong");
      showHint(q.kind === "word" ? "" : rightSoFar(input.value, q.tokens));
    };
    // While a Chinese keyboard is composing, the box holds raw pinyin; wait for the characters.
    input.addEventListener("input", (e) => {
      if (!e.isComposing) tryAnswer(false);
    });
    input.addEventListener("compositionend", () => tryAnswer(false));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      tryAnswer(true);
    });

    row.append(bank, form, feedback);
    return row;
  }

  // How well an answer went, as a spaced-repetition grade: 1 forgot, 2 hard, 3 good.
  // A single word typed wrong first counts as forgotten; longer answers are gentler.
  function gradeFor(q, { how, misses, hinted }) {
    if (misses > 0) return q.kind === "word" ? 1 : 2;
    return hinted || how === "pinyin" ? 2 : 3;
  }

  function markFinished(i) {
    if (!state.finished.includes(i)) state.finished.push(i);
    save();
  }

  // Words typed correctly in the ink game count towards the HSK goal and join the review deck.
  // A word that's already scheduled is only rescheduled when it's due or was answered wrong,
  // so replaying a page doesn't push its reviews further and further away.
  function practise(tokens, grade) {
    const now = Date.now();
    for (const w of tokens) {
      if (!learnable.includes(w)) continue;
      if (!state.practised.includes(w)) state.practised = [...state.practised, w];
      const card = state.srs[w];
      if (!card || card.due <= now || grade === 1) state.srs[w] = FSRS.review(card ?? null, grade, now);
    }
    save();
    updateBadges();
  }

  function finishPage(i, box) {
    markFinished(i);
    box.append(el("p", "ink-done", "All clean! Mashu purrs a thank-you. 🐾"));
    app.querySelector(".pager").replaceWith(renderPager(i));
  }

  function renderPager(i) {
    const nav = el("nav", "pager");
    const isLast = i === ENTRIES.length - 1;

    const prev = el("button", "btn", "← Previous page");
    prev.type = "button";
    prev.disabled = i === 0;
    prev.addEventListener("click", () => goTo(i - 1));

    const next = el("button", "btn btn-primary", "Next page →");
    next.type = "button";
    next.disabled = isLast;
    next.addEventListener("click", () => goTo(i + 1));

    nav.append(prev, renderJump(i), next);
    if (isLast && state.finished.includes(i)) nav.append(el("p", "pager-hint", "To be continued…"));
    return nav;
  }

  // Page picker grouped by week. Every page is open; ✓ marks the ones whose ink game is done.
  // A custom menu (not a <select>) so it opens upward and closes on any outside click.
  function renderJump(i) {
    const jump = el("div", "jump");
    const toggle = el("button", "jump-toggle");
    toggle.type = "button";
    toggle.setAttribute("aria-haspopup", "true");
    toggle.setAttribute("aria-expanded", "false");
    toggle.append(el("span", "jump-label", `${ENTRIES[i].day} · ${ENTRIES[i].title}`), el("span", "jump-arrow", "▾"));

    const menu = el("div", "jump-menu");
    menu.hidden = true;
    menu.append(el("p", "jump-note", "Open any page you like. The story reads best from the start. ✓ = done"));
    let week = null;
    ENTRIES.forEach((entry, n) => {
      if (entry.week !== week) {
        week = entry.week;
        menu.append(el("p", "jump-week", `Week ${week}`));
      }
      const done = state.finished.includes(n);
      const item = el("button", "jump-item", `${entry.day} · ${entry.title}${done ? " ✓" : ""}`);
      item.type = "button";
      item.classList.toggle("done", done);
      item.classList.toggle("current", n === i);
      item.addEventListener("click", () => goTo(n));
      menu.append(item);
    });

    toggle.addEventListener("click", () => {
      if (!menu.hidden) return closeJump(jump);
      menu.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      menu.querySelector(".current")?.scrollIntoView({ block: "nearest" });
    });

    jump.append(toggle, menu);
    return jump;
  }

  function closeJump(jump) {
    jump.querySelector(".jump-menu").hidden = true;
    jump.querySelector(".jump-toggle").setAttribute("aria-expanded", "false");
  }

  // Progress towards the new HSK 1 and HSK 2: a word counts once it's been typed correctly.
  function renderGoal() {
    const goal = el("section", "goal");
    goal.append(el("h2", "page-title", "My HSK goal"));
    goal.append(el("p", "hint", "Levels follow the new HSK (HSK 3.0): HSK 2 means about 500 words in total. A word counts once you've typed it correctly in an ink game."));

    for (const level of [1, 2]) {
      const all = learnable.filter((w) => levelOf(w) === level);
      const done = all.filter((w) => state.practised.includes(w)).length;
      const pct = all.length ? Math.round((done / all.length) * 100) : 0;
      const row = el("div", "goal-row");
      const bar = el("div", "goal-bar");
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", `HSK ${level} words practised`);
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", String(all.length));
      bar.setAttribute("aria-valuenow", String(done));
      const fill = el("div", `goal-fill level-${level}`);
      fill.style.width = `${pct}%`;
      bar.append(fill);
      row.append(el("span", `level-tag level-${level}`, `HSK ${level}`), bar, el("span", "goal-count", `${done} / ${all.length}`));
      goal.append(row);
    }

    const extra = (level) => {
      const all = learnable.filter((w) => levelOf(w) === level);
      return `${all.filter((w) => state.practised.includes(w)).length} / ${all.length}`;
    };
    goal.append(el("p", "goal-extra", `Head start on HSK 3+: ${extra(3)} · Fun bonus words: ${extra(0)} · Pages done: ${state.finished.length} / ${ENTRIES.length}`));
    const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    goal.append(el("p", "goal-extra", `🔁 ${count(Object.keys(state.srs).length, "word")} in review (${dueWords().length} due now) · ✍️ ${count(state.written.length, "character")} written by hand`));
    return goal;
  }

  function renderNotebook() {
    const wrap = el("section", "notebook");
    wrap.append(renderGoal());
    wrap.append(el("h2", "page-title", "My word notebook"));

    const words = learnable.filter(isCollected);
    wrap.append(el("p", "hint", `${words.length} word${words.length === 1 ? "" : "s"} collected. Tap a sticker to hear it again.`));

    if (words.length === 0) {
      wrap.append(el("p", "empty", "Your notebook is empty. Tap any Chinese word in the diary, then press 🐾 Collect."));
    } else {
      const grid = el("div", "stickers");
      words.forEach((w) => {
        const sticker = el("button", "sticker");
        sticker.type = "button";
        sticker.dataset.word = w;
        sticker.append(el("span", "sticker-zh", w), el("span", "sticker-py", VOCAB[w].py), el("span", "sticker-en", VOCAB[w].en));
        sticker.querySelector(".sticker-zh").lang = "zh-CN";
        grid.append(sticker);
      });
      wrap.append(grid);
    }

    wrap.append(renderBackup());

    const reset = el("button", "btn btn-quiet", "Start the diary over");
    reset.type = "button";
    reset.addEventListener("click", () => {
      if (!confirm("Forget all collected words and progress?")) return;
      Object.assign(state, defaults());
      save();
      view = "diary";
      render();
    });
    wrap.append(reset);
    return wrap;
  }

  // ---------- Backup: progress lives only in this browser, which can clear it ----------

  let backupNote = ""; // shown once on the next notebook render, e.g. after loading a file

  function renderBackup() {
    const box = el("section", "backup");
    box.append(el("h3", null, "Keep your progress safe"));
    box.append(el("p", "hint", "Your progress is saved only in this browser, which can clear it (Safari does after a week away). Save a copy, or load one on another device."));

    const saveBtn = el("button", "btn", "💾 Save my progress");
    saveBtn.type = "button";
    saveBtn.addEventListener("click", exportProgress);

    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.hidden = true;
    file.addEventListener("change", () => file.files[0] && importProgress(file.files[0]));
    const loadBtn = el("button", "btn", "📂 Load progress");
    loadBtn.type = "button";
    loadBtn.addEventListener("click", () => file.click());

    const actions = el("div", "backup-actions");
    actions.append(saveBtn, loadBtn, file);
    const note = el("p", "backup-note", backupNote);
    note.setAttribute("role", "status");
    backupNote = "";
    box.append(actions, note);
    return box;
  }

  function exportProgress() {
    navigator.storage?.persist?.(); // asks the browser not to clear this site's storage
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const link = el("a");
    link.href = URL.createObjectURL(blob);
    link.download = `mashu-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async function importProgress(file) {
    let data = null;
    try {
      data = JSON.parse(await file.text());
    } catch {
      // handled below
    }
    const looksRight = data && typeof data === "object" && ["finished", "collected", "practised"].some((k) => Array.isArray(data[k]));
    if (!looksRight) {
      backupNote = "That file isn't a Mashu's Diary progress file, so nothing was changed.";
    } else {
      const hasProgress = state.finished.length || state.practised.length || state.collected.length;
      if (hasProgress && !confirm("Replace the progress in this browser with the file's progress?")) return;
      Object.assign(state, sanitize(data));
      save();
      const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
      backupNote = `Progress loaded: ${count(state.finished.length, "page")} done, ${count(state.practised.length, "word")} practised, ${state.collected.length} collected.`;
    }
    render();
  }

  // ---------- Review: words come back just before you'd forget them ----------

  const REVIEW_SIZE = 10;
  const dueWords = (now = Date.now()) => Object.keys(state.srs).filter((w) => VOCAB[w] && state.srs[w].due <= now);

  function updateBadges() {
    document.getElementById("count").textContent = state.collected.length;
    document.getElementById("due-count").textContent = dueWords().length || "";
  }

  function whenText(time) {
    const days = Math.round((time - Date.now()) / FSRS.DAY);
    if (days <= 0) return "today";
    return days === 1 ? "tomorrow" : `in ${days} days`;
  }

  function renderReview() {
    const wrap = el("section", "notebook review");
    wrap.append(el("h2", "page-title", "Review"));
    const deck = Object.keys(state.srs).filter((w) => VOCAB[w]);

    if (deck.length === 0) {
      wrap.append(el("p", "empty", "Nothing to review yet. Every word you type correctly in an ink game joins your review deck, and comes back here just before you'd forget it."));
      return wrap;
    }

    // Most-forgotten words first, a short session at a time.
    const now = Date.now();
    const due = dueWords(now);
    const session = due
      .sort((a, b) => FSRS.retrievability(state.srs[a], now) - FSRS.retrievability(state.srs[b], now))
      .slice(0, REVIEW_SIZE);

    if (session.length === 0) {
      const next = Math.min(...deck.map((w) => state.srs[w].due));
      wrap.append(el("p", "ink-done", "All caught up! 🐾"));
      wrap.append(el("p", "hint", `${deck.length} words in your review deck. The next one is due ${whenText(next)}.`));
      return wrap;
    }

    const more = due.length > session.length ? ` Here are the ${session.length} you're most likely to forget.` : "";
    wrap.append(el("p", "hint", `${due.length} word${due.length === 1 ? "" : "s"} to review.${more} Each one is in the sentence where you first met it. The better you know a word, the longer until it comes back.`));

    let left = session.length;
    session.forEach((w) => {
      const i = firstSeen[w];
      const q = question("word", `[${w}]`, contextFor(ENTRIES[i], `[${w}]`));
      const row = renderQuestion(q, i, (result) => {
        state.srs[w] = FSRS.review(state.srs[w], gradeFor(q, result));
        save();
        updateBadges();
        const after = el("p", "review-next", `Next review: ${whenText(state.srs[w].due)}. `);
        after.append(writeButton(w));
        row.append(after);
        if (--left === 0) wrap.append(el("p", "ink-done", "Review done! Mashu is proud of you. 🐾"));
      });
      wrap.append(row);
    });
    return wrap;
  }

  // ---------- Writing practice (Hanzi Writer, self-hosted) ----------

  const writer = document.getElementById("writer");
  const writerTarget = document.getElementById("writer-target");
  const writerStatus = writer.querySelector(".writer-status");
  let hanzi = null; // the HanziWriter instance for the current character
  let writerChars = [];
  let writerAt = 0;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = el("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`couldn't load ${src}`));
      document.head.append(script);
    });
  }

  // The library and its stroke data (~370 KB compressed) load the first time they're needed.
  let writerLoading = null;
  const loadWriter = () =>
    (writerLoading ??= Promise.all([
      loadScript("vendor/hanzi-writer/hanzi-writer.min.js"),
      loadScript("vendor/hanzi-writer-data/chars.js"),
    ]).catch((error) => {
      writerLoading = null; // allow another try
      throw error;
    }));

  function writeButton(w) {
    const btn = el("button", "hint-btn", "✍️ Practise writing");
    btn.type = "button";
    btn.addEventListener("click", () => openWriter(w));
    return btn;
  }

  async function openWriter(word) {
    closeCard();
    writerChars = [...word].filter((c) => /[\u4e00-\u9fff]/.test(c));
    writer.querySelector(".writer-title").textContent = word;
    writer.querySelector(".writer-info").textContent = VOCAB[word] ? `${VOCAB[word].py} · ${VOCAB[word].en}` : "";
    writerTarget.replaceChildren();
    writerStatus.textContent = "Loading…";
    writer.showModal();
    try {
      await loadWriter();
    } catch {
      writerStatus.textContent = "Writing practice couldn't load. Check your connection and try again.";
      return;
    }
    showCharacter(0);
  }

  function showCharacter(n) {
    writerAt = n;
    const char = writerChars[n];
    const steps = writer.querySelector(".writer-steps");
    steps.replaceChildren(...writerChars.map((c, k) => {
      const step = el("button", "writer-step", `${c}${state.written.includes(c) ? " ✓" : ""}`);
      step.type = "button";
      step.lang = "zh-CN";
      step.setAttribute("aria-pressed", String(k === n));
      step.addEventListener("click", () => showCharacter(k));
      return step;
    }));
    steps.hidden = writerChars.length < 2;

    const color = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const size = writerTarget.clientWidth || 240;
    writerTarget.replaceChildren();
    hanzi = HanziWriter.create(writerTarget, char, {
      width: size,
      height: size,
      padding: 12,
      showCharacter: false,
      showOutline: true,
      strokeColor: color("--ink"),
      outlineColor: "#e4d9c8",
      drawingColor: color("--accent"),
      highlightColor: color("--mint"),
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 250,
      // Always our own copy: without this, Hanzi Writer fetches data from a CDN.
      charDataLoader: (c, onLoad, onError) => (window.HANZI_DATA?.[c] ? onLoad(window.HANZI_DATA[c]) : onError(new Error(`no stroke data for ${c}`))),
    });
    writerStatus.textContent = `${char}: watch the stroke order, then write it yourself.`;
    document.getElementById("writer-next").textContent = n < writerChars.length - 1 ? "Next character →" : "Done";
  }

  function practiseWriting() {
    const char = writerChars[writerAt];
    writerStatus.textContent = "Draw each stroke in order. After 3 misses, the next stroke flashes as a hint.";
    hanzi.quiz({
      showHintAfterMisses: 3,
      onComplete: ({ totalMistakes }) => {
        if (!state.written.includes(char)) state.written = [...state.written, char];
        save();
        writerStatus.textContent = totalMistakes === 0
          ? `✓ ${char}, perfect! No mistakes.`
          : `✓ ${char}, well done! ${totalMistakes} mistake${totalMistakes === 1 ? "" : "s"} along the way.`;
        writer.querySelector(".writer-step[aria-pressed=\"true\"]")?.replaceChildren(`${char} ✓`);
      },
    });
  }

  document.getElementById("writer-watch").addEventListener("click", () => {
    writerStatus.textContent = "Watch the strokes, from first to last.";
    hanzi?.animateCharacter();
  });
  document.getElementById("writer-try").addEventListener("click", () => hanzi && practiseWriting());
  document.getElementById("writer-next").addEventListener("click", () => {
    if (writerAt < writerChars.length - 1) showCharacter(writerAt + 1);
    else writer.close();
  });
  writer.querySelector(".writer-close").addEventListener("click", () => writer.close());
  writer.addEventListener("close", () => {
    hanzi = null;
    writerTarget.replaceChildren();
  });

  // ---------- Word card ----------

  const card = document.getElementById("card");
  const collectBtn = document.getElementById("card-collect");
  let cardWord = null;

  function openCard(w) {
    const info = VOCAB[w];
    if (!info) return;
    cardWord = w;
    card.querySelector(".card-hanzi").textContent = w;
    card.querySelector(".card-pinyin").textContent = info.py;
    card.querySelector(".card-en").textContent = info.en;
    const level = card.querySelector(".card-level");
    level.hidden = Boolean(info.name);
    level.textContent = LEVEL_LABEL[levelOf(w)];
    level.className = `card-level level-tag level-${levelOf(w)}`;
    card.querySelector(".card-note").textContent = info.note || "";
    collectBtn.hidden = Boolean(info.name);
    updateCollectButton();
    card.hidden = false;
  }

  function closeCard() {
    card.hidden = true;
    cardWord = null;
  }

  function updateCollectButton() {
    const collected = isCollected(cardWord);
    collectBtn.textContent = collected ? "✓ In my notebook" : "🐾 Collect";
    collectBtn.title = collected ? "Tap to remove it" : "";
    collectBtn.classList.toggle("is-collected", collected);
  }

  function toggleCollect() {
    const w = cardWord;
    state.collected = isCollected(w) ? state.collected.filter((x) => x !== w) : [...state.collected, w];
    save();
    updateCollectButton();
    updateBadges();
    document.querySelectorAll(`.word[data-word="${CSS.escape(w)}"]`)
      .forEach((b) => b.classList.toggle("collected", isCollected(w)));
    if (view === "notebook") render();
  }

  // ---------- Events ----------

  document.addEventListener("click", (e) => {
    document.querySelectorAll(".jump").forEach((jump) => {
      if (!jump.contains(e.target)) closeJump(jump);
    });
    const target = e.target.closest(".word, .sticker");
    if (target) return openCard(target.dataset.word);
    if (!card.hidden && !card.contains(e.target)) closeCard();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    closeCard();
    document.querySelectorAll(".jump").forEach(closeJump);
  });
  card.querySelector(".card-close").addEventListener("click", closeCard);
  document.getElementById("card-speak").addEventListener("click", () => speak(cardWord));
  document.getElementById("card-write").addEventListener("click", () => openWriter(cardWord));
  collectBtn.addEventListener("click", toggleCollect);

  document.querySelectorAll(".tab").forEach((tab) =>
    tab.addEventListener("click", () => {
      view = tab.dataset.view;
      render();
    })
  );
  document.getElementById("pinyin").addEventListener("change", (e) => {
    state.pinyin = e.target.value;
    save();
    document.body.dataset.pinyin = state.pinyin;
  });

  render();
})();
