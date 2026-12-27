# 麻薯的日记 · Mashu's Diary

Learn Chinese from zero to HSK 2 (simplified) by reading the diary of Mashu, a round white cat in Beijing.
6 weeks, 42 pages, covering the classic HSK 1 and HSK 2 word lists (~300 words) plus fun bonus words
for everyday life: cafés, shopping, clothes, makeup, cooking, cute animals and exams.

Live at **https://magdapoppins.github.io/mashu/**

## Run it

Open `index.html` in a browser. No build step and no server needed.
Progress (finished pages, collected and practised words) is saved in the browser's localStorage.

## Publishing

GitHub Pages serves the `main` branch as-is, so every push to `main` goes live within a minute or two.
`.nojekyll` tells Pages to skip Jekyll and serve the files untouched.

## How it works

- Pages start mostly in English with a few Chinese words. Each page adds new words, so the diary
  gradually turns into Chinese.
- Tap a word to see its pinyin and meaning, hear it, and 🐾 collect it into the notebook.
- With pinyin set to "Auto", the pinyin disappears once you've collected a word.
- The diary is an open book: any page can be opened at any time from the page menu. The story reads
  best from the start, and the menu marks finished pages with ✓.
- At the end of each page, Mashu smudges 5–6 words, phrases or whole sentences with ink. Type each
  one (with a Chinese keyboard, or as pinyin). A word bank shows the pieces to keep it easy, and
  later pages ask for longer answers.
- Every word is labelled HSK 1, HSK 2 or Bonus. The notebook's "My HSK goal" shows how many HSK 1
  and HSK 2 words you've typed correctly, and each page lists the new words it adds.

## Writing a new page

1. Add an entry to `js/entries.js`. Wrap Chinese words in brackets: `"[我] [喜欢] [睡觉]."`
2. Put the English meaning in braces after a fully Chinese sentence: `“[我][很][冷]！”{I'm cold!}`.
   Readers can reveal it with an "EN" button, and the ink game can ask them to type that sentence.
3. Set `practice` to choose the ink game's difficulty, from `"words"` up to `"story"`
   (explained at the top of `js/entries.js`).
4. Add any new words to `js/vocab.js` (pinyin, meaning, optional note, and `hsk: 1` or `hsk: 2`
   for words on those lists).
   The browser console warns about any bracketed word that's missing.

## Phone check

`node tools/check-mobile.mjs` opens the site in headless Chrome at three phone sizes (393, 375
and 320px wide) and checks that nothing overflows the screen, tap targets are at least 24×24px,
inputs won't make iOS zoom in, and the axe accessibility checker finds no WCAG 2.2 AA problems.
It needs Node 22+ and Google Chrome, saves screenshots to a temp folder, and exits 1 on problems.
Run it after changing the layout or colours.

## Files

- `index.html`: page shell and word card
- `css/style.css`: styles
- `js/vocab.js`: dictionary of every word used
- `js/entries.js`: the diary pages
- `js/app.js`: rendering, word card, ink game, notebook
- `fonts/`: self-hosted Nunito and ZCOOL KuaiLe (SIL Open Font License, see the OFL files), so
  visitors' browsers never contact Google. Chinese text uses the device's own Chinese font.
- `tools/check-mobile.mjs`: the phone and accessibility check
