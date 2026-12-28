// Generates the WFRP 5e rules data the sheet uses (species, careers, talents,
// skills, random talent table).
//
//   npm run gen
//
// Inputs (committed, public: names, numbers, page refs and our own summaries):
//   data/rules-5e.json      skills, talents and careers as read from the rulebook
//                           by tools/extract_rules.py (no rules text)
//   data/species-5e.json    species, random talent table, class trappings (by hand)
//   data/summaries.json     one-line summaries written for this sheet
//   data/talent-rules.json  ranks, characteristic bonuses and granted skills
//   data/spells-5e.json     spell statistics (lore, CN, Range, Target, Duration, page)
//                           read by tools/extract_spells.py (no rules text)
//   data/prayers-5e.json    Blessings (with cults) and Miracles by deity, same tool
// Optional (private, gitignored, never commit):
//   build/private/rules-text.json   full rules text from YOUR OWN rulebook PDF
//                                   (python3 tools/extract_rules.py <pdf>). When it is
//                                   present the talent cards carry the book's text
//                                   instead of the summaries. Set WFRP_PUBLIC=1 to
//                                   ignore it, as for any build you share or commit.
//   build/private/spells-text.json  spell descriptions, from tools/extract_spells.py;
//                                   same rules as rules-text.json.
//
// Outputs:
//   src/js/data/sl100-data.js     data for the sheet workers
//   src/pug/sl100-data.pug        the same data for the Pug templates
//   docs/data-report.md           counts, and every gap or mismatch found
//
// (The output files and the sl100Data variable keep their SL100 names so the
// engine needs no renaming.)

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));

const rules = readJson("data/rules-5e.json");
const speciesFile = readJson("data/species-5e.json");
const summaries = readJson("data/summaries.json");
const talentRules = readJson("data/talent-rules.json");

const privateFile = path.join(root, "build", "private", "rules-text.json");
const usePrivate = !process.env.WFRP_PUBLIC && fs.existsSync(privateFile);
const privateText = usePrivate ? JSON.parse(fs.readFileSync(privateFile, "utf8")) : null;

const report = { gaps: [], mismatches: [], notes: [] };
const gap = (text) => report.gaps.push(text);
const mismatch = (text) => report.mismatches.push(text);

// Typographic clean-up of names read from the PDF: curly apostrophes, words split
// across a line ("Stout- hearted"), spacing.
const clean = (text) => (text || "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/(\w)- (\w)/g, "$1-$2")
    .replace(/(\w)\/ (\w)/g, "$1/$2")
    .replace(/\s+/g, " ")
    .trim();

// Split a comma-separated list, ignoring commas inside brackets.
const splitList = (text) => {
    const out = [];
    let depth = 0;
    let current = "";
    for (const ch of clean(text)) {
        if (ch === "(") depth++;
        if (ch === ")") depth = Math.max(0, depth - 1);
        if (ch === "," && depth === 0) { out.push(current); current = ""; }
        else current += ch;
    }
    out.push(current);
    return out.map(item => item.trim().replace(/\.$/, "").trim()).filter(Boolean);
};

// Split "A or B" choices, ignoring " or " inside brackets.
const splitOr = (text) => {
    const out = [];
    let depth = 0;
    let current = "";
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === "(") depth++;
        if (ch === ")") depth = Math.max(0, depth - 1);
        const or = text.slice(i).match(/^\s+or\s+/i);
        if (depth === 0 && or && current.trim()) {
            out.push(current.trim());
            current = "";
            i += or[0].length - 1;
            continue;
        }
        current += ch;
    }
    if (current.trim()) out.push(current.trim());
    return out;
};
const OR = " or ";

const baseName = (name) => clean(name).split("(")[0].trim().toLowerCase();

const CHAR_ATTR = {
    WS: "weapon_skill", BS: "ballistic_skill", S: "strength", T: "toughness", I: "initiative",
    Ag: "agility", Dex: "dexterity", Int: "intelligence", WP: "willpower", Fel: "fellowship",
};

// ---------------------------------------------------------------- skills

const privateSkills = privateText ? new Map(privateText.skills.map(s => [clean(s.name), s])) : null;
const skills = rules.skills.map(s => {
    const name = clean(s.name);
    const summary = summaries.skills[name] || "";
    if (!summary) gap(`skill "${name}" has no summary in data/summaries.json`);
    const full = privateSkills && privateSkills.get(name);
    return {
        name,
        characteristic: CHAR_ATTR[s.characteristic],
        type: s.type,
        grouped: s.grouped,
        // Only real specialisation names (the PDF sometimes runs into the next sentence).
        specialisations: s.specialisations.map(clean).filter(sp => sp.length < 30 && !/^and many more$/i.test(sp)),
        page: s.page,
        text: full ? `${full.text.join("\n\n")} (p. ${s.page})` : `${summary} (WFRP 5e p. ${s.page})`,
    };
});

