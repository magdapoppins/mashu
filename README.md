# 麻薯的日记 · Mashu's Diary

Learn Chinese (HSK 1, simplified) by reading the diary of Mashu, a round white cat in Beijing.

Live at **https://magdapoppins.github.io/mashu/**

## Run it

Open `index.html` in a browser. No build step and no server needed.
Progress (collected words, unlocked pages) is saved in the browser's localStorage.

## Publishing

GitHub Pages serves the `main` branch as-is, so every push to `main` goes live within a minute or two.
`.nojekyll` tells Pages to skip Jekyll and serve the files untouched.

## How it works

- Pages start mostly in English with a few Chinese words. Each page adds new words, so the diary
  gradually turns into Chinese.
- Tap a word to see its pinyin and meaning, hear it, and 🐾 collect it into the notebook.
- With pinyin set to "Auto", the pinyin disappears once you've collected a word.
- At the end of each page, Mashu smudges a few new words with ink. Type each one (with a Chinese
  keyboard, or as pinyin) to turn the page. A word bank shows the candidates to keep it easy.

## Writing a new page

1. Add an entry to `js/entries.js`. Wrap Chinese words in brackets: `"[我] [喜欢] [睡觉]."`
2. Put the English meaning in braces after a fully Chinese sentence: `“[我][很][冷]！”{I'm cold!}`.
   Readers can reveal it with an "EN" button, and the ink game can ask them to type that sentence.
3. Set `practice` to choose the ink game's difficulty, from `"words"` up to `"story"`
   (explained at the top of `js/entries.js`).
4. Add any new words to `js/vocab.js` (pinyin, meaning, optional note).
   The browser console warns about any bracketed word that's missing.

## Files

- `index.html`: page shell and word card
- `css/style.css`: styles
- `js/vocab.js`: dictionary of every word used
- `js/entries.js`: the diary pages
- `js/app.js`: rendering, word card, ink game, notebook
