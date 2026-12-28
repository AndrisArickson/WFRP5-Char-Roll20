# Changelog

Dates are when each version was finished. "Tested" means it passed a test pass in a Roll20 game.
Page numbers refer to the WFRP 5e core rulebook PDF of 27 October 2026.

## 2.11.0 (29 Dec 2026), release
The first release for play. It is 2.10.10, tested in retests 11 to 20 on the current Roll20 tabletop, with only
the version number changed. Since 2.9.3 it adds:
- spells, prayers and miracles from outside a character's tradition (Source, Witch!), and a magic notice that
  records unusual combinations for the GM without refusing them;
- Granted Skills & Talents with Gift (free) and Bought outside career, applied at once and taken back when
  deleted;
- a Cost choice on Non-Career Advances (Free, Career cost, Double);
- a career step logger for career and class changes;
- a Pray card note when the Advantage digit swap changes Wrath of the Gods;
- no writes to a character before Roll20 has loaded its data;
- 4e roll options removed, and fixes from a code review.

## 2.10.10 (28 Dec 2026), tested in retest 20
- The Non-Career Advances help line and Cost options show their text, not their translation keys (retest 19).
  The build now fails if a translation key has no text yet.

## 2.10.9 (28 Dec 2026), tested in retest 19 (label fix in 2.10.10)
- **Non-Career Advances (Settings) have a Cost choice.** Each characteristic and each skill row can be **Free** (the
  default, for a GM award or gift: nothing changes unless it's set), **Career cost**, or **Double (p44)**, the
  book's non-career price. Paid Advances sit on top of any career Advances in the same characteristic or skill.
  The GM decides; the sheet only does the sums.

## 2.10.8 (28 Dec 2026), tested in retest 18
From retest 17 (2.10.7 passed apart from these):
- **Granted Skills & Talents apply at once**, without pressing Update. A grant is recorded when it's added and
  taken back when it's deleted. Before, deleting a grant before pressing Update left its talent at rank 1.
- **A talent at 0 ranks no longer counts in the magic notice.** The check compared Roll20's number 0 with the
  text "0". A talent with a blank rank still counts. The same kind of check on a spell's CN was fixed too.

## 2.10.7 (28 Dec 2026), tested in retest 17 (fixes in 2.10.8)
From retest 16 (2.10.6 passed apart from these):
- **Removing a granted or career talent takes back its ranks.** Its row in the Talents list goes to 0 ranks. The
  row stays, with any description and notes, so the player can delete it or keep it. A talent row at 0 ranks no
  longer counts in the magic notice. Rows left over from before this version are not changed automatically.
- Opening a character the first time after this update recalculates its skill totals, which clears a total
  left stale by an edit outside the sheet.
- The "Witch! spell" tick box now really sits by its label (Roll20's own styles were stretching it).
- Roll card notes show up to about twice as much text before scrolling, so a Pray card's Wrath and swap lines fit.

## 2.10.6 (28 Dec 2026), tested in retest 16 (fixes in 2.10.7)
From retest 15 (2.10.3 to 2.10.5 all passed apart from these):
- **Magic notice:** Channelling now counts from the nine fixed winds (Azyr to Ulgu) as well as custom
  Channelling rows.
- **Removing a grant takes back its Advances.** The sheet now remembers which skills it set from careers,
  species and grants. When one of those goes, Update sets its Advances back to 0. Advances typed in by hand
  on a skill the sheet never set are left alone. Advances left over from before this version are not
  cleared automatically.
- The "Witch! spell" tick box sits by its label.

## 2.10.5 (28 Dec 2026), tested in retest 15
- **Pray with Advantage or Disadvantage:** when the other reading of the dice (swapped, or as rolled) would
  change whether Wrath of the Gods strikes, the card says so. It shows that roll, its outcome and SL. It also
  says that with Advantage the swap is the player's choice (p130), and that with Disadvantage whether Wrath
  counts as "worse" is the GM's call. If the card's reading lowered Sin, it says to put Sin back by hand when
  the other reading is chosen.

## 2.10.4 (28 Dec 2026), tested in retest 15 (one fix in 2.10.6)
From a code review of 2.10.2:
- **Magic notice:**
  - Channelling now counts from the Channelling skill rows (it read an attribute that doesn't exist);
  - talents given in Granted Skills & Talents count too;
  - "GM approved: hide this" covers only the notice the GM saw: a different notice shows again.
- **XP:** species talents count as free ranks in the XP sum (no total changes, as talents cost a flat 100 XP),
  and the XP recalculations now run after their values are saved.
- **Settings:**
  - "Whisper Rolls to GM: On" in the game's default settings now really whispers;
  - removed the 4e options Query Difficulty, Query Additional Bonuses and Automatic Success & Failure, which
    no 5e test used.

## 2.10.3 (28 Dec 2026), tested in retest 15
- **Fix:** opening a character before Roll20 had loaded its data could create duplicate
  `corruption_threshold` and `corruption_over` attributes. The values are refreshed on open only once the
  data is loaded, and written only when they change.
- **Witch! label:** shortened to "Witch! spell".

## 2.10.2 (28 Dec 2026), tested
Fixes from the 2.10.1 test pass:
- **Witch!:** the "Learned through Witch!" tick shows on spells, not on prayers.
- **GM approved:** the "GM approved: hide this" tick stays on the Magic tab after hiding the notice, so it
  can be unticked.
- **Granted Skills & Talents:** new "Gift (free)" source, whose skill Advances cost no XP. The help text now
  says that other granted skills cost career XP.
- **Tracker boxes:** bigger visible Career Advancement Tracker boxes.
- **Log XP spend:** the button looks like a button.

## 2.10.1 (28 Dec 2026), tested (two fixes in 2.10.2)
- **Granted Skills & Talents:** new "Bought outside career" source. A skill's Advances cost double XP (p44);
  a talent costs 100 XP per rank (Unusual Learning, p201). (Other granted skills cost career XP; a free
  source came in 2.10.2.)
- **Experience Spends:** a career step logger for Advance Career (100 XP, p196) and Change Career (100 XP in
  your Class, 200 XP to another, p197). It adds an editable line and requires nothing first.
- **Fix:** granted rows' source was ignored when working out XP.

## 2.10.0 (28 Dec 2026), tested
- **Spell and prayer rows:** a Source field, shown in the list and on the card.
- **Witch!:** a "Learned through Witch!" tick on spell rows.
- **Casting notes:** cards note when Language (Magick) or Pray has no Advances (p109). They never block the roll.
- **Magic tab notice:** "Outside the core rules (GM's call)" lists combinations the core rules don't allow
  (two gods, priest and wizard, two lores). It has a "GM approved: hide this" tick.

## 2.9.3 (28 Dec 2026), tested
- Bigger Career Advancement Tracker boxes.

## 2.9.2 (28 Dec 2026), tested
- **NPCs:** Skills list Melee and Ranged specialisations, and the skill buttons have their style back.
- **Version stamp:** ticking NPC records the sheet version.
- **NPC attack cards:** they say Melee (…) or Ranged (…).

## 2.9.1 (28 Dec 2026), tested
- **Strong Back:** a second rank gives +3 Encumbrance (p125).
- **Talent modifiers:** they can vary by rank, and changing Ranks re-applies them.

## 2.9.0 (28 Dec 2026), tested
- **Career Advancement Tracker:** 10, 12 and 14 boxes to levels 2, 3 and 4 (p196).
- **Corruption threshold:** WPB + TB, with a warning when exceeded (p188).

## 2.8.0 (28 Dec 2026), tested
- **Salzenmund regional species:** Human (Nordlander), Human (Salzenmunder), Dwarf (Cragforge Clan) and
  Dwarf (Grumsson Clan). These are adapted from *Salzenmund: City of Salt and Silver* (4e).

## 2.7.1 (28 Dec 2026), tested
- **Header:** career placeholder text.
- **Cards:** darker card labels.
- **Skill summaries:** checked against pp111-114.

## 2.7.0 (27 Dec 2026), tested
- **NPCs:** characteristic, skill and attack rolls use the 5e test.
- **Combat tab:** the buttons use the 5e test.

## 2.6.0 (27 Dec 2026), tested
- **5e weapon attacks:** hit location, Weapon Damage + SL, an Opposed line for melee, and Critical and
  Fumble notes.

## 2.5.0 (27 Dec 2026), tested
- **5e characteristic and skill tests:** Difficulty as SL, Advantage digit swap, Criticals and Fumbles.

## 2.4.x (27 Dec 2026), tested
- **Priests:**
  - Blessings and Miracles, and the prayer library;
  - Add cult Blessings;
  - Pray with extra effects;
  - Sin and Wrath of the Gods (pp217-222).
- **Card fixes:** box colours, layout.

## 2.3.x (25-26 Dec 2026), tested
- **5e casting:** Language (Magick) against the CN, Channelled SL, Overcasting, Critical Casting and
  Fumbles.
- **Spell library.**

## Earlier (20-24 Dec 2026)
- **Starting point:** the SL100 / WFRP 4e Official sheet engine.
- **5e data:** species, careers, talents and skills, with page references and summaries in our own words.
- **Look:** a 5e-style theme.
- **Creation:** character creation help.
- **XP:** 5e XP costs.