// ---------------------------------------------------------------- talents

const privateTalents = privateText ? new Map(privateText.talents.map(t => [clean(t.name), t])) : null;
const talents = rules.talents.map(t => {
    const name = clean(t.name);
    const extra = talentRules.talents[name] || {};
    const summary = summaries.talents[name] || "";
    if (!summary) gap(`talent "${name}" has no summary in data/summaries.json`);
    const full = privateTalents && privateTalents.get(name);
    return {
        name,
        group: "General",
        max: String(extra.max || 1),
        tests: extra.tests || "",
        mods: extra.mods || "",
        grants: extra.grants || [],
        variants: [],
        page: t.page,
        summary,
        text: full ? `${full.text.join("\n\n")} (p. ${t.page})` : `${summary} (WFRP 5e p. ${t.page})`,
    };
});
Object.keys(talentRules.talents).forEach(name => {
    if (!talents.some(t => t.name === name)) mismatch(`data/talent-rules.json names "${name}", which is not a talent in the rulebook`);
});
const talentNames = new Set(talents.map(t => baseName(t.name)));
const talentRenames = talentRules.renames || {};
const renameTalent = (name) => {
    const n = clean(name);
    if (talentRenames[n]) return talentRenames[n];
    const base = n.split("(")[0].trim();
    return talentRenames[base] ? n.replace(base, talentRenames[base]) : n;
};

// ---------------------------------------------------------------- species

// Regional variants (data/species-5e.json "variants"): the Salzenmund species,
// adapted from the 4e Salzenmund book (docs/5E-ADVANCES-AND-SALZENMUND.md). Each
// takes everything it doesn't set from its base species.
const speciesEntries = [
    ...speciesFile.species,
    ...(speciesFile.variants || []).map(v => {
        const base = speciesFile.species.find(sp => sp.name === v.variant_of);
        if (!base) throw new Error(`species variant ${v.name}: no base species ${v.variant_of}`);
        return Object.assign({}, base, v, {notes: [...(base.notes || []), ...(v.notes || [])]});
    }),
];

const species = speciesEntries.map(sp => {
    const modifiers = {};
    Object.entries(sp.base).forEach(([abbr, value]) => { modifiers[CHAR_ATTR[abbr]] = value; });
    const speciesTalents = sp.talents.map(t => splitOr(t).map(renameTalent).join(OR));
    speciesTalents.forEach(t => splitOr(t).forEach(option => {
        if (!talentNames.has(baseName(option))) mismatch(`${sp.name}: species talent "${option}" is not a talent in the rulebook`);
    }));
    return {
        name: sp.name,
        status: sp.variant_of ? "regional" : "5e",
        variant_of: sp.variant_of || "",
        page: sp.page,
        modifiers,
        talents: speciesTalents,
        random_talents: sp.random_talents,
        skills: sp.skills,
        languages: sp.languages,
        movement: sp.movement,
        fate: sp.fate,
        fortune: sp.fortune,
        size: "",
        natural_weapons: "",
        traits: "",
        notes: [
            sp.variant_of
                ? `${sp.name}: ${sp.source}. Otherwise as ${sp.variant_of}, WFRP 5e p. ${sp.page}. Age ${sp.age}, height ${sp.height}.`
                : `${sp.name}, WFRP 5e p. ${sp.page}. Age ${sp.age}, height ${sp.height}.`,
            `Languages: ${sp.languages.join(", ")} at six Advances (+30).`,
            ...(sp.notes || []),
        ],
        gap: [],
    };
});

const randomTable = speciesFile.random_talents.map(row => ({ roll: row.roll, talent: renameTalent(row.talent) }));
randomTable.forEach(row => {
    if (!talentNames.has(baseName(row.talent))) mismatch(`random talent "${row.talent}" (${row.roll}) is not a talent in the rulebook`);
});
const covered = new Array(101).fill(0);
randomTable.forEach(row => {
    const [lo, hi] = row.roll.split("-").map(n => (n === "00" ? 100 : Number(n)));
    for (let i = lo; i <= (hi || lo); i++) covered[i]++;
});
const holes = covered.slice(1).map((n, i) => (n === 1 ? null : `${i + 1}:${n}`)).filter(Boolean);
if (holes.length) mismatch(`random talent table does not cover 01-00 exactly once: ${holes.join(", ")}`);

// ---------------------------------------------------------------- careers

