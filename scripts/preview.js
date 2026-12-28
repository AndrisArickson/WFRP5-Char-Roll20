// Renders the built sheet outside Roll20 and saves screenshots, so layout
// changes can be checked without uploading to a sandbox game.
//
//   node scripts/preview.js [outdir]            -> one PNG per tab + NPC + roll card
//   node scripts/preview.js --preview-png       -> regenerates preview.png
//
// Roll20 behaviour emulated here: "sheet-" class prefixing, data-i18n text
// from translation.json, attribute values written to inputs and spans, and
// repeating fieldsets expanded into repcontainer/repcontrol markup. Sheet
// workers do not run, so derived values come from the sample data below.

const fs = require("fs");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("url");

const resolvePlaywright = () => {
    const candidates = ["playwright", "/opt/node-tools/node_modules/playwright"];
    for (const candidate of candidates) {
        try { return require(candidate); } catch (error) { /* try next */ }
    }
    throw new Error("playwright is not installed (npm i -D playwright)");
};

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const sample = {
    character_name: "Hilda Brannsdottir", species: "Dwarf", class: "Warriors", career: "Soldier",
    career_level: "Recruit", career_path: "Recruit", status: "Silver 1",
    age: "62", height: "4'6\"", hair: "Copper", eyes: "Grey",
    fate: 3, fortune: 3, fortune_max: 3, species_fate: 2, species_fortune: 2, creation_accept_species: 1, creation_accept_all: 1,
    creation_warning: " ",
    species_talent_1_name: "Magic Resistance", species_talent_2_name: "Night Vision", species_talent_3_name: "Sturdy", motivation: "Win back the family hammer",
    movement: 3, walk: 6, run: 12, current_xp: 40, spent_xp: 260, total_xp: 300,
    wounds: 12, wounds_max: 14, advantage: 1, encumbrance: 5, encumbrance_max: 8,
    gold: 0, silver: 12, brass: 18, corruption_points: 3, sin: 0,
    armour_head: 0, armour_leftarm: 1, armour_rightarm: 1, armour_body: 2,
    armour_leftleg: 1, armour_rightleg: 1, armour_shield: 1, toughness_bonus: 4,
    // Stand-in for the avatar Roll20 supplies from the Bio & Info tab.
    character_avatar: "data:image/svg+xml," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect width="120" height="120" fill="#e9e6de"/>' +
        '<path d="M60 22c-14 0-22 10-22 24 0 12 6 22 14 26l-24 10c-8 4-12 12-12 22v16h88v-16c0-10-4-18-12-22l-24-10c8-4 14-14 14-26 0-14-8-24-22-24z" fill="#6d7f88"/>' +
        '<path d="M42 58c4 30 32 30 36 0" fill="#9a5a2c"/>' +
        '</svg>'),
};

// [Initial (2d10 + species), creation +6s, advances]
const chars = {
    weapon_skill: [41, 6, 5], ballistic_skill: [29, 0, 0], strength: [32, 0, 5], toughness: [42, 6, 5],
    initiative: [21, 0, 0], agility: [18, 0, 0], dexterity: [37, 0, 0], intelligence: [29, 0, 0],
    willpower: [52, 6, 0], fellowship: [17, 0, 0],
};
for (const [char, [initial, creation, adv]] of Object.entries(chars)) {
    sample[`${char}_initial`] = initial;
    sample[`${char}_creation`] = creation;
    sample[`${char}_species`] = 0;
    sample[`${char}_advances`] = adv;
    sample[`${char}_modifier`] = 0;
    sample[char] = initial + creation + adv;
    sample[`${char}_bonus`] = Math.floor((initial + creation + adv) / 10);
}

