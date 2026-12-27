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

  const defaults = () => ({ page: 0, unlocked: 0, finished: [], collected: [], pinyin: "auto" });
  const state = load();
  state.unlocked = Math.min(state.unlocked, ENTRIES.length - 1);
  state.page = Math.min(state.page, state.unlocked);

  function load() {
    try {
      return { ...defaults(), ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
    } catch {
      return defaults();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be unavailable (private mode); progress just won't persist.
    }
  }

  const isCollected = (w) => state.collected.includes(w);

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
  if (canSpeak) speechSynthesis.getVoices(); // starts loading voices early
  else document.body.classList.add("no-speech");

  function speak(text) {
    if (!canSpeak) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-CN";
    utterance.rate = 0.8;
    const voices = speechSynthesis.getVoices();
    const voice = voices.find((v) => /^zh[-_]CN/i.test(v.lang)) || voices.find((v) => v.lang.startsWith("zh"));
    if (voice) utterance.voice = voice;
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

  function smudge(w) {
    const blot = el("span", "smudge", w);
    blot.setAttribute("aria-label", "smudged word");
    return blot;
  }

  // Turns "[我] am a [猫]." into text plus tappable words; `hidden` becomes an ink blot.
  function renderText(text, pageIndex, hidden) {
    const frag = document.createDocumentFragment();
    let last = 0;
    for (const m of text.matchAll(TOKEN)) {
      frag.append(text.slice(last, m.index));
      frag.append(m[1] === hidden ? smudge(m[1]) : wordButton(m[1], pageIndex));
      last = m.index + m[0].length;
    }
    frag.append(text.slice(last));
    return frag;
  }

  // ---------- Views ----------

  const app = document.getElementById("app");
  let view = "diary";

  function render() {
    document.body.dataset.pinyin = state.pinyin;
    document.getElementById("pinyin").value = state.pinyin;
    document.getElementById("count").textContent = state.collected.length;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === view));
    app.replaceChildren(view === "diary" ? renderPage(state.page) : renderNotebook());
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

    entry.paragraphs.forEach((text) => {
      const p = el("p", "story");
      p.append(renderText(text, i));
      page.append(p);
    });

    page.append(renderSentence(entry, i), renderInkGame(i), renderPager(i));
    return page;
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

  // ---------- Ink game: pick the word hidden under an ink blot ----------

  // The sentence containing `w`, plus up to two sentences before it (and one after)
  // until there's enough story around the blot to guess it.
  const CONTEXT_CHARS = 70;

  function contextFor(entry, w) {
    const sentences = entry.paragraphs.flatMap((p) => p.split(/(?<=[.!?。！？])\s+/));
    const at = sentences.findIndex((s) => s.includes(`[${w}]`));
    if (at === -1) return { before: [], target: entry.sentence.zh, after: [], translation: entry.sentence.en };

    const length = (from, to) => sentences.slice(from, to).map(plain).join(" ").length;
    let start = at;
    let end = at + 1;
    while (start > 0 && at - start < 2 && length(start, end) < CONTEXT_CHARS) start--;
    if (end < sentences.length && length(start, end) < CONTEXT_CHARS) end++;
    return { before: sentences.slice(start, at), target: sentences[at], after: sentences.slice(at + 1, end) };
  }

  function buildQuiz(i) {
    const pool = learnable.filter((w) => firstSeen[w] <= i);
    const fresh = shuffle(pool.filter((w) => firstSeen[w] === i)).slice(0, 3);
    return fresh.map((w) => ({
      word: w,
      context: contextFor(ENTRIES[i], w),
      options: shuffle([w, ...shuffle(pool.filter((x) => x !== w)).slice(0, 2)]),
    }));
  }

  // A typed answer counts if it's the characters, or their pinyin ignoring tones, spaces and case.
  const toLetters = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/v/g, "u").replace(/[^a-z]/g, "");

  function answerMatches(answer, w) {
    if (answer.replace(/[\s，。！？、,.!?]/g, "") === w) return "hanzi";
    const letters = toLetters(answer);
    return letters && letters === toLetters(VOCAB[w].py) ? "pinyin" : null;
  }

  function renderContext(q, i) {
    const line = el("p", "ink-line");
    const part = (text, className) => {
      const span = el("span", className);
      span.append(renderText(text, i, q.word));
      return span;
    };
    q.context.before.forEach((s) => line.append(part(s, "ink-context"), " "));
    line.append(part(q.context.target, "ink-target"));
    q.context.after.forEach((s) => line.append(" ", part(s, "ink-context")));
    return line;
  }

  function renderInkGame(i) {
    const box = el("section", "ink");
    box.append(el("h3", null, "Oh no, Mashu walked through the ink!"));
    box.append(el("p", "hint", state.finished.includes(i)
      ? "You already cleaned this page ✓ Play again if you like."
      : "Type the word that belongs under each ink blot. Use a Chinese keyboard (on a Mac: Pinyin – Simplified), or just type the pinyin."));

    const questions = buildQuiz(i);
    let left = questions.length;

    questions.forEach((q) => {
      const row = el("div", "ink-q");
      const line = renderContext(q, i);
      row.append(line);
      if (q.context.translation) row.append(el("p", "ink-translation", `“${q.context.translation}”`));

      // Word bank: the answer plus two others, visible but not clickable.
      const bank = el("div", "word-bank");
      q.options.forEach((option) => {
        const chip = el("span", "bank-word");
        chip.lang = "zh-CN";
        chip.dataset.option = option;
        chip.append(el("span", "bank-zh", option), el("span", "bank-py", VOCAB[option].py));
        bank.append(chip);
      });
      const answerChip = bank.querySelector(`[data-option="${CSS.escape(q.word)}"]`);

      const form = el("form", "answer");
      const input = el("input", "answer-input");
      input.type = "text";
      input.lang = "zh-CN";
      input.placeholder = "Type the word…";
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

      let misses = 0;
      let solved = false;
      const showHint = () => {
        feedback.hidden = false;
        feedback.textContent = `💡 The hidden word means “${VOCAB[q.word].en}”.`;
        if (misses >= 2) {
          feedback.textContent += " It's the highlighted one in the word bank.";
          answerChip.classList.add("hinted");
        }
        hintBtn.hidden = true;
      };
      hintBtn.addEventListener("click", showHint);

      const solve = (how) => {
        solved = true;
        line.querySelectorAll(".smudge").forEach((s) => s.replaceWith(wordButton(q.word, i)));
        input.value = q.word;
        input.classList.remove("wrong");
        input.disabled = checkBtn.disabled = true;
        hintBtn.hidden = true;
        answerChip.classList.remove("hinted");
        answerChip.classList.add("right");
        feedback.hidden = false;
        feedback.classList.add("right");
        feedback.textContent = how === "hanzi"
          ? `✓ ${q.word}, well typed!`
          : `✓ That's it: ${q.word}. Next time, try typing the characters with a Chinese keyboard.`;
        row.classList.add("done");
        if (--left === 0) finishPage(i, box);
      };

      // `final` is an explicit Check/Enter; plain typing only ever accepts, never scolds.
      const tryAnswer = (final) => {
        if (solved) return;
        const how = answerMatches(input.value, q.word);
        if (how) return solve(how);
        if (!final || !input.value.trim()) return;
        misses++;
        input.classList.remove("wrong");
        void input.offsetWidth; // restart the shake animation
        input.classList.add("wrong");
        showHint();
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
      box.append(row);
    });
    return box;
  }

  function finishPage(i, box) {
    if (!state.finished.includes(i)) state.finished.push(i);
    state.unlocked = Math.max(state.unlocked, Math.min(i + 1, ENTRIES.length - 1));
    save();
    box.append(el("p", "ink-done", "All clean! Mashu purrs a thank-you. 🐾"));
    app.querySelector(".pager").replaceWith(renderPager(i));
  }

  function renderPager(i) {
    const nav = el("nav", "pager");
    const isLast = i === ENTRIES.length - 1;
    const locked = !isLast && i >= state.unlocked;

    const prev = el("button", "btn", "← Previous page");
    prev.type = "button";
    prev.disabled = i === 0;
    prev.addEventListener("click", () => goTo(i - 1));

    const next = el("button", "btn btn-primary", "Next page →");
    next.type = "button";
    next.disabled = isLast || locked;
    next.addEventListener("click", () => goTo(i + 1));

    nav.append(prev, renderJump(i), next);
    if (locked) nav.append(el("p", "pager-hint", "Clean up the ink to turn the page."));
    if (isLast && state.finished.includes(i)) nav.append(el("p", "pager-hint", "To be continued…"));
    return nav;
  }

  // Page picker grouped by week; pages you haven't reached yet are locked.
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
    let week = null;
    ENTRIES.forEach((entry, n) => {
      if (entry.week !== week) {
        week = entry.week;
        menu.append(el("p", "jump-week", `Week ${week}`));
      }
      const locked = n > state.unlocked;
      const item = el("button", "jump-item", `${locked ? "🔒 " : ""}${entry.day} · ${entry.title}`);
      item.type = "button";
      item.disabled = locked;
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

  function renderNotebook() {
    const wrap = el("section", "notebook");
    wrap.append(el("h2", "page-title", "My word notebook"));

    const met = learnable.filter((w) => firstSeen[w] <= state.unlocked);
    const words = learnable.filter(isCollected);
    wrap.append(el("p", "hint", `${words.length} of ${met.length} words from the pages you've opened.`));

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
    document.getElementById("count").textContent = state.collected.length;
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
