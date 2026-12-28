# WFRP 5e Roll20 sheet: user guide

**Current as of: 29 December 2026. Sheet version 2.11.0.**

This is an unofficial, fan-made character sheet. Roll20 changes its site from time to time. If anything here
no longer matches what you see, check the date above and read [State of play](#state-of-play-and-known-risks)
below.

## Contents

1. [What you need](#what-you-need)
2. [Install the sheet in a game](#install-the-sheet-in-a-game)
3. [Update to a new version](#update-to-a-new-version)
4. [Where things are](#where-things-are)
5. [How rolls work](#how-rolls-work)
6. [Unusual characters: gifts, extras and career changes](#unusual-characters-gifts-extras-and-career-changes)
7. [State of play and known risks](#state-of-play-and-known-risks)
8. [Getting help and reporting problems](#getting-help-and-reporting-problems)

## What you need

| What | Detail |
|---|---|
| **Roll20 account (GM)** | **Pro** subscription. Only Pro accounts can choose a **Custom** sheet and paste in sheet code, so the GM who installs it needs Pro. Roll20 community reports say a sheet installed while Pro keeps working if the subscription later lapses, but this sheet hasn't been tested that way. |
| **Roll20 accounts (players)** | Any account, Free included. Players use the sheet the GM installed. |
| **Browser** | A current desktop Chrome, Edge or Firefox. Tested in Chrome. The sheet isn't designed for phone screens. |
| **The rules** | Your own copy of the *Warhammer Fantasy Roleplay Fifth Edition* rulebook. The sheet holds names, numbers, page references and short summaries only, never the rules text. |
| **Sheet files** | `sl100.html`, `sl100.css` and `translation.json` from this repository's main folder, or from a release. |

## Install the sheet in a game

You need to be the game's creator, with Pro.

1. Download `sl100.html`, `sl100.css` and `translation.json` from the latest release on the
   [Releases page](https://github.com/AndrisArickson/WFRP5-Char-Roll20/releases/latest), under **Assets**.
   (Or open each file in the repository and use **Download raw file**. Don't copy from the page view, because
   GitHub may wrap or change long lines.)
2. Open your game's page on Roll20 (not the tabletop), then **Settings → Game Settings**.
3. Under **Character Sheet Template**, choose **Custom**. The sheet editor appears, with tabs for **HTML Layout**,
   **CSS Styling** and **Translation**.
4. Paste the files in, each into its own tab, replacing everything there:
   - all of `sl100.html` into **HTML Layout**;
   - all of `sl100.css` into **CSS Styling**;
   - all of `translation.json` into **Translation**.
5. **Legacy Sanitization:** leave this box **unticked**. The sheet was tested with it unticked. Its CSS
   writes out Roll20's `sheet-` class prefix, and its `sheet.json` says `"legacy": true` for Roll20's
   own sheet list.
6. Press **Save Changes**. Roll20 should say "Your changes were saved successfully."
7. Open the game. Open a character, or make one. On the **Advances** tab, the Careers panel ends with a line
   that should say **"Sheet scripts running (version 2.11.0)."** If it says the scripts have not run, close the character and open it
   again once.

**Check the paste:** the HTML file is about 1.17 million characters. A paste that stops early leaves a sheet
with missing tabs or buttons that do nothing. If that happens, paste again from the raw file.

## Update to a new version

1. Paste the new files into the sheet editor as in steps 2-6 above.
2. Reload the game.
3. Open each character once. The sheet upgrades a character's data the first time it is opened under a new
   version, and the version line then shows the new number.

The sheet doesn't delete characters or their data when it upgrades. Still, before a big update, try it in a
copy of your game first, or move a test character there with Roll20's Transmogrifier.

## Where things are

The tab bar sits under the header: **Main**, **Combat**, **Magic** and **Advances**, plus a gear icon for
**Settings**. Roll20 adds its own **Bio & Info** and **Attributes & Abilities** tabs.

**Header:** the character's name, species, class and career. Until a career is added, the career line reads
"Add your first career on the Advances tab".

| Tab | What's on it |
|---|---|
| **Main** | Characteristics (Initial, Advances, Modifier, Current). Fate & Fortune, Movement and Experience. Basic Skills and Advanced Skills (click a name to roll). Talents. Conditions, Psychology, and Corruption & Mutations, with the Corruption threshold. Ambitions and Party. |
| **Combat** | A Controls row (Initiative, Dodge, Endurance, Intuition, Perception, Cool), Advantage and Wounds, Critical Wounds, Armour and Armour Points, Weapons (click a weapon to attack), Trappings, Encumbrance and Wealth. |
| **Magic** | Spells & Prayers in one list, with a lore filter, **Sort by lore**, and a **Cult** box with **Add cult Blessings**. Sin is at the bottom. The **"Outside the core rules (GM's call)"** box appears here only when it applies. |
| **Advances** | Careers (with the Career Advancement Tracker under them), Species (with the regional species), Granted Skills & Talents, Character Creation help, Experience, Experience Awards and Experience Spends (with the career step logger). |
| **Settings** (gear) | General settings, Roll Options (Initiative, Whisper to GM), Combat Options, Custom Modifiers, and the **NPC** tick. |

**Row settings:** most list rows (talents, weapons, spells, careers) have a small gear or toggle at the left.
It opens the row's settings, which include the libraries:
- the **talent library** fills a talent's details and modifiers;
- the **spell library** and **prayer library** fill a spell's or prayer's CN, Range, Target and Duration.

**NPCs:** tick **NPC** on the Settings tab. The sheet switches to a compact NPC layout. Enter characteristics,
skills, traits and attacks through the NPC's gear, and tick **Show Skills** to list its skills.

## How rolls work

The sheet uses the Fifth Edition test (core rulebook pp130-131):
- **Success Levels:** SL is the tens digit of your target minus the tens digit of the roll.
- **Difficulty:** it adds to or takes away SL (Challenging is +0). It doesn't change the target number.
- **Advantage and Disadvantage:** Advantage lets you swap the roll's digits if that's better; Disadvantage
  makes you swap them if that's worse. Each extra source is ±1 SL.
- **Doubles** (11, 22 ... 00): a Critical on a success, a Fumble on a failure.

Each roll asks three things:
1. Difficulty;
2. Advantage or Disadvantage (a number, + or −);
3. any other SL modifier.

The card shows the roll, target, outcome and SL. Its box is green for a success and red for a failure.

**Attack cards** add:
- the hit location (the roll's digits reversed);
- the damage (Weapon Damage + SL);
- for melee, the Opposed line: the higher SL wins.

**Spell cards** add Cast or Not cast against the CN, and the Overcast SL. They ask for any Channelled SL.
**Prayer cards** check Sin and Wrath of the Gods, and Sin drops by 1 when Wrath strikes. Wrath comes when the
roll's last digit is at or under your Sin (p218). With Advantage or Disadvantage the digits may be swapped,
and the sheet picks the reading with the better SL. If the other reading would change whether Wrath
strikes, the card says so. With Advantage the swap is your choice (p130).

The roll itself is Roll20's own 1d100, made through Roll20's custom roll parsing. The sheet only works out the
SL and outcome from it.

## Unusual characters: gifts, extras and career changes

Long campaigns produce characters the core rules don't expect:
- a gift from a god;
- a second god, or a second wind of magic;
- a skill or talent learned outside the career;
- a knightly order of their own.

The sheet's rule is to **record these, never refuse them.** The GM decides what's allowed.

- **A spell or prayer from anywhere:** each row can take any lore, Blessing or Miracle from the libraries.
  Give it a **Source** (for example "Gift of Rhya, session 12"); the source shows in the list and on the card.
- **Witch!:** tick **Learned through Witch!** on the spell's row. Language (Magick) then counts as a Basic Skill
  for that spell.
- **No Advances in the casting skill:** the card adds a note, because Advanced Skills normally need one Advance
  (p109). It still rolls.
- **"Outside the core rules (GM's call)":** this box on the Magic tab lists combinations the core rules don't
  allow:
  - two Bless or two Invoke talents;
  - a priest talent alongside arcane magic, Channelling or Magic Resistance;
  - two Arcane Lores;
  - a Dark Lore with an Arcane Lore.

  It blocks nothing. Tick **GM approved: hide this** once your GM has ruled.
- **A second god's Blessings:** choose that cult in the **Cult** box and press **Add cult Blessings** again.
  It adds only the Blessings you don't have yet.
- **Skills and talents from outside your career:** add a row to **Granted Skills & Talents** (Advances tab).
  Pick what granted it and give a reason:
  - a granted **talent** is free, whatever granted it;
  - a granted **skill** counts as a career skill, so its Advances cost the normal career XP;
  - **Gift (free)** makes a skill's Advances free as well, for a gift of the gods or a GM award;
  - free Advances count first, so paid Advances in the same skill cost what they would after them (as for
    species Advances);
  - **Bought outside career** costs XP as the book says: double for a skill's Advances (p44), and the normal
    100 XP per rank for a talent (Unusual Learning, p201).
  - granted rows apply at once, without **Update**. Deleting a granted skill row takes back its Advances. Advances you typed in by
    hand on a skill the sheet never set are left alone. Deleting a granted talent sets its Talents row to
    0 ranks; the row keeps its notes, and you can delete it yourself.
- **Non-Career Advances** (Settings): for Advances from outside any career. Each characteristic and skill row has
  a **Cost**: Free (the default), Career cost, or Double (p44, the book's non-career price). The GM decides.
- **Career and class changes:** under **Experience Spends**, choose:
  - Advance Career (100 XP, p196);
  - Change Career within your Class (100 XP, p197);
  - Change Career to a new Class (200 XP, p197).

  Describe how it came about (a sponsor, a trainer, an introduction), then press **Log XP spend**. This adds
  an ordinary line you can edit or delete. Nothing has to be ticked or paid first.

## State of play and known risks

**The baseline.** As of 29 December 2026, the sheet was tested on:

| Item | Tested with |
|---|---|
| Roll20 tabletop | The current Roll20 tabletop (the engine Roll20 called "Jumpgate" during its beta; newly created games use it). Older games marked **Legacy** by Roll20 were not tested. |
| Sheet type | A **Custom** sheet: HTML + CSS + translation pasted into the game's sheet editor. It is a "legacy" sheet in Roll20's terms (`"legacy": true`), not a Beacon sheet. |
| Roll20 features used | Sheet workers, action buttons, repeating sections, roll templates, translation (i18n) keys, and **custom roll parsing** (`startRoll` / `finishRoll`). |
| Browser | Google Chrome 159 on Linux (desktop). |
| Legacy Sanitization | Unticked. |
| Rules | *Warhammer Fantasy Roleplay Fifth Edition* core rulebook (Cubicle 7), the PDF of 27 October 2026. Page references are to that PDF. Regional species are from *Salzenmund: City of Salt and Silver* (4e), adapted. |
| Based on | The *Warhammer Fantasy Roleplay 4e Official* sheet in Roll20's character sheet repository. Attribute names follow it, so 4e characters can be carried over. |

**What could break later.**
- **Roll20 changes:** Roll20 is moving its sheets toward newer systems ("Beacon"). If it ever retires custom
  legacy sheets, sheet workers or custom roll parsing, parts of this sheet will stop working. The likely
  first sign is buttons that don't roll, or rolls without an SL.
- **New printings of the book:** page numbers or rules may change. Where a page number is cited, the
  27 Oct 2026 PDF is meant.
- **Character data:** characters are stored by Roll20, not by this sheet. Changing to a different sheet in
  Game Settings doesn't delete them, but the other sheet may not show them.
- **Slow-loading characters:** the current tabletop loads a character's data only when something asks for
  it. If a sheet opens with blank values, close it and open it again after a moment, and don't type into it
  until its values show.

**If something stops working:** compare today's date with the date at the top of this guide. Check the
repository for a newer version, then report it (below), saying which Roll20 tabletop your game uses and what
the browser console shows.

## Getting help and reporting problems

Open an issue on the GitHub repository. Include:
- the sheet version (the "Sheet scripts running" line, at the end of the Careers panel on the Advances tab);
- your browser;
- whether your game is a **Legacy** game;
- what you did, what you expected and what happened;
- any red errors from the browser console (press F12, then open the **Console** tab).

---

*Unofficial fan project, not endorsed by Games Workshop or Cubicle 7. Warhammer Fantasy Roleplay and
associated names and logos are trademarks of Games Workshop Limited, used under licence by Cubicle 7
Entertainment Ltd. See [README.md](../README.md) for licences.*