const rows = {
    talent: [{ talent_name: "Magic Resistance", talent_ranks: 1 }, { talent_name: "Night Vision", talent_ranks: 1 }, { talent_name: "Sturdy", talent_ranks: 1 }, { talent_name: "Warrior Born", talent_ranks: 1 }],
    conditions: [{ condition_name: "Fatigued", condition_ranks: 1 }],
    psychology: [{ psychology_name: "Animosity (Greenskins)" }],
    corruption: [],
    trappings: [
        { trappings_name: "Backpack", trappings_amount: 1, trappings_enc: 0 },
        { trappings_name: "Rations (days)", trappings_amount: 3, trappings_enc: 1 },
        { trappings_name: "Flask of ale", trappings_amount: 1, trappings_enc: 0 },
    ],
    armour: [{ armour_name: "Leather Jack", armour_locations_display: "Arms, Body", armour_points: 1, armour_qualities: "" }],
    weapons: [
        { weapon_name: "Hand Weapon (Axe)", weapon_group: "Basic", weapon_target_display: 57, weapon_range: "Average", weapon_damage_flat: "+SB+4", weapon_qualities: "" },
        { weapon_name: "Shield", weapon_group: "Basic", weapon_target_display: 57, weapon_range: "Very Short", weapon_damage_flat: "+SB+2", weapon_qualities: "Shield 1, Defensive" },
    ],
    criticals: [{ critical_name: "Torn Muscle", critical_location: "Left Arm", critical_wounds: 2 }],
    spells: [{ spell_name: "Blessing of Grungni", spell_lore: "Grungni", spell_display: 37, spell_cn: 0, spell_range: "Touch", spell_target: "1", spell_duration: "1 hour" }],
    careers: [{ career_name: "Soldier", career_level: "Recruit", career_status: "Silver 1" }],
    experience: [{ experience_desc: "Held the bridge at Grimfurt", experience_amount: 150 }],
    grants: [
        { grant_auto: "-talentrow", grant_type: "skill", grant_name: "Lore (Local)", grant_source: "Talent", grant_reason: "Seasoned Traveller", grant_advances: 5, grant_discount: 0 },
        { grant_type: "talent", grant_name: "Hardy", grant_source: "GM", grant_reason: "Survived the mine collapse", grant_advances: 1, grant_discount: 0 },
    ],
    experiencespent: [{ experience_desc: "Melee (Basic) +5", experience_amount: 50 }],
    knowledge: [{ specialisation_name: "Engineering", specialisation: 39 }],
    pilot: [],
    language: [{ specialisation_name: "Khazalid", specialisation: 35 }],
    attacks: [{ attack_name: "Choppa", attack_attacks: 1, attack_target: 40, attack_range: "Average", attack_damage: "+8" }],
    "npc-traits": [{ trait_name: "Armour 2" }],
};

const skillTotals = {
    athletics: 18, charm: 17, cool: 58, dodge: 18, perception: 26, gamble: 29, intimidate: 37,
    haggle: 17, endurance: 58, "consume-alcohol": 58, basic: 57, brawling: 52, intuition: 26,
    "outdoor-survival": 29, stealth: 18, trade: 42,
};

const escapeHtml = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// A resolved skill test for the roll card screenshot.
const cardValues = {
    name: "Hilda Brannsdottir", roll_name: "Melee (Basic)", roll_type: "Skill", roll: 23, target: 57,
    difficulty: 20, bonus: 0, roll_damage: 7, roll_qualities: "", roll_range: "Average",
    roll_notes: "Charging the goblin line", roll_hit_location: 1, roll_crit_location: 32,
};

