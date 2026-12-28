# Developer notes

How the sheet is built and the rules this project keeps to. **Users:** see [USER-GUIDE.md](USER-GUIDE.md).

## Ground rules

1. **No rulebook text.** Public data is names, numbers, page references and our own one-line summaries. Full
   text exists only in a private build made from your own PDF (`build/private/`, gitignored). Never commit it,
   and never share a sheet built from it.
2. **No Games Workshop or Cubicle 7 art or logos.** We can emulate the look of the 5e sheet, but not copy it.
3. **Never call the sheet official.**
4. **Record, never refuse.** Long campaigns produce unusual characters:
   - gifts of the gods;
   - two gods or two winds;
   - skills and talents bought outside a career;
   - career or class changes earned through roleplay.

   The sheet records these and may note when something is outside the core rules. It never blocks a roll or
   an entry, because the GM decides.
5. **Keep 4e characters working.** Attribute names follow the WFRP 4e Official sheet. Don't rename an
   attribute without an upgrade step in `updateSheet`.
6. **Nothing private in the repository.** No personal email addresses, local paths, campaign or test-game
   details, or test reports. `npm run build` runs `scripts/check-private.js`, which fails on email addresses
   (other than noreply ones), local paths, PDFs, .txt files and `build/`. Set `WFRP_PRIVATE_MARKERS` to a file
   outside the repository with extra words to refuse, one per line.

## Build

```bash
npm install
```

```bash
npm run build
```

The build does four things:
- compiles SCSS (`src/scss`) to `sl100.css`;
- compiles Pug (`src/pug`) to `sl100.html`, with the sheet workers from `src/js` inlined;
- runs `scripts/check.js`, which loads the workers in a sandbox and checks the data, translation keys and CSS;
- runs `scripts/check-private.js`.

Other commands:

| Command | When |
|---|---|
| `npm run gen` | After changing `data/*.json`; regenerates the Pug data file. |
| `npm run i18n` | After adding `data-i18n` text or `t("...")` keys; adds them to `translation.json`. Rebuild after it. |
| `WFRP_PUBLIC=1 npm run gen` | Makes sure no private text is pulled in, even if `build/private/` exists. |

**CSS:** colours must be hex (`#444a4e`). Sass `darken()` produces percentage `rgb()`, which `check.js` rejects.

## Where things are

- `src/pug/layout/`: `pc.pug` (Main, Combat, Magic, Advances), `npc.pug`, `settings.pug`.
- `src/pug/components/`: shared mixins. `repeating/` has one file per repeating row (spells, talents, careers,
  grants and so on).
- `src/js/sheetworkers.js`: all sheet-worker logic, in one module (`slModule`) plus the `on(...)` handlers at
  the end.
- `data/`: the rules data (names, numbers, page refs, our summaries). `scripts/gen-data.js` turns it into
  `src/pug/sl100-data.pug`.
- `tools/`: PDF extractors for the private build.

## How rolls work in code

- **Rolls:** every 5e roll is an action button (`act_...`) handled by a sheet worker using custom roll
  parsing. `startRoll` rolls `[[1d100]]` and the queries; the worker computes the result; `finishRoll` fills
  the template's `computed::` fields.
- **`test5e({target, roll, mods, advantage, criticals})`** is the one pure function for the 5e test: SL from
  tens digits, the Advantage digit swap, ±1 SL per extra source, 01-05 and 96-00, and doubles as Criticals
  and Fumbles. Use it for any new roll.
- **Helpers:** `difficultyQuery5e`, `difficultyName5e`, `formatSL`, `outcomeName`, `templateSafe` (always
  pass typed text through it before it goes into a roll template).
- **Button names:**
  - characteristic and skill buttons are `act_t5_<attr>`, with `-` written as `__`;
  - repeating skill rows use `act_t5spec`, NPC extra skills `act_t5npcskill`, and attacks `act_attack5e`.
- **Lazy loading:** on the current tabletop a sheet can open before its attributes load. Don't `setAttrs` on
  `sheet:opened` unless `sheet_version` reads back non-empty, and write derived values only when they change.
  A write to an unloaded sheet creates duplicate attributes.
- **Hidden inputs that drive CSS** (`input ~ .row`) must come before the rows they control in the same
  parent.

## Versions and releases

1. Bump `sheet_version` in `src/js/sheetworkers.js`. This is semantic: a minor version for a feature, a patch
   for fixes.
2. `npm run build` must pass.
3. Add a `CHANGELOG.md` entry.
4. Update the date and version at the top of `docs/USER-GUIDE.md` and in README's State of play box.
5. Test in a Roll20 game: install, open each character once (the version line updates), then try what
   changed. Note the result in the changelog.
6. Tag the release: `git tag vX.Y.Z && git push --tags`. For a release for play, also publish it on GitHub
   with the three built files attached:
   `gh release create vX.Y.Z --verify-tag --notes-file <notes> sl100.html sl100.css translation.json`.
   Commit only docs after that, or rebuild and commit the sheet files with the next version: a rebuild
   changes the build timestamps.

## Testing without Roll20

`scripts/check.js` runs on every build. For behaviour, load the worker script from `sl100.html` into Node's
`vm` with mocked `on`, `getAttrs`, `setAttrs`, `getSectionIDs`, `startRoll` and `finishRoll`, then fire the
events. Repeating row IDs must be 20 characters (`-` + 19). `getSectionIDs` is called as both `"name"` and
`"repeating_name"`.

## Rules sources

- WFRP 5e core rulebook, PDF of 27 October 2026. Every page reference in the code and data refers to it.
- Regional species: *Salzenmund: City of Salt and Silver* (4e) p142, adapted to 5e.

## Attribute types

Roll20's `getAttrs` returns a value with the type it was saved with: a value written with `setAttrs({x: 0})`
comes back as the number 0, not the text "0". Compare numbers with `Number()` or `parseInt()`, not with
`=== "0"`. Test mocks should return values as stored, not turned into text.