const SKILL_NAMES = new Set(skills.map(s => s.name.toLowerCase()));
const careers = rules.careers.map(c => {
    const name = clean(c.name).replace(/\b(\w)(\w*)/g, (m, a, b) => a.toUpperCase() + b.toLowerCase());
    const scheme = {};
    Object.entries(c.advances).forEach(([abbr, level]) => { scheme[CHAR_ATTR[abbr]] = level; });
    if (Object.keys(scheme).length !== 6) gap(`${name}: advance scheme has ${Object.keys(scheme).length} characteristics (expected 6)`);
    const levels = c.levels.map((l, i) => {
        const level = {
            level: i + 1,
            title: clean(l.name),
            status: clean(l.status),
            skills: splitList(l.skills),
            talents: splitList(l.talents).map(t => splitOr(t).map(renameTalent).join(OR)),
            trappings: splitList(l.trappings),
        };
        level.skills.forEach(skill => splitOr(skill).forEach(option => {
            if (!SKILL_NAMES.has(baseName(option))) mismatch(`${name} ${level.level}: skill "${option}" is not a skill in the rulebook`);
        }));
        level.talents.forEach(t => splitOr(t).forEach(option => {
            if (!talentNames.has(baseName(option))) mismatch(`${name} ${level.level}: talent "${option}" is not a talent in the rulebook`);
        }));
        if (level.skills.length > 10) mismatch(`${name} level ${level.level} has ${level.skills.length} skills; the sheet holds 10`);
        if (level.talents.length > 5) mismatch(`${name} level ${level.level} has ${level.talents.length} talents; the sheet holds 5`);
        return level;
    });
    if (levels.length !== 4) gap(`${name} has ${levels.length} career levels (expected 4)`);
    return { name, class: c.class, status: "5e", page: c.page, species: splitList(c.species), scheme, levels };
});

// Named versions of talents as written in species, careers and the random table
// ("Acute Sense (Sight)", "Etiquette (Soldiers)"), offered by the talent picker.
const variantSources = [
    ...species.flatMap(sp => sp.talents),
    ...careers.flatMap(c => c.levels.flatMap(l => l.talents)),
    ...randomTable.map(r => r.talent),
];
variantSources.flatMap(entry => splitOr(entry)).forEach(option => {
    const spec = (option.match(/\((.*)\)/) || [])[1];
    if (!spec || /\bany\b|\ball\b|,| or /i.test(spec)) return;
    const talent = talents.find(t => baseName(t.name) === baseName(option));
    if (!talent || talent.name.toLowerCase() === option.toLowerCase()) return;
    if (!talent.variants.some(v => v.toLowerCase() === option.toLowerCase())) talent.variants.push(option);
});
talents.forEach(t => t.variants.sort());

// ---------------------------------------------------------------- spells

// Lores in the book's order. A library entry fills the spell row; the public
// build's description is a page reference, the private build's the book's text.
const spellFile = readJson("data/spells-5e.json");
const privateSpellFile = path.join(root, "build", "private", "spells-text.json");
const privateSpells = (!process.env.WFRP_PUBLIC && fs.existsSync(privateSpellFile))
    ? new Map(JSON.parse(fs.readFileSync(privateSpellFile, "utf8")).map(sp => [clean(sp.name), sp])) : null;
const loreName = (lore) => clean(lore).replace(/^Lore of (the )?/i, "").replace(/ Spells$/i, "");
const spells = spellFile.spells.map(sp => {
    const name = clean(sp.name);
    const lore = loreName(sp.lore);
    const full = privateSpells && privateSpells.get(name);
    return {
        name, lore, cn: sp.cn, range: clean(sp.range), target: clean(sp.target), duration: clean(sp.duration), page: sp.page,
        text: full && full.description ? `${full.description} (p. ${sp.page})` : `${lore === "Petty" || lore === "Arcane" ? `${lore} spell` : `Lore of ${lore}`}: see the WFRP 5e core rulebook p. ${sp.page}.`,
    };
});
const spellLores = [...new Set(spells.map(sp => sp.lore))];