// Minimal Roll20 roll-template evaluator: {{key}}, {{#key}}..{{/key}},
// {{#^key}} negation and the rollTotal/rollLess/rollGreater/rollBetween helpers.
const renderTemplate = (template, values) => {
    const num = (token) => Number(token in values ? values[token] : token);
    const test = (expression) => {
        const [helper, ...args] = expression.trim().split(/\s+/);
        switch (helper) {
            case "rollTotal()": return num(args[0]) === num(args[1]);
            case "rollLess()": return num(args[0]) < num(args[1]);
            case "rollGreater()": return num(args[0]) > num(args[1]);
            case "rollBetween()": return num(args[0]) >= num(args[1]) && num(args[0]) <= num(args[2]);
            case "rollWasCrit()": case "rollWasFumble()": return false;
            default: return expression.trim() in values;
        }
    };
    const stack = [];
    let out = "";
    for (const token of template.split(/({{[^}]*}})/)) {
        const open = token.match(/^{{#(\^?)(.*)}}$/);
        const close = token.match(/^{{\/(.*)}}$/);
        const active = stack.every(Boolean);
        if (open) stack.push(active && (open[1] ? !test(open[2]) : test(open[2])));
        else if (close) stack.pop();
        else if (active) {
            const field = token.match(/^{{(.*)}}$/);
            out += field ? escapeHtml(values[field[1]] !== undefined ? values[field[1]] : "") : token;
        }
    }
    return out;
};

const buildPage = (state) => {
    const translation = JSON.parse(read("translation.json"));
    let html = read("sl100.html");
    const css = read("sl100.css");

    // Strip sheet workers and roll templates; they are not rendered in the sheet body.
    html = html.replace(/<script type="text\/worker">[\s\S]*?<\/script>/, "");
    const templateMatch = html.match(/<rolltemplate class="sheet-rolltemplate-sl">([\s\S]*?)<\/rolltemplate>/);
    html = html.replace(/<rolltemplate[\s\S]*?<\/rolltemplate>/g, "");

    return `<!doctype html><html><head><meta charset="utf-8">
<base href="${pathToFileURL(root).href}/">
<style>
  body { margin: 0; padding: 16px; background: #6b6f75; font-family: sans-serif; }
  .charsheet { width: 840px; margin: 0 auto; background: #fff; }
  .repcontrol { overflow: hidden; padding: 2px; }
  .repcontrol button { float: left; margin-right: 4px; }
  .repcontrol .repcontrol_edit { float: right; }
  .itemcontrol { display: none; }
  button[type=roll] { background: none; border: 0; padding: 0; cursor: pointer; font: inherit; color: inherit; }
  fieldset[class^="repeating_"] { display: none; }
  .sheet-rolltemplate-sl { width: 260px; }
  #card { margin: 16px auto; width: 300px; background: #fff; padding: 8px; }
</style>
<style>${css}</style>
<style>
  /* Pictos stand-ins for the repeating section controls. */
  .charsheet .repcontrol button:before { font-family: sans-serif !important; }
  .charsheet .repcontrol button.repcontrol_add:before { content: "+" !important; }
  .charsheet .repcontrol button.repcontrol_edit:before { content: "✎" !important; }
</style></head><body>
<div class="charsheet" id="sheet">${html}</div>
<div id="card" class="sheet-rolltemplate-sl" style="display:none">${templateMatch ? renderTemplate(templateMatch[1], cardValues) : ""}</div>
<script>
(() => {
const translation = ${JSON.stringify(translation)};
const sample = ${JSON.stringify(sample)};
const rows = ${JSON.stringify(rows)};
const skillTotals = ${JSON.stringify(skillTotals)};
const state = ${JSON.stringify(state)};

const prefix = (scope) => scope.querySelectorAll("[class]").forEach(el => {
    el.className = el.className.split(/\\s+/).filter(Boolean)
        .map(c => (c.startsWith("sheet-") || c.startsWith("repeating_") || /^(repcontainer|repitem|itemcontrol|repcontrol|repcontrol_add|repcontrol_edit|btn|charsheet|inlinerollresult|fullcrit|fullfail)$/.test(c)) ? c : "sheet-" + c)
        .join(" ");
});

const setValue = (scope, name, value) => {
    scope.querySelectorAll('[name="attr_' + name + '"]').forEach(el => {
        if (el.tagName === "IMG") {
            if (value) el.setAttribute("src", value); else el.removeAttribute("src");
        } else if (el.tagName === "INPUT" && (el.type === "radio" || el.type === "checkbox")) {
            el.checked = (el.value == value);
        } else if (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA") {
            el.value = value;
            el.setAttribute("value", value);
        } else {
            el.textContent = value;
        }
    });
};

const sheet = document.getElementById("sheet");

// Expand repeating sections.
sheet.querySelectorAll('fieldset[class^="repeating_"]').forEach(fieldset => {
    const group = fieldset.className.replace("repeating_", "");
    const container = document.createElement("div");
    container.className = "repcontainer";
    container.dataset.groupname = fieldset.className;
    (rows[group] || []).forEach(data => {
        const item = document.createElement("div");
        item.className = "repitem";
        item.innerHTML = '<div class="itemcontrol"></div>' + fieldset.innerHTML;
        Object.entries(data).forEach(([key, value]) => setValue(item, key, value));
        // Show rows collapsed, as they look once a player has filled them in.
        item.querySelectorAll('[name$="_settings"]').forEach(el => { el.checked = false; el.value = "0"; el.setAttribute("value", "0"); });
        container.appendChild(item);
    });
    const control = document.createElement("div");
    control.className = "repcontrol";
    control.innerHTML = '<button class="btn repcontrol_edit">Modify</button><button class="btn repcontrol_add">+Add</button>';
    fieldset.after(container, control);
});

prefix(sheet);
prefix(document.getElementById("card"));

document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    if (key in translation) el.textContent = translation[key];
    else el.style.outline = "2px solid magenta";
});
document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    el.placeholder = translation[el.getAttribute("data-i18n-placeholder")] || "";
});

Object.entries({...sample, ...skillTotals, ...state}).forEach(([key, value]) => setValue(sheet, key, value));

// Roll20 supplies the Pictos icon font; stand in with Unicode glyphs here.
const pictos = {y: "⚙", "&": "+", p: "✎", w: "❝", "}": "›", "{": "‹", "#": "✕"};
document.querySelectorAll("#sheet *").forEach(el => {
    const style = getComputedStyle(el);
    if (/pictos/i.test(style.fontFamily) && el.children.length === 0 && pictos[el.textContent.trim()]) {
        el.textContent = pictos[el.textContent.trim()];
        el.style.fontFamily = "sans-serif";
    }
});

if (state.card) document.getElementById("card").style.display = "block";
})();
</script></body></html>`;
};

const main = async () => {
    const { chromium } = resolvePlaywright();
    const args = process.argv.slice(2);
    const browser = await chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? {} : {});
    const shoot = async (state, file, selector = "#sheet") => {
        const page = await browser.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 1 });
        page.on("pageerror", error => console.error(`page error: ${error.message}`));
        // Loaded from a file (not setContent) so local art paths like "art/logo.png" resolve.
        const pageFile = path.join(os.tmpdir(), `sl100-preview-${process.pid}.html`);
        fs.writeFileSync(pageFile, buildPage(state));
        await page.goto(pathToFileURL(pageFile).href, { waitUntil: "networkidle" }).catch(() => {});
        fs.unlinkSync(pageFile);
        await page.waitForTimeout(300);
        await page.locator(selector).screenshot({ path: file });
        await page.close();
        console.log(`saved ${file}`);
    };

    if (args.includes("--preview-png")) {
        await shoot({ nav: "main", npc: "0" }, path.join(root, "preview.png"));
    } else {
        const outdir = args[0] || path.join(root, "screenshots");
        fs.mkdirSync(outdir, { recursive: true });
        for (const nav of ["main", "combat", "force", "advances", "settings"]) {
            await shoot({ nav, npc: "0" }, path.join(outdir, `pc-${nav}.png`));
        }
        await shoot({ nav: "main", npc: "on", skill_flag: "on", trapping_flag: "on" }, path.join(outdir, "npc.png"));
        await shoot({ card: true }, path.join(outdir, "rolltemplate.png"), "#card");
    }

    await browser.close();
};

main().catch(error => { console.error(error); process.exit(1); });
