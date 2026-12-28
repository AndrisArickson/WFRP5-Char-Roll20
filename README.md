# Warhammer Fantasy Roleplay 5th Edition: Roll20 character sheet (unofficial)

A fan-made Roll20 character sheet for **Warhammer Fantasy Roleplay Fifth Edition**. Not an official
Cubicle 7 or Games Workshop product.

> **State of play, 29 December 2026: version 2.11.0.**
> - Tested on the current Roll20 tabletop (the engine Roll20 called "Jumpgate"), in desktop Chrome 159.
> - It is a **Custom legacy sheet** that uses sheet workers and custom roll parsing.
> - It needs a **Roll20 Pro** account to install.
> - Rules: the WFRP 5e core rulebook PDF of 27 October 2026.
>
> Roll20 changes its technology over time. If you're reading this much later, see
> [State of play and known risks](docs/USER-GUIDE.md#state-of-play-and-known-risks).

## What it does

- **5e tests on every roll:** characteristics, skills, specialisations, NPCs. SL is worked out from the tens
  digits, Difficulty adds SL, Advantage swaps the digits, and doubles make Criticals and Fumbles.
- **Attacks:** hit location, Weapon Damage + SL, and an Opposed line for melee.
- **Spells and prayers:** a spell library and a prayer library (Blessings and each cult's Miracles), casting
  against the CN with Overcasting, and Pray with Sin and Wrath of the Gods.
- **Characters:** species including four Salzenmund regional species, careers, a Career Advancement Tracker,
  XP spent worked out from Advances, and a Corruption threshold.
- **Long campaigns:** gifts of the gods, Witch! spells, skills and talents bought outside a career, and
  career or class changes are recorded, never refused. The GM decides.
- **4e characters carry over:** attribute names follow the WFRP 4e Official sheet.

## Install

You need a **Roll20 Pro** account to install a custom sheet. Players can use any account.

1. In your game's **Settings → Game Settings**, set **Character Sheet Template** to **Custom**.
2. Download `sl100.html`, `sl100.css` and `translation.json` from the
   [latest release](https://github.com/AndrisArickson/WFRP5-Char-Roll20/releases/latest) and paste each into its
   own editor tab, replacing everything.
3. Save.

Full steps, where everything is on the sheet, and how rolls work:
**[docs/USER-GUIDE.md](docs/USER-GUIDE.md)**. Changes by version: [CHANGELOG.md](CHANGELOG.md).

## Rules text

This repository holds **no rulebook text**. It contains only:
- names and numbers;
- page references to the Fifth Edition rulebook;
- short summaries written for this sheet in our own words.

You need your own copy of the rulebook to play.

If you own the PDF, you can build a private copy of the sheet that shows the full book text on roll cards:

```bash
python3 tools/extract_rules.py /path/to/your/wfrp5_core_rulebook.pdf
```

This writes to `build/private/`, which git ignores. Then run:

```bash
npm run build
```

Never commit or share files from `build/private/`, and never share a sheet built from them.

## Building from source

```bash
npm install
```

```bash
npm run build
```

The build writes `sl100.html`, `sl100.css` and `translation.json` from `src/` (Pug and SCSS) and `data/`
(JSON), then runs `scripts/check.js`. If you change files in `data/`, run this first:

```bash
npm run gen
```

Developer notes (ground rules, structure, releases): [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Licences and credits

- **Code:** MIT. See [LICENSE](LICENSE).
- **Based on:** the layout, Pug/SCSS structure and sheet-worker engine are adapted from the
  [Warhammer Fantasy Roleplay 4e Official](https://github.com/Roll20/roll20-character-sheets/tree/master/Warhammer%20Fantasy%20Roleplay%204e%20Official)
  sheet (credited to Cubicle 7 and Nic B.), via the SL100 sheet. It comes from Roll20's character sheet
  repository, whose code is MIT. That notice is in [THIRD_PARTY_LICENSE.md](THIRD_PARTY_LICENSE.md). Roll20's
  repository asks that sheets contributed to it are MIT too, so this licence keeps that option open.
- **Game content:** names, numbers and page references identify the rules of *Warhammer Fantasy Roleplay*.
  They and the game belong to Games Workshop Limited and Cubicle 7 Entertainment Ltd, and the MIT licence
  doesn't cover them. No rulebook text, art or logos are included.
- **Not official:** this sheet doesn't use "Official" in its name and must not be presented as an official
  or publisher-supported sheet.

## Disclaimer

This is an unofficial fan project, not endorsed by Games Workshop or Cubicle 7. Warhammer Fantasy Roleplay,
Warhammer and associated names and logos are trademarks of Games Workshop Limited, used under licence by
Cubicle 7 Entertainment Ltd. No challenge to their status is intended. Roll20 is a trademark of its owner;
this sheet is not made or endorsed by Roll20.

## Reporting problems

Open a GitHub issue with the sheet version, your browser, whether your game is a Roll20 **Legacy** game, and
any red errors from the browser console. See
[Getting help](docs/USER-GUIDE.md#getting-help-and-reporting-problems).