// Prayers (Chapter 7): the 19 Blessings with the cults that have each (p220), and
// each cult's Miracles. Same public/private rule as spells.
const prayerFile = readJson("data/prayers-5e.json");
const privatePrayerFile = path.join(root, "build", "private", "prayers-text.json");
const privatePrayerText = (!process.env.WFRP_PUBLIC && fs.existsSync(privatePrayerFile)) ? JSON.parse(fs.readFileSync(privatePrayerFile, "utf8")) : null;
const privatePrayers = privatePrayerText ? new Map([...privatePrayerText.blessings, ...privatePrayerText.miracles].map(pr => [clean(pr.name), pr])) : null;
const prayerText = (name, page, fallback) => {
    const full = privatePrayers && privatePrayers.get(name);
    return full && full.description ? `${full.description} (p. ${page})` : `${fallback}: see the WFRP 5e core rulebook p. ${page}.`;
};
const prayers = [
    ...prayerFile.blessings.map(b => ({kind: "Blessing", name: clean(b.name), deity: "", deities: b.deities, range: clean(b.range),
        target: clean(b.target), duration: clean(b.duration), page: b.page, text: prayerText(clean(b.name), b.page, "Blessing")})),
    ...prayerFile.miracles.map(m => ({kind: "Miracle", name: clean(m.name), deity: m.deity, deities: [m.deity], range: clean(m.range),
        target: clean(m.target), duration: clean(m.duration), page: m.page, text: prayerText(clean(m.name), m.page, `Miracle of ${m.deity}`)})),
];
const deities = Object.keys(prayerFile.cults);

// ---------------------------------------------------------------- output

const counts = { skills: skills.length, talents: talents.length, careers: careers.length, species: species.length, spells: spells.length, prayers: prayers.length };
const expected = { skills: 45, talents: 166, careers: 64, species: 9, spells: 146, prayers: 79 };
Object.keys(expected).forEach(k => {
    if (counts[k] !== expected[k]) mismatch(`${counts[k]} ${k}; the 27 Oct 2026 rulebook has ${expected[k]}`);
});

const data = {
    generated_from: [path.basename(rules.source || "rulebook"), "data/species-5e.json", "data/summaries.json", "data/talent-rules.json", "data/spells-5e.json", "data/prayers-5e.json"],
    full_text: usePrivate || !!privateSpells || !!privatePrayers,
    source_counts: { talent_entries: talents.length, species_headings: species.length, skill_entries: skills.length, career_entries: careers.length },
    species,
    careers,
    talents: talents.map(({ summary, ...t }) => t),
    skills,
    random_talents: randomTable,
    spells,
    spell_lores: spellLores,
    prayers,
    deities,
    species_table: speciesFile.species_table,
    class_trappings: speciesFile.class_trappings,
    starting_wealth: speciesFile.starting_wealth,
};

const json = JSON.stringify(data);
const banner = (usePrivate || privateSpells || privatePrayers)
    ? "PRIVATE BUILD: contains rulebook text from build/private. Never commit or share."
    : "Public build: names, numbers, page refs and our own summaries only.";
fs.writeFileSync(path.join(root, "src/js/data/sl100-data.js"),
    `// GENERATED by scripts/gen-data.js. Do not edit by hand. ${banner}\nconst sl100Data = ${json};\n`);
fs.writeFileSync(path.join(root, "src/pug/sl100-data.pug"),
    `//- GENERATED by scripts/gen-data.js. Do not edit by hand. ${banner}\n- const sl100Data = ${json};\n`);

const md = [
    "# WFRP 5e data generation report",
    "",
    "Generated by `scripts/gen-data.js` from `data/` (see the header of that script).",
    usePrivate ? "**This run used the private full text from build/private: do not commit the generated files.**" : "Public run: no rulebook text.",
    "",
    "| Data | Count |",
    "|---|---|",
    `| Species | ${species.length} |`,
    `| Careers | ${careers.length} (${[...new Set(careers.map(c => c.class))].length} classes) |`,
    `| Talents | ${talents.length} |`,
    `| Skills | ${skills.length} |`,
    `| Random talent table rows | ${randomTable.length} |`,
    `| Spells | ${spells.length} (${spellLores.length} lores) |`,
    `| Prayers | ${prayers.filter(p => p.kind === "Blessing").length} Blessings, ${prayers.filter(p => p.kind === "Miracle").length} Miracles (${deities.length} cults) |`,
    "",
    `## Gaps (${report.gaps.length})`, "",
    ...report.gaps.map(g => `- ${g}`), "",
    `## Mismatches (${report.mismatches.length})`, "",
    ...report.mismatches.map(m => `- ${m}`), "",
].join("\n");
fs.mkdirSync(path.join(root, "docs"), { recursive: true });
// The report names only data the public files already hold, so it is safe either way.
fs.writeFileSync(path.join(root, "docs/data-report.md"), md);

console.log(`gen-data: ${species.length} species, ${careers.length} careers, ${talents.length} talents, ${skills.length} skills, ${randomTable.length} random-table rows, ${spells.length} spells, ${prayers.length} prayers; ${report.gaps.length} gaps, ${report.mismatches.length} mismatches (docs/data-report.md)${usePrivate ? " [PRIVATE full text]" : ""}`);
