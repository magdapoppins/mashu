# 麻薯的日记 · Mashu's Diary

Learn Chinese from zero to the new HSK 2 (HSK 3.0, simplified) by reading the diary of Mashu, a round
white cat in Beijing. 10 weeks, 70 pages, covering every word on the new HSK 1 and HSK 2 lists (2026
syllabus, ~490 words) plus fun bonus words for everyday life: cafés, shopping, clothes, makeup, cooking,
cute animals and exams.

Live at **https://magdapoppins.github.io/mashu/**

## Run it

Open `index.html` in a browser. No build step and no server needed.
Progress (finished pages, collected and practised words) is saved in the browser's localStorage.
Browsers can clear it (Safari does after 7 days without a visit), so the notebook has
"Save my progress" / "Load progress" buttons that download and restore a JSON backup file.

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
- Every word is labelled with its level on the new HSK (HSK 1, HSK 2, HSK 3+) or as a Bonus word.
  The notebook's "My HSK goal" shows how many HSK 1 and HSK 2 words you've typed correctly, and each
  page lists the new words it adds.
- 🔁 Review: every word typed correctly in an ink game joins a review deck. A small FSRS-5
  scheduler (`js/fsrs.js`, default parameters) brings each word back just before you'd likely
  forget it, as an ink question in the sentence where you first met it. Clean answers push a word
  further out; hints, pinyin or wrong tries bring it back sooner.
- ✍️ Writing practice: the word card's "Write" button opens a 田字格 practice grid where you can
  watch the stroke order and then draw each character (Hanzi Writer). The new HSK 2 asks you to
  handwrite characters, and the HSK goal counts the ones you've written.
- 🔊 audio uses only Mandarin voices that run on the device, so no text is sent to an online
  speech service. Without such a voice the 🔊 buttons are hidden.

## Writing a new page

1. Add an entry to `js/entries.js`. Wrap Chinese words in brackets: `"[我] [喜欢] [睡觉]."`
2. Put the English meaning in braces after a fully Chinese sentence: `“[我][很][冷]！”{I'm cold!}`.
   Readers can reveal it with an "EN" button, and the ink game can ask them to type that sentence.
3. Set `practice` to choose the ink game's difficulty, from `"words"` up to `"story"`
   (explained at the top of `js/entries.js`).
4. Add any new words to `js/vocab.js` (pinyin, meaning, optional note, and `hsk: 1`, `2` or `3`
   for their level on the new HSK; `3` means HSK 3 and above).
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
- `js/fsrs.js`: the spaced-repetition scheduler
- `vendor/hanzi-writer/`: Hanzi Writer 3.7.3 (MIT), loaded only when writing practice opens
- `vendor/hanzi-writer-data/chars.js`: stroke data for the diary's characters, generated from
  hanzi-writer-data 2.0.1 (Arphic Public License, see `ARPHICPL.TXT`). Regenerate it when new
  characters are added to `js/vocab.js`.
- `tools/check-mobile.mjs`: the phone and accessibility check

## Credits

- HSK levels come from the new HSK 3.0 (2026 syllabus) word lists in
  [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT, © 2026 Yanis
  Zafirópulos). Only which words belong to which level is used; all pinyin, meanings and notes in
  `js/vocab.js` are written for this project.
- Fonts: Nunito and ZCOOL KuaiLe, SIL Open Font License (see `fonts/`).
- Writing practice: [Hanzi Writer](https://github.com/chanind/hanzi-writer) (MIT, © David Chanin) with
  stroke data from [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) / Make Me a Hanzi
  (Arphic Public License, © Arphic Technology Co., Ltd. and Shaunak Kishore). Both are self-hosted;
  the app always passes its own data loader, so Hanzi Writer never contacts its default CDN.
- Spaced repetition: the FSRS algorithm by the [open-spaced-repetition](https://github.com/open-spaced-repetition)
  project, reimplemented in `js/fsrs.js` with its published default parameters.
