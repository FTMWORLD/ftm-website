# Translation tooling

- `source_strings.json` - the numbered English strings the site translates (id = position).
- `build_language.py <code> <file>` - merges a file of `id|translation` lines into `i18n/<code>.json`
  and rejects any line whose HTML tags differ from the English original.
- Strings left untranslated on purpose: the 30 sample customer reviews and names (ids 272-331),
  instrument codes, brand names, and Bid / Ask (ids 340-341).
- The engine lives in `index.html` (search `I18NE`). Languages are listed in the `LANGS` constant there.
- Text the client area builds in code (for example "3 positions currently open.") IS covered since
  24 December 2026. Write it as a `{}` template, send it through `window.FTM_T('… {} …', value)`, and
  list it in `source_strings_js.json`. `check_translations.py` reads ftm-app.js, ftm-dash.js,
  ftm-calc.js, search.js and live.js and fails on any English sentence joined to a value that never
  reaches the translator; a name, code or brand goes in `keep_english.json`. The staff console
  (ftm-staff.js) is internal and is not read.

## Adding a language
1. Add its code and native name to `LANGS` in `index.html` (and to `RTL` if right-to-left).
2. Read `numbered_strings.txt` (id|English). Write `id|translation` lines, keeping every HTML tag and every `{}` placeholder exactly.
3. `python3 build_language.py <code> <file>` merges and validates. Run it once for the main strings (ids 0-615) and once for the rest.
4. Commit `i18n/<code>.json`.
Keys containing `{}` are patterns: `{} trades` translates "16 trades". The slot only matches numbers and amounts.

## Keeping every language complete
`python3 i18n/_tools/check_translations.py` lists every visible English string that any language
file cannot translate, and exits with an error if there is one. GitHub runs it on every push
(workflow "Translations"), so a red check means a change went live with English-only text.
Any change that adds or edits customer-facing text must add the translation to all `i18n/<code>.json`
files in the same commit. Add new JavaScript messages to `source_strings_js.json`; add names,
codes and brands that must stay English to `keep_english.json`.

## The order of {} slots in a template

The engine fills `{}` in the order it finds them, so a translation must keep the slots in the
English order. In the key `{} of {} months were profitable` the first slot is the COUNT and the
second is the TOTAL. Many languages naturally say it the other way round ("of 83 months, 62"), and
writing it that way turns 62 of 83 into "of 62 months, 83 were profitable" - a false figure on the
trust engine. Reword instead so the count comes first and the total follows:

    ja   62か月が黒字でした（全83か月中）
    hi   62 महीने लाभदायक रहे, कुल 83 में से
    tr   62 ay kârlı geçti, toplam 83 ayın içinde

No test can catch this: the digits come out in the same order whichever wording is used, so only a
reader can see which number the words call the total. Read every multi-slot translation back in the
finished page before pushing it.

