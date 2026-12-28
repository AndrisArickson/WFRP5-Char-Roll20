const slModule = ( () => {

    // Global Variables

    const sl = {
        sheet_version: "2.10.10",

        characteristics: [
            "weapon_skill",
            "ballistic_skill",
            "strength",
            "toughness",
            "initiative",
            "agility",
            "dexterity",
            "intelligence",
            "willpower",
            "fellowship"
        ],

        characteristics_short: [
            "WS",
            "BS",
            "S",
            "T",
            "I",
            "Ag",
            "Dex",
            "Int",
            "WP",
            "Fel"
        ],

        // Skill attributes (Skills page; see src/pug/abstracts.pug).
        skills: [
            "animal-care",
            "animal-training",
            "channelling",
            "evaluate",
            "heal",
            "language",
            "lore",
            "perform",
            "pick-lock",
            "play",
            "pray",
            "ranged",
            "research",
            "sail",
            "secret-signs",
            "set-trap",
            "sleight-of-hand",
            "swim",
            "track",
            "trade",
            "art",
            "athletics",
            "bribery",
            "charm",
            "charm-animal",
            "climb",
            "consume-alcohol",
            "cool",
            "dodge",
            "drive",
            "endurance",
            "entertain",
            "gamble",
            "gossip",
            "haggle",
            "intimidate",
            "intuition",
            "leadership",
            "melee",
            "navigation",
            "outdoor-survival",
            "perception",
            "ride",
            "row",
            "stealth"
        ],

        // Weapon groups: the Melee and Ranged specialisations.
        weapon_specialisations: [
            "basic",
            "brawling",
            "cavalry",
            "fencing",
            "flail",
            "parry",
            "polearm",
            "two-handed",
            "blackpowder",
            "bow",
            "crossbow",
            "engineering",
            "entangling",
            "explosives",
            "sling",
            "throwing"
        ],

        // Channelling winds a spell can be rolled against (besides Language (Magick)).
        winds: [
            "azyr",
            "aqshy",
            "chamon",
            "dhar",
            "ghur",
            "ghyran",
            "hysh",
            "shyish",
            "ulgu"
        ],

        specialisations: [
            "azyr",
            "aqshy",
            "chamon",
            "dhar",
            "ghur",
            "ghyran",
            "hysh",
            "shyish",
            "ulgu",
            "custom",
            "magick",
            "blackpowder",
            "bow",
            "crossbow",
            "engineering",
            "entangling",
            "explosives",
            "sling",
            "throwing",
            "basic",
            "brawling",
            "cavalry",
            "fencing",
            "flail",
            "parry",
            "polearm",
            "two-handed"
        ],

        repeating_skills: [
            "animal-training",
            "channelling",
            "language",
            "lore",
            "perform",
            "play",
            "ranged",
            "secret-signs",
            "trade",
            "art",
            "entertain",
            "melee",
            "ride",
            "stealth"
        ],

        // Career/species/origin skill names that are spelling variants of a
        // skill or specialisation on the sheet (lower case -> attribute).
        skill_aliases: {
            "bribe": "bribery"
        },

        repeating_sections: [
            "talent",
            "condition",
            "psychology",
            "corruption",
            "trappings",
            "armour",
            "weapons"
        ]
    }

    const careerSkillSlots = (level) => (parseInt(level) === 1 ? 12 : 10);

    // Sheet Functions

    // On open the sheet writes nothing unless the character needs an upgrade.
    // Roll20 retest 3 (21 Dec): writes made on open, before Roll20 had loaded the
    // character's saved attributes, created ~151 duplicate attributes per open,
    // some holding stale values (Current Wounds reverted). Calculated values are
    // kept up to date by change events, so the 4e sheet's full recalculation on
    // every open now runs only as part of an upgrade.
    // An empty sheet_version means a brand-new character or data not loaded yet:
    // do nothing then; the first player change stamps the version (stampVersion).
    const initSheet = () => {
        getAttrs(["sheet_version"], values => {
            const version = values["sheet_version"];
            if (version && version !== sl.sheet_version) updateSheet(version);
        });
    };

    const stampVersion = () => getAttrs(["sheet_version"], values => {
        if (!values["sheet_version"]) updateSheet("");
    });

    const recalculateAll = () => {
        sl.characteristics.forEach(char => {
            calculateCharacteristic(char)
            recalculateAttribute(`${char}_modifier`, char);
        });

        sl.skills.forEach(skill => calculateSkill(skill));

        sl.specialisations.forEach(specialisation => calculateSpecialisation(specialisation));

        recalculateEarnedXP();
        recalculateSpentXP();

        calculateArmour();
        calculateMaxWounds();
        checkCareerLevels();
        applySizeFromTalents();
        updateNPCButtons();

        getAttrs(["setting_init_option","setting_whisper","setting_bonus_option","setting_crit_option"], values => {

            toggleInitOption(values["setting_init_option"]);
    
            toggleWhisper(values["setting_whisper"]);
    
            toggleRollBonus(values["setting_bonus_option"]);
    
            toggleRollCrits(values["setting_crit_option"]);

        })
    }

    // 2.0.0 (WFRP 5e): characters come from the WFRP 4e Official sheet
    // (sheet_version 1.0.x) or from earlier builds of this sheet. Attribute
    // names are the 4e ones, so nothing is renamed: species skill slots are
    // shown on characters that use them, and talent rows get the
    // characteristic bonus their talent gives. The SL100 migrations that
    // renamed skills and weapon groups were dropped: they would turn 4e
    // groups such as Melee (Basic) into SL100 ones.
    const updateSheet = (version) => {
        // The version line on the Careers panel is set here too, so a new character
        // shows it straight away rather than on its next open (retest 4).
        const done = () => setAttrs({sheet_version: sl.sheet_version, worker_status: `Sheet scripts running (version ${sl.sheet_version}).`}, {}, () => recalculateAll());

        // Each step runs for characters older than it, oldest first.
        const steps = [];
        if (!version || version < "2.0.0") steps.push(migrateTo200);
        else if (version < "2.1.0") steps.push(migrateTo210);
        if (!version || version < "2.2.0") steps.push(migrateTo220);
        const next = () => steps.length ? steps.shift()(next) : done();
        next();
    }

    // 2.2.0: remember which species is filled in, so loading a character no
    // longer re-runs the species fill (Roll20 retest 2, 21 Dec).
    // It also moves points from the first career's characteristic "Initial"
    // boxes (gone in 2.2.0) into the characteristic's own Initial value: 5e
    // creation points are not Advances (p38), so they must not lower XP costs.
    const migrateTo220 = (callback) => {
        getSectionIDs("careers", careerIds => {
            const attrs = ["species", "species_applied"];
            sl.characteristics.forEach(c => {
                attrs.push(`${c}_initial`);
                careerIds.forEach(id => attrs.push(`repeating_careers_${id}_career_${c}_init`));
            });
            getAttrs(attrs, values => {
                const update = {};
                if (!values.species_applied) update.species_applied = values.species || "";
                sl.characteristics.forEach(c => {
                    let moved = 0;
                    careerIds.forEach(id => {
                        const key = `repeating_careers_${id}_career_${c}_init`;
                        const points = parseInt(values[key]) || 0;
                        if (points) { moved += points; update[key] = ""; }
                    });
                    if (moved) update[`${c}_initial`] = (parseInt(values[`${c}_initial`]) || 0) + moved;
                });
                setAttrs(update, {}, () => {
                    sl.characteristics.forEach(c => calculateCharacteristicAdvances(c));
                    recalculateSpentXP();
                    callback();
                });
            });
        });
    };

    // 2.1.0: one Advance = +5. Characters made on 2.0.0 had species slots filled
    // as Advance counts (languages 6, picked skills 1); store them as points
    // (30 and 5). Characters from the 4e sheet already hold points.
    const migrateTo210 = (callback) => {
        const attrs = [];
        for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) attrs.push(`species_skill_${i}_advances`);
        getAttrs(attrs, values => {
            const update = {};
            for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) {
                const adv = parseInt(values[`species_skill_${i}_advances`]) || 0;
                if (adv > 0 && adv <= 6) update[`species_skill_${i}_advances`] = String(adv * ADVANCE);
            }
            setAttrs(update, {}, () => { checkSpeciesAdvances(); callback(); });
        });
    };

    const migrateTo200 = (callback) => {
        updateSpeciesSkillsUsed();
        fillTalentModifiers(callback);
    };

    const updateSpeciesSkillsUsed = () => {
        const attrs = [];
        for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) attrs.push(`species_skill_${i}_name`, `species_skill_${i}_advances`);
        getAttrs(attrs, values => {
            const used = Object.values(values).some(v => v && v !== "0");
            setAttrs({species_skills_used: used ? 1 : 0}, {silent: true});
        });
    };

    const toggleRollDifficulty = (new_value) => {
        const difficulty = (new_value === "1") ? `?{Difficulty|Average (+20), 20|Very Easy (+60), 60|Easy (+40), 40|Average (+20), 20|Challenging (0), 0|Difficult (-10), -10|Hard (-20), -20|Very Hard (-30), -30}` :
                           0;
        
        setAttrs({
            difficulty_query:difficulty
        });
    }

    const toggleRollBonus = (new_value) => {
        let query = 0;
        let slbonus = "";

        if (new_value === "1") {
            query = "?{Target Bonus|0}";
            slbonus = "{{sl_bonus=?{SL Bonus|0}}}"
        }
        
        setAttrs({
            roll_query:query,
            roll_slbonus:slbonus
        });

    }

    const toggleRollCrits = (new_value) => {
        const cf = (new_value === "1") ? 95 :
                   (new_value === "2") ? 95 :
                   (new_value === "3") ? 99 :
                   95;

        const cs = (new_value === "1") ? 5 :
                   (new_value === "2") ? 1 :
                   (new_value === "3") ? 1 :
                   5;

        setAttrs({
            roll_cs:cs, 
            roll_cf:cf
        });
    }

    const toggleInitOption = (new_value) => {
        const init = (new_value === "1") ? `{{init=[[@{initiative}+@{init_bonus} &{tracker}]]}}` :
                     (new_value === "2") ? `{{init=[[@{initiative}+1d10+@{init_bonus} &{tracker}]]}}` :
                     (new_value === "3") ? `{{init=[[@{agility_bonus}+@{initiative_bonus}+1d10+@{init_bonus} &{tracker}]]}}` :
                     `{{init=[[@{initiative}]]}}`;
        setAttrs({roll_init:init});
    }

    const toggleWhisper = (new_value) => {
        const whisper = (new_value === "2") ? `/w gm` : 
                                            ``;
        
        setAttrs({roll_whisper:whisper});
    }

    const parseModField = (new_value="", previous_value) => {
        const mods = new_value.toLowerCase().split(",").map(item=>item.trim());
        const prev_mods = (previous_value) ? previous_value.toLowerCase().split(",").map(item=>item.trim()) : [];

        [...mods, ...prev_mods].forEach(mod => applyMod(mod));
    }

    const applyMod = (mod) => {
        // Drop placeholders such as [TB] or [rank] first: "Wounds +[TB]" is a
        // Wounds modifier, not "wounds_tb".
        const parsed_name = mod.toLowerCase().replace(/\[[^\]]*\]/g,"").replace(/[^a-z ]/g,"").trim().replace(/ /g,"_");

        sl.characteristics.forEach((char, index) => {
            const standard = new RegExp(`\\b${char.toLowerCase()}\\b`, "g");
            const short = new RegExp(`\\b${sl.characteristics_short[index].toLowerCase()}\\b`, "g");

            if (parsed_name.match(standard) || parsed_name.match(short)) recalculateAttribute(`${char}_modifier`, char);
        });
        sl.characteristics.forEach((char, index) => {
            const standard = `${char.toLowerCase()}_bonus`;
            const short = `${sl.characteristics_short[index].toLowerCase()}_bonus`;
            const tiny = `${sl.characteristics_short[index].toLowerCase()}b`;

            if (parsed_name === standard || parsed_name.match === short || parsed_name === tiny) recalculateAttribute(`${char}_bonusmod`, standard);
        });
        sl.skills.forEach(skill => (parsed_name.indexOf(skill) > -1) ? recalculateAttribute(`${skill}_modifier`, skill.replace(/_/g," ")) : false);
        if (parsed_name === "ranged damage") recalculateAttribute("ranged_damage_bonus","ranged damage");
        if (parsed_name === "melee damage") recalculateAttribute("melee_damage_bonus","melee damage");
        if (parsed_name === "movement") recalculateAttribute("movement_mod","movement");
        if (parsed_name === "walking" || parsed_name === "walk") recalculateAttribute("walk_mod","walking");
        if (parsed_name === "run" || parsed_name === "running") recalculateAttribute("run_mod","running");
        if (parsed_name === "wounds") recalculateAttribute("wound_mod","wounds");
        if (parsed_name === "encumbrance") recalculateAttribute("encumbrance_bonus","encumbrance");
    }

    const recalculateAttribute = (attribute, query) => {
        const attrs = [...sl.characteristics, ...sl.characteristics.map(item => `${item}_bonus`), ...sl.characteristics.map(item => `${item}_custom_mod`)];
        let match_array = [query];
        const parsed_query = query.replace(/ /g, "_");

        const synonyms = {
            "weapon_skill": ["ws","weapon_skill"],
            "ballistic_skill": ["bs","ballistic_skill"],
            "strength": ["s", "strength"],
            "toughness": ["t", "toughness"],
            "initiative": ["i", "initiative"],
            "agility": ["ag", "agility"],
            "dexterity": ["dex", "dexterity"],
            "intelligence": ["int", "intelligence"],
            "willpower": ["wp", "willpower"],
            "fellowship": ["fel", "fellowship"],
            "walking": ["walk", "walking"],
            "run": ["run", "run"],
            "wounds": ["wound", "wnds"],
            "weapon_skill_bonus": ["weapon_skill_bonus", "ws_bonus", "wsb"],
            "ballistic_skill_bonus": ["ballistic_skill_bonus", "bs_bonus", "bsb"],
            "strength_bonus": ["strength_bonus", "s_bonus", "sb"],
            "toughness_bonus": ["toughness_bonus", "t_bonus", "tb"],
            "initiative_bonus": ["initiative_bonus", "i_bonus", "isb"],
            "agility_bonus": ["agility_bonus", "ag_bonus", "agb"],
            "dexterity_bonus": ["dexterity_bonus", "dex_bonus", "dexb"],
            "intelligence_bonus": ["intelligence_bonus", "int_bonus", "intb"],
            "willpower_bonus": ["willpower_bonus", "wp_bonus", "wpb"],
            "fellowship_bonus": ["fellowship_bonus", "fel_bonus", "felb"],
        };

        Object.entries(synonyms).forEach(([key, array]) => {
            if (array.includes(parsed_query)) {
                query = query;
                match_array = array;
            }
        });

        sl.repeating_sections.forEach(section => {
            getSectionIDs(section, id_array => {
                id_array.forEach(id => attrs.push(`repeating_${section}_${id}_${section}_mods`));
                id_array.forEach(id => attrs.push(`repeating_${section}_${id}_${section}_ranks`));

                getAttrs(attrs, values => {
                    const mod_array = [];
                    const filtered_values = Object.entries(values).filter(([key, value]) => key.includes("_mods"));

                    filtered_values.forEach(([key, value]) => {
                        const modifiers = value.split(",");

                        if (modifiers[0] !== "") {
                            modifiers.forEach(mod => {

                                mod = mod.toLowerCase();

                                sl.characteristics.forEach((characteristic, index) => {      
                                    mod = mod.replace(`\[${characteristic.replace(/_/g, " ")}\]`, values[characteristic]);
                                    mod = mod.replace(`\[${characteristic.replace(/_/g, " ")} bonus\]`, values[`${characteristic}_bonus`]);
                                    mod = mod.replace(`\[${sl.characteristics_short[index].toLowerCase().replace(/_/g, " ")}\]`, values[characteristic]);
                                    mod = mod.replace(`\[${sl.characteristics_short[index].toLowerCase().replace(/_/g, " ")}b\]`, values[`${characteristic}_bonus`]);
                                });

                                const row_id = helperFunctions.extractRepeatingId(key,"talent");
                                const ranks = values[`${row_id}_talent_ranks`];
                                
                                mod = mod.replace(`\[rank\]`, ranks);
                                // [rank:1|3]: a value per rank (Strong Back is +1, then +3
                                // with a second purchase, p125); past the list, the last value.
                                mod = mod.replace(/\[rank:([^\]]+)\]/, (whole, list) => {
                                    const steps = list.split(/[;|]/).map(n => n.trim());
                                    const rank = Math.max(1, parseInt(ranks) || 1);
                                    return steps[Math.min(rank, steps.length) - 1];
                                });

                                match_array.forEach(match => {
                                    const reg = new RegExp(`\\b${match}\\b`, "g")
                                    mod = mod.replace(reg, query)
                                });

                                const mod_test = mod.toLowerCase().replace(/[^a-z _]/g, "").trim().replace(/ /g,"_");
                                const mod_value = parseInt(mod.toLowerCase().replace(/[^0-9\-]/g, "").trim());
                                
                                if (mod_test === query) mod_array.push(mod_value);
                            });

                        }
                    });

                    if (sl.characteristics.includes(query)) mod_array.push(+values[`${parsed_query}_custom_mod`]);

                    const new_value = mod_array.reduce((a,b) => a+b, 0);

                    setAttrs({[attribute]:new_value});
                });
            });
        });
    }

    // Species Controls

    // Species, from the generated data in src/js/data/sl100-data.js.
    // Selecting a species fills its characteristic modifiers, Fate,
    // Fortune, Movement, Size and talents. Fields the Species page leaves
    // empty are set blank (not zero), stay editable, and are listed in
    // species_gap. "Custom" (or an unknown name) applies nothing.
    const SIZE_VALUES = {tiny: "tiny", little: "little", small: "small", average: "average", medium: "average", large: "large", enormous: "enormous", monstrous: "monstrous"};
    const SPECIES_TALENT_SLOTS = 10;
    // Species languages (+30 each) plus up to 12 species skills.
    const SPECIES_SKILL_SLOTS = 15;
    // One WFRP 5e Advance adds +5 (p109). The sheet stores Advances as points,
    // as the 4e sheet did, so single (+1) Advances (Appendix II) also fit.
    const ADVANCE = 5;
    // Character creation (p39): 8 career skill Advances, none above 3 Advances.
    const CREATION_CAREER_SKILL_POINTS = 8 * ADVANCE;
    const CREATION_SKILL_CAP = 3 * ADVANCE;

    // A span bound to an attribute set to "" can keep showing its old text in
    // Roll20, so messages the worker clears are set to a single space.
    const CLEARED = " ";

    const findSpecies = (name) => {
        const key = (name || "").trim().toLowerCase();
        return key ? sl100Data.species.find(sp => sp.name.toLowerCase() === key) : undefined;
    };

    const speciesChanged = (eventInfo) => {
        getAttrs(["species", "species_applied", "species_skills_used", "species_skill_1_name", "species_talent_1_name"], values => {
            const species = values.species || "";
            const applied = values.species_applied || "";
            if (species === applied) return;
            // Characters filled before species_applied existed: record the species
            // and keep what the player set (2.2.0 also records it on upgrade).
            const alreadyFilled = !applied && (values.species_skill_1_name || values.species_talent_1_name);
            if (alreadyFilled) {
                setAttrs({species_applied: species}, {silent: true});
                return;
            }
            changeSpecies(species);
        });
    };

    const changeSpecies = (new_value) => {
        const preset = findSpecies(new_value);
        if (!preset) return;

        const blankIfNull = (value) => (value === null || value === undefined) ? "" : value;
        const update = {
            species_applied: new_value,
            species_fate: blankIfNull(preset.fate),
            species_fortune: blankIfNull(preset.fortune),
            movement: blankIfNull(preset.movement),
        };

        // Fate / Fortune follow the species via applySpeciesFate; when the species
        // data gives no value they are blanked rather than left from another species.
        if (preset.fate === null || preset.fate === undefined) update.fate = "";
        if (preset.fortune === null || preset.fortune === undefined) update.fortune = "";

        // Size only when the Species page names a single size ("Medium or Large" is a choice).
        const size = SIZE_VALUES[(preset.size || "").toLowerCase()];
        if (size) update.size = size;

        const noMods = preset.gap.includes("characteristics");
        sl.characteristics.forEach(c => {
            update[`${c}_species`] = noMods ? "" : (preset.modifiers[c] || 0);
        });

        // Talents: fixed ones are taken; "X or Y" choices and random rolls wait
        // for the player.
        const slots = [...preset.talents];
        for (let i = 0; i < preset.random_talents; i++) slots.push(t("random_talent_slot", "Random talent (roll)"));
        for (let i = 1; i <= SPECIES_TALENT_SLOTS; i++) {
            const talent = slots[i - 1] || "";
            const isChoice = / or /.test(talent) || talent === t("random_talent_slot", "Random talent (roll)");
            update[`species_talent_${i}_name`] = talent;
            update[`species_talent_${i}_advances`] = (talent && !isChoice) ? "1" : "0";
        }

        // Skills: languages at six Advances (+30), then the species list to
        // choose from. Advances are stored as points: one Advance (+5) = 5.
        const skillSlots = [
            ...(preset.languages || []).map(name => ({name, advances: ADVANCE * 6})),
            ...(preset.skills || []).map(name => ({name, advances: 0})),
        ];
        for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) {
            const slot = skillSlots[i - 1];
            update[`species_skill_${i}_name`] = slot ? slot.name : "";
            update[`species_skill_${i}_advances`] = slot ? String(slot.advances) : "0";
        }

        const gapLabels = {characteristics: "characteristic modifiers", talents: "talents", movement: "Movement", fate: "Fate", fortune: "Fortune"};
        update.species_gap = preset.gap.length
            ? t("species_gap_prefix", "Rules TBD on the Species page:") + " " + preset.gap.map(g => gapLabels[g] || g).join(", ")
            : CLEARED;

        const notes = [];
        notes.push(...preset.notes);
        if (preset.traits) notes.push(`${t("Traits", "Traits")}: ${preset.traits}`);
        if (preset.natural_weapons) notes.push(`${t("Natural weapons", "Natural weapons")}: ${preset.natural_weapons}`);
        if (preset.size && !size) notes.push(`${t("Size", "Size")}: ${preset.size}`);
        update.species_notes = notes.join("\n") || CLEARED;

        update["advances_changed"] = 1;

        setAttrs(update, {}, () => {
            applySpeciesFate();
            updateMovementRates(update.movement);
            sl.characteristics.forEach(c => calculateCharacteristic(c));
            checkSpeciesAdvances();
            updateSpeciesSkillsUsed();
        });
    }

    // Character creation helper (5e Character Creation). Characteristics are
    // 2d10 + the species base: the Initial column holds the 2d10 roll and the
    // Species column the base. Characters carried over from the 4e sheet keep
    // their whole starting value in Initial, so out-of-range values only warn.
    const ROLLED_MIN = 2;
    const ROLLED_MAX = 20;

    const checkCreation = () => {
        const attrs = ["species"];
        sl.characteristics.forEach(c => attrs.push(`${c}_initial`));

        getAttrs(attrs, values => {
            const label = (c) => sl.characteristics_short[sl.characteristics.indexOf(c)];
            const initial = (c) => parseInt(values[`${c}_initial`]) || 0;
            const update = {creation_xp: 0};
            const outside = sl.characteristics.filter(c => initial(c) < ROLLED_MIN || initial(c) > ROLLED_MAX);

            if (!findSpecies(values.species)) {
                update.creation_status = t("creation_choose_species", "Choose a species in the header to fill in the species base.");
            } else if (outside.length) {
                update.creation_status = CLEARED;
            } else {
                update.creation_status = t("creation_rolled_ok", "All ten Initial values are possible 2d10 rolls.");
            }
            update.creation_warning = outside.length
                ? outside.map(c => `${label(c)} ${initial(c)}`).join(", ") + ": " + t("creation_rolled_range", "a 2d10 roll is 2 to 20 (fine for a character carried over from 4e, whose Initial holds the whole value).")
                : CLEARED;
            setAttrs(update, {silent: true}, () => recalculateEarnedXP());
        });
    };

    // Size from the Small and Large talents (Characteristics, Wounds): a character
    // with Small is Small, with Large is Large. size_auto remembers what was set
    // here, so removing the talent puts the character back to Average unless the
    // player has chosen another size in Settings since.
    const applySizeFromTalents = () => {
        getSectionIDs("talent", ids => {
            const attrs = ["size", "size_auto"];
            ids.forEach(id => attrs.push(`repeating_talent_${id}_talent_name`));
            for (let i = 1; i <= SPECIES_TALENT_SLOTS; i++) attrs.push(`species_talent_${i}_name`, `species_talent_${i}_advances`);
            getAttrs(attrs, values => {
                const names = ids.map(id => values[`repeating_talent_${id}_talent_name`]);
                for (let i = 1; i <= SPECIES_TALENT_SLOTS; i++) {
                    if ((parseInt(values[`species_talent_${i}_advances`]) || 0) > 0) names.push(values[`species_talent_${i}_name`]);
                }
                const has = (talent) => names.some(n => (n || "").trim().toLowerCase() === talent);
                const target = (has("large") && !has("small")) ? "large" : (has("small") && !has("large")) ? "small" : "";
                const size = (values.size || "average").toLowerCase();
                const auto = values.size_auto || "";
                const update = {};
                if (target) {
                    if (size !== target) update.size = target;
                    if (auto !== target) update.size_auto = target;
                } else if (auto) {
                    if (size === auto) update.size = "average";
                    update.size_auto = "";
                }
                if (Object.keys(update).length) setAttrs(update);
            });
        });
    };

    // Translated text for messages set from the worker, with an English fallback.
    const t = (key, fallback) => {
        const text = (typeof getTranslationByKey === "function") ? getTranslationByKey(key) : false;
        return text || fallback;
    };

    // Fate and Fortune (Character Creation): Fate = the species Fate, +1 for
    // keeping the first species, career and characteristics rolls; Fortune =
    // the species Fortune, +1 for keeping the first species roll. Runs only
    // when the species or those choices change, so points spent in play are
    // not reset. fortune_max is what Refresh Fortune restores.
    const applySpeciesFate = () => {
        const attrs = ["species", "species_fate", "species_fortune", "creation_accept_species", "creation_accept_all"];

        getAttrs(attrs, values => {
            const preset = findSpecies(values.species);
            const fromData = (field, hidden) => {
                if (preset && preset[field] !== null && preset[field] !== undefined) return preset[field];
                const n = parseInt(values[hidden]);
                return isNaN(n) ? null : n;
            };
            const speciesFate = fromData("fate", "species_fate");
            const speciesFortune = fromData("fortune", "species_fortune");
            const bonusFate = values.creation_accept_all === "1" ? 1 : 0;
            const bonusFortune = values.creation_accept_species === "1" ? 1 : 0;
            const update = {
                species_fate: speciesFate === null ? "" : speciesFate,
                species_fortune: speciesFortune === null ? "" : speciesFortune,
            };
            if (speciesFate !== null) update.fate = speciesFate + bonusFate;
            if (speciesFortune !== null) {
                update.fortune_max = speciesFortune + bonusFortune;
                update.fortune = update.fortune_max;
            }
            setAttrs(update, {silent: true});
        });
    };

    // Sum the ranks of a named talent across the talent rows.
    const talentRanks = (name, callback) => {
        getSectionIDs("talent", ids => {
            const attrs = [];
            ids.forEach(id => attrs.push(`repeating_talent_${id}_talent_name`, `repeating_talent_${id}_talent_ranks`));
            getAttrs(attrs, values => {
                const total = ids
                    .filter(id => (values[`repeating_talent_${id}_talent_name`] || "").trim().toLowerCase() === name.toLowerCase())
                    .reduce((sum, id) => sum + (parseInt(values[`repeating_talent_${id}_talent_ranks`]) || 0), 0);
                callback(total);
            });
        });
    };

    // Refresh Fortune: back to the starting Fortune (species + creation bonus)
    // plus ranks in Luck. Characters without a starting Fortune (made on the
    // 4e sheet) fall back to Fate + Luck, as the 4e sheet did.
    // TODO(5e): check the Luck talent and Fortune recovery against the rulebook.
    const refreshFortune = () => {
        talentRanks("Luck", luck => {
            getAttrs(["fate", "fortune_max"], values => {
                const max = parseInt(values.fortune_max);
                const base = isNaN(max) ? (parseInt(values.fate) || 0) : max;
                setAttrs({fortune: base + luck});
            });
        });
    };

    // Species skills (Character Creation): languages at 6 Advances (+30), then
    // one Advance (+5) in each of five skills from the species list. Warns only.
    const checkSpeciesAdvances = () => {
        const attrs = ["species"];
        for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) attrs.push(`species_skill_${i}_name`, `species_skill_${i}_advances`);

        getAttrs(attrs, values => {
            const preset = findSpecies(values.species);
            const languages = preset ? preset.languages.map(l => l.toLowerCase()) : [];
            let picked = 0;
            let odd = 0;
            for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) {
                const name = (values[`species_skill_${i}_name`] || "").trim().toLowerCase();
                const adv = parseInt(values[`species_skill_${i}_advances`]) || 0;
                if (!name || languages.includes(name)) continue;
                if (adv > 0) picked++;
                if (adv !== 0 && adv !== ADVANCE) odd++;
            }
            const notes = [];
            if (preset && picked < 5) notes.push(t("species_skills_left", "Species skill Advances still to assign:") + ` ${5 - picked}.`);
            if (preset && picked > 5) notes.push(t("species_skills_over", "More than five species skill Advances:") + ` ${picked}.`);
            if (preset && odd) notes.push(t("species_skills_one", "Each species skill takes one Advance (+5): enter 5."));
            setAttrs({species_skill_check: notes.join(" ") || CLEARED}, {silent: true});
        });
    }

    // Characteristic Functions

    const calculateCharacteristic = (characteristic) => {
        
        const attrs = [
            `npc`,
            `${characteristic}`,
            `${characteristic}_initial`,
            `${characteristic}_advances`,
            `${characteristic}_modifier`,
            `${characteristic}_custom_mod`,
            `${characteristic}_bonusmod`,
            `${characteristic}_species`,
        ];

        getAttrs(attrs, values => {
            const base = parseInt(values[`${characteristic}`]) || 0;
            const initial = parseInt(values[`${characteristic}_initial`]) || 0;
            const advances = parseInt(values[`${characteristic}_advances`]) || 0;
            const modifier = parseInt(values[`${characteristic}_modifier`]) || 0;
            // const custom_mod = parseInt(values[`${characteristic}_custom_mod`]) || 0;
            const bonusmod = parseInt(values[`${characteristic}_bonusmod`]) || 0;

            if (values["npc"] === "on") {
    
                const updateAttrs = {};
                
                const bonus = Math.floor(base / 10) + bonusmod;

                updateAttrs[`${characteristic}_bonus`] = bonus;
    
                setAttrs(updateAttrs);
    
                return;
            } else {

                // The species base applies to the starting value and is not
                // an Advance (Character Creation).
                const creation = parseInt(values[`${characteristic}_species`]) || 0;
                const current = initial + creation + advances + modifier;
    
                const bonus = Math.floor(current / 10) + bonusmod;
    
                const updateAttrs = {};
    
                updateAttrs[`${characteristic}_creation`] = creation;
                updateAttrs[`${characteristic}`] = current;
                updateAttrs[`${characteristic}_bonus`] = bonus;
    
                setAttrs(updateAttrs);

            }

        });
    }

    const cascadeAttributeChange = (characteristic) => {

        getAttrs(["npc"], check => {

            if (check["npc"] === "on") return;

            sl.skills.forEach(skill => {
                getAttrs([`${skill}_characteristic`], values => {
                    const skill_characteristic = values[`${skill}_characteristic`];

                    if (skill_characteristic === characteristic) calculateSkill(skill);
                });
            });

            sl.specialisations.forEach(specialisation => {
                getAttrs([`${specialisation}_characteristic`], values => {
                    const specialisation_characteristic = values[`${specialisation}_characteristic`];

                    if (specialisation_characteristic === characteristic) calculateSpecialisation(specialisation);
                });
            });

            sl.repeating_skills.forEach(section => {
                getSectionIDs(section, id_array => {
                    id_array.forEach(id => {
                        getAttrs([`repeating_${section}_${id}_specialisation_characteristic`], values => {
                            const repeating_characteristic = values[`repeating_${section}_${id}_specialisation_characteristic`];

                            if (repeating_characteristic === characteristic) recalculateRepeatingSkill(`repeating_${section}_${id}_specialisation_characteristic`, section);
                        });
                    });
                });
            });
        });
    }

    const updateMovementRates = (newValue) => {

        getAttrs(["npc"], check => {

            if (check["npc"] === "on") return;

            // Walk = 2 x Movement, Run = 4 x Movement, in yards (p40). A blank
            // Movement (not yet defined for the species) leaves both blank.
            if (newValue === "" || newValue === undefined || newValue === null) {
                setAttrs({walk: "", run: ""});
                return;
            }

            const movement = parseInt(newValue) || 0;
            const walk = movement * 2 || 0;
            const run = walk * 2 || 0;

            setAttrs({
                walk: walk,
                run: run
            });
        });
    }

    // Skill Functions

    const calculateSkill = (skill) => {

        getAttrs(["npc"], check => {

            if (check["npc"] === "on") return;
        
            const attrs = [
                `${skill}_characteristic`
            ];

            getAttrs(attrs, values => {
                const base = values[`${skill}_characteristic`];

                const attrs = [
                    `${base}`,
                    `${skill}_advances`,
                    `${skill}_bonus`,
                    `${skill}_modifier`
                ];

                getAttrs(attrs, values => {
                    const characteristic = parseInt(values[`${base}`]) || 0;
                    const advances = parseInt(values[`${skill}_advances`]) || 0;
                    const modifier = parseInt(values[`${skill}_modifier`]) || 0;
                    const bonus = parseInt(values[`${skill}_bonus`]) || 0;

                    const total = characteristic + advances + modifier + bonus;

                    const updateAttrs = {};

                    updateAttrs[`${skill}`] = total;

                    setAttrs(updateAttrs);
                });

            });

        });

    }

    const calculateSpecialisation = (specialisation) => {

        getAttrs(["npc"], check => {

            if (check["npc"] === "on") return;
        
            const attrs = [
                `${specialisation}_characteristic`,
                `npc`
            ];

            getAttrs(attrs, values => {
                const base = values[`${specialisation}_characteristic`];

                const attrs = [
                    `${base}`,
                    `${specialisation}_advances`,
                    `${specialisation}_modifier`,
                    `${specialisation}_bonus`
                ];

                getAttrs(attrs, values => {
                    const characteristic = parseInt(values[`${base}`]) || 0;
                    const advances = parseInt(values[`${specialisation}_advances`]) || 0;
                    const modifier = parseInt(values[`${specialisation}_modifier`]) || 0;
                    const bonus = parseInt(values[`${specialisation}_bonus`]) || 0;

                    const total = characteristic + advances + modifier + bonus;

                    const updateAttrs = {};

                    updateAttrs[`${specialisation}`] = total;

                    setAttrs(updateAttrs);

                });
            });
        });
    }

    const recalculateRepeatingSkill = (attribute, section) => {
        const repeating_id = helperFunctions.extractRepeatingId(attribute, section);

        const attrs = [`${repeating_id}_specialisation_characteristic`]

        getAttrs(attrs, values => {
        
            const attrs_2 = [
                `${values[`${repeating_id}_specialisation_characteristic`]}`,
                `${repeating_id}_specialisation_char`,
                `${repeating_id}_specialisation_advances`,
                `${repeating_id}_specialisation_modifier`,
            ];

            getAttrs(attrs_2, values_2 => {
                values = {...values, ...values_2};
                characteristic = values[values[`${repeating_id}_specialisation_characteristic`]] || 0;

                const updateAttrs = {};

                updateAttrs[`${repeating_id}_specialisation_char`] = characteristic;

                const advances = parseInt(values[`${repeating_id}_specialisation_advances`]) || 0;
                const modifier = parseInt(values[`${repeating_id}_specialisation_modifier`]) || 0;

                const total = characteristic + advances + modifier;

                updateAttrs[`${repeating_id}_specialisation`] = total;

                setAttrs(updateAttrs, {silent:true});
            });
        });
    }

    const cascadeSkillChanges = (attribute) => {

        const sections = ["spells","weapons"];

        helperFunctions.aggregateRepeatingIDs(sections, ids => {
                
            for (const id of ids["spells"]) {

                calculateSpellValue(`repeating_spells_${id}_spell_type`);

            }
                
            for (const id of ids["weapons"]) {

                updateWeaponTarget(`repeating_weapons_${id}_weapon_type`);

            }

        });

    }

    // Career library (Careers page, generated data). Filling a row writes the
    // career name, each level's title, status, skills (10 slots), talents
    // (5 slots) and trappings, then ticks the in-career characteristics for the
    // row's current level. Advances are left alone.
    // Level 1 lists 10 career skills and keeps 2 empty slots for skills a
    // career gains through special circumstances (Careers page intro); levels 2-4 hold 10.
    const CAREER_SKILL_SLOTS = 10;
    const CAREER_TALENT_SLOTS = 5;

    const findCareer = (name) => sl100Data.careers.find(c => c.name === name);

    const fillCareer = (attribute, name) => {
        const career = findCareer(name);
        if (!career) return;
        const row = helperFunctions.extractRepeatingId(attribute, "careers");
        const update = {[`${row}_career_name`]: career.name};

        [1, 2, 3, 4].forEach(n => {
            const level = career.levels.find(l => l.level === n) || {title: "", status: "", skills: [], talents: [], trappings: []};
            update[`${row}_career_level${n}_name`] = level.title;
            update[`${row}_career_level${n}_status`] = level.status;
            for (let i = 1; i <= CAREER_SKILL_SLOTS; i++) update[`${row}_career_skill_${n}_${i}_name`] = level.skills[i - 1] || "";
            for (let i = 1; i <= CAREER_TALENT_SLOTS; i++) update[`${row}_career_talent_${n}_${i}_name`] = level.talents[i - 1] || "";
            update[`${row}_career_${n}_trappings`] = level.trappings.join(", ");
        });

        setAttrs(update, {}, () => updateCareerCharacteristics(attribute));
    };

    // A characteristic is in-career once the current level reaches the level
    // that opens it in the advance scheme (05: "a level keeps every
    // characteristic opened before it").
    const updateCareerCharacteristics = (attribute) => {
        const row = helperFunctions.extractRepeatingId(attribute, "careers");
        getAttrs([`${row}_career_preset`, `${row}_career_level_current`], values => {
            const career = findCareer(values[`${row}_career_preset`]);
            if (!career) return;
            const level = parseInt(values[`${row}_career_level_current`]) || 1;
            const update = {};
            sl.characteristics.forEach(c => {
                const opens = career.scheme[c];
                update[`${row}_career_${c}`] = (opens && opens <= level) ? "on" : "0";
            });
            setAttrs(update);
        });
    };

    // Level completion (Careers page): level N of a career is complete when the
    // character has at least N x 5 Advances in every characteristic the level
    // opens, N x 5 Advances in 8 of the career's skills (its levels 1 to N, the
    // two extra level-1 slots and any granted skills), and at least one rank in
    // a talent of level N (gained anywhere). Advances are the character's
    // totals: initial plus bought, in every career. Trappings are not tracked.
    // Boxes ticked on the Career Advancement Tracker before levels 2, 3 and 4 (p196).
    const TRACKER_BOXES_NEEDED = [10, 22, 36];
    const CHARACTERISTIC_ABBREVIATIONS = {weapon_skill: "WS", ballistic_skill: "BS", strength: "S", toughness: "T", initiative: "I",
        agility: "Ag", dexterity: "Dex", intelligence: "Int", willpower: "WP", fellowship: "Fel"};
    const talentBase = (name) => (name || "").replace(/\s*\(.*\)\s*$/, "").trim().toLowerCase();

    const checkCareerLevels = () => {
        getSectionIDs("careers", careerIds => getSectionIDs("talent", talentIds => getSectionIDs("grants", grantIds => {
            const groupIds = {};
            const loadGroups = (i, done) => {
                if (i >= sl.repeating_skills.length) return done();
                getSectionIDs(sl.repeating_skills[i], ids => { groupIds[sl.repeating_skills[i]] = ids; loadGroups(i + 1, done); });
            };
            loadGroups(0, () => {
                const attrs = [];
                sl.characteristics.forEach(c => attrs.push(`${c}_advances`));
                sl.skills.forEach(s => attrs.push(`${s}_advances`));
                sl.specialisations.forEach(s => attrs.push(`${s}_advances`));
                Object.entries(groupIds).forEach(([g, ids]) => ids.forEach(id =>
                    attrs.push(`repeating_${g}_${id}_specialisation_name`, `repeating_${g}_${id}_specialisation_advances`)));
                talentIds.forEach(id => attrs.push(`repeating_talent_${id}_talent_name`, `repeating_talent_${id}_talent_ranks`));
                for (let i = 1; i <= SPECIES_TALENT_SLOTS; i++) attrs.push(`species_talent_${i}_name`, `species_talent_${i}_advances`);
                grantIds.forEach(id => attrs.push(`repeating_grants_${id}_grant_type`, `repeating_grants_${id}_grant_name`, `repeating_grants_${id}_grant_advances`));
                careerIds.forEach(id => {
                    const row = `repeating_careers_${id}`;
                    attrs.push(`${row}_career_preset`, `${row}_career_level_current`);
                    sl.characteristics.forEach(c => attrs.push(`${row}_career_${c}`));
                    sl.characteristics.forEach(c => attrs.push(`${row}_career_${c}_advances`));
                    attrs.push(`${row}_career_trapping_boxes`);
                    [1, 2, 3, 4].forEach(n => {
                        for (let j = 1; j <= careerSkillSlots(n); j++) attrs.push(`${row}_career_skill_${n}_${j}_name`, `${row}_career_skill_${n}_${j}_advances`);
                        for (let k = 1; k <= CAREER_TALENT_SLOTS; k++) attrs.push(`${row}_career_talent_${n}_${k}_name`, `${row}_career_talent_${n}_${k}_advances`);
                    });
                });

                getAttrs(attrs, values => {
                  try {
                    const num = (key) => parseInt(values[key]) || 0;

                    // The character's total Advances in a skill named as a career writes it.
                    const skillAdvances = (name) => {
                        const target = resolveSkillName(name);
                        if (!target) return null;
                        if (target.type !== "repeating") return {key: target.attr, value: num(`${target.attr}_advances`)};
                        const spec = target.specialisation.toLowerCase();
                        const id = (groupIds[target.group] || []).find(i => (values[`repeating_${target.group}_${i}_specialisation_name`] || "").trim().toLowerCase() === spec);
                        return {key: `${target.group}:${spec}`, value: id ? num(`repeating_${target.group}_${id}_specialisation_advances`) : 0};
                    };

                    // Talents the character holds with at least one rank, from any source.
                    const held = new Set();
                    talentIds.forEach(id => { if (num(`repeating_talent_${id}_talent_ranks`) > 0) held.add(talentBase(values[`repeating_talent_${id}_talent_name`])); });
                    for (let i = 1; i <= SPECIES_TALENT_SLOTS; i++) {
                        if (num(`species_talent_${i}_advances`) > 0) held.add(talentBase(values[`species_talent_${i}_name`]));
                    }
                    const grantedSkills = [];
                    grantIds.forEach(id => {
                        const name = values[`repeating_grants_${id}_grant_name`];
                        if (values[`repeating_grants_${id}_grant_type`] === "talent") held.add(talentBase(name));
                        else if (name) grantedSkills.push(name);
                    });
                    held.delete("");

                    const update = {};
                    careerIds.forEach(id => {
                        const row = `repeating_careers_${id}`;
                        const career = findCareer(values[`${row}_career_preset`]);
                        const current = parseInt(values[`${row}_career_level_current`]) || 1;
                        // Career Advancement Tracker (p196): one box per career Advance (+5) in a
                        // skill or characteristic, per Talent and per next-level Trapping bought
                        // in this career. 10 boxes for level 2, 12 more for 3, 14 more for 4.
                        let boxes = num(`${row}_career_trapping_boxes`);
                        sl.characteristics.forEach(c => boxes += Math.floor(num(`${row}_career_${c}_advances`) / ADVANCE));
                        [1, 2, 3, 4].forEach(m => {
                            for (let j = 1; j <= careerSkillSlots(m); j++) boxes += Math.floor(num(`${row}_career_skill_${m}_${j}_advances`) / ADVANCE);
                            for (let k = 1; k <= CAREER_TALENT_SLOTS; k++) boxes += num(`${row}_career_talent_${m}_${k}_advances`);
                        });
                        [1, 2, 3, 4].forEach(n => {
                            const names = [];
                            for (let j = 1; j <= careerSkillSlots(n); j++) names.push(values[`${row}_career_skill_${n}_${j}_name`]);
                            const levelTalents = [];
                            for (let k = 1; k <= CAREER_TALENT_SLOTS; k++) {
                                const talent = (values[`${row}_career_talent_${n}_${k}_name`] || "").trim();
                                if (talent) levelTalents.push(talent);
                            }
                            const hasContent = levelTalents.length || names.some(x => (x || "").trim());
                            if (!hasContent) {
                                update[`${row}_career_level${n}_complete`] = "0";
                                update[`${row}_career_level${n}_check`] = " ";
                                return;
                            }

                            let complete = false;
                            if (n < 4) {
                                const needed = TRACKER_BOXES_NEEDED[n - 1];
                                complete = boxes >= needed;
                                update[`${row}_career_level${n}_check`] = complete
                                    ? `${t("tracker", "Tracker")} ${boxes}/${needed}: ${t("tracker_ready", "ready for the next level (Advance Career, 100 XP).")}`
                                    : `${t("tracker", "Tracker")} ${boxes}/${needed} ${t("tracker_boxes", "boxes: one per career Advance, Talent or next-level Trapping bought.")}`;
                            } else {
                                update[`${row}_career_level${n}_check`] = `${t("tracker", "Tracker")} ${boxes}: ${t("level_last", "the career's last level.")}`;
                            }
                            update[`${row}_career_level${n}_complete`] = complete ? "1" : "0";
                            if (n === current) {
                                update[`${row}_career_rankup`] = complete ? t("level_ready", "Level complete") : " ";
                                update[`${row}_career_rankup_flag`] = complete ? "1" : "0";
                            }
                        });
                    });
                    // Silent: these are read-only results, and writing them must not set this off again.
                    setAttrs(update, {silent: true});
                  } catch (error) {
                    // Show the failure under each level rather than leaving the line blank.
                    console.error("SL100 level check failed", error);
                    const update = {};
                    careerIds.forEach(id => [1, 2, 3, 4].forEach(n => {
                        update[`repeating_careers_${id}_career_level${n}_check`] = `Level check error: ${error && error.message}`;
                    }));
                    setAttrs(update, {silent: true});
                  }
                });
            });
        })));
    };

    // Talent library (Talents page, generated data). The name is matched exactly,
    // then on the part before "(" so "Resistance (Cold)" finds "Resistance
    // (Threat)". Max rules naming a Characteristic Bonus resolve to the
    // character's current bonus and follow it as it changes.
    const BONUS_RULES = {
        "weapon skill bonus": "weapon_skill_bonus", "ballistic skill bonus": "ballistic_skill_bonus",
        "strength bonus": "strength_bonus", "toughness bonus": "toughness_bonus", "initiative bonus": "initiative_bonus",
        "agility bonus": "agility_bonus", "dexterity bonus": "dexterity_bonus", "intelligence bonus": "intelligence_bonus",
        "willpower bonus": "willpower_bonus", "fellowship bonus": "fellowship_bonus",
    };

    const findTalent = (name) => {
        const lower = (name || "").trim().toLowerCase();
        if (!lower) return null;
        const exact = sl100Data.talents.find(t => t.name.toLowerCase() === lower);
        if (exact) return exact;
        const base = lower.split("(")[0].trim();
        return sl100Data.talents.find(t => t.name.toLowerCase().split("(")[0].trim() === base) || null;
    };

    const resolveTalentMax = (rule, bonuses) => {
        const text = (rule || "").trim();
        if (/^\d+$/.test(text)) return parseInt(text);
        const attr = BONUS_RULES[text.toLowerCase()];
        return attr ? (parseInt(bonuses[attr]) || 0) : "";
    };

    // Fill one talent row from the library. `overwrite` replaces the rules text
    // even when the player has written their own (used when picking from the
    // library list).
    // The library lists each talent and its named versions from the Species and Careers pages
    // ("Night Vision (Thermal)"); picking a version keeps that name. Talents
    // with a permanent characteristic bonus (07: "+5 to your starting Weapon
    // Skill") put it in Modifiers ("WS +5"), which applies it to the
    // characteristic.
    const fillTalent = (attribute, name, overwrite) => {
        const talent = findTalent(name);
        if (!talent) return;
        const row = helperFunctions.extractRepeatingId(attribute, "talent");
        getAttrs([`${row}_talent_description`, `${row}_talent_name`, `${row}_talent_mods`, `${row}_talent_ranks`, ...Object.values(BONUS_RULES)], values => {
            const update = {
                [`${row}_talent_max_rule`]: talent.max,
                [`${row}_talent_tests`]: talent.tests,
                [`${row}_talent_ranks_max`]: resolveTalentMax(talent.max, values),
            };
            if (overwrite) update[`${row}_talent_name`] = name.trim();
            // A new talent row has one rank (Roll20 test, 21 Dec: Ranks stayed empty).
            if (!(parseInt(values[`${row}_talent_ranks`]) > 0)) update[`${row}_talent_ranks`] = 1;
            if (overwrite || !values[`${row}_talent_description`]) update[`${row}_talent_description`] = talent.text;
            // Picking from the library sets Modifiers to the talent's own (or
            // clears them); typing a name only fills an empty box.
            if (overwrite) update[`${row}_talent_mods`] = talent.mods || "";
            else if (talent.mods && !values[`${row}_talent_mods`]) update[`${row}_talent_mods`] = talent.mods;
            setAttrs(update);
        });
    };

    // Granted Skills & Talents. A talent whose Talents entry grants a skill ("add
    // Entertain (Sing) to any career you enter") adds a row here by itself,
    // marked with its talent row's id; the row goes when the talent goes.
    // Rows added by hand are never touched. Skills granted by a talent always
    // cost 5 XP less per Advance (design decision, 13 Oct 2026).
    // SL100 took 5 XP off skills granted by talents; WFRP 5e has no such discount.
    const TALENT_GRANT_DISCOUNT = 0;

    const syncTalentGrants = () => {
        getSectionIDs("talent", talentIds => {
            getSectionIDs("grants", grantIds => {
                const attrs = [];
                talentIds.forEach(id => attrs.push(`repeating_talent_${id}_talent_name`));
                grantIds.forEach(id => attrs.push(`repeating_grants_${id}_grant_auto`, `repeating_grants_${id}_grant_name`));
                getAttrs(attrs, values => {
                    const wanted = new Map();
                    talentIds.forEach(id => {
                        const name = (values[`repeating_talent_${id}_talent_name`] || "").trim();
                        const talent = findTalent(name);
                        if (!talent || !talent.grants || !talent.grants.length) return;
                        // "Craftsman (Engineer)" grants Profession (Engineer).
                        const spec = (name.match(/\(([^)]*)\)\s*$/) || [])[1];
                        const placeholder = ((talent.name.match(/\(([^)]*)\)/) || [])[1] || "").toLowerCase();
                        const concrete = spec && spec.toLowerCase() !== placeholder;
                        talent.grants.forEach(grant => {
                            const grantName = grant.name.includes("{spec}")
                                ? (concrete ? grant.name.replace("{spec}", spec) : grant.name.replace(/\s*\(\{spec\}\)/, ""))
                                : grant.name;
                            wanted.set(`${id}|${grantName.toLowerCase()}`, {id, talent: name, type: grant.type, name: grantName});
                        });
                    });

                    const update = {};
                    grantIds.forEach(gid => {
                        const auto = (values[`repeating_grants_${gid}_grant_auto`] || "").trim();
                        if (!auto) return;
                        const key = `${auto}|${(values[`repeating_grants_${gid}_grant_name`] || "").trim().toLowerCase()}`;
                        if (wanted.has(key)) wanted.delete(key);
                        else removeRepeatingRow(`repeating_grants_${gid}`);
                    });
                    wanted.forEach(grant => {
                        const row = `repeating_grants_${generateRowID()}`;
                        update[`${row}_grant_auto`] = grant.id;
                        update[`${row}_grant_type`] = grant.type;
                        update[`${row}_grant_name`] = grant.name;
                        update[`${row}_grant_source`] = "Talent";
                        update[`${row}_grant_reason`] = grant.talent;
                        update[`${row}_grant_advances`] = 0;
                        update[`${row}_grant_discount`] = grant.type === "skill" ? TALENT_GRANT_DISCOUNT : 0;
                    });
                    setAttrs(update, {silent: true}, () => {
                        recalculateSpentXP();
                        setAttrs({advances_changed: "1"});
                    });
                });
            });
        });
    };

    // Choosing "Talent" as the source of a granted skill sets the 5 XP discount;
    // other sources start at no discount (editable).
    const updateGrantDiscount = (attribute) => {
        const row = helperFunctions.extractRepeatingId(attribute, "grants");
        getAttrs([`${row}_grant_type`, `${row}_grant_source`], values => {
            const talentSkill = values[`${row}_grant_source`] === "Talent" && values[`${row}_grant_type`] !== "talent";
            setAttrs({[`${row}_grant_discount`]: talentSkill ? TALENT_GRANT_DISCOUNT : 0});
        });
    };

    // Talent rows made before talents carried modifiers: fill an empty
    // Modifiers box from the library.
    const fillTalentModifiers = (callback) => {
        getSectionIDs("talent", ids => {
            const attrs = [];
            ids.forEach(id => attrs.push(`repeating_talent_${id}_talent_name`, `repeating_talent_${id}_talent_mods`));
            getAttrs(attrs, values => {
                const update = {};
                ids.forEach(id => {
                    const talent = findTalent(values[`repeating_talent_${id}_talent_name`]);
                    if (talent && talent.mods && !values[`repeating_talent_${id}_talent_mods`]) update[`repeating_talent_${id}_talent_mods`] = talent.mods;
                });
                setAttrs(update, {}, callback);
            });
        });
    };

    // Re-resolve every talent's Max after a Characteristic Bonus changes.
    const updateTalentMaxima = () => {
        getSectionIDs("talent", ids => {
            const attrs = [...Object.values(BONUS_RULES)];
            ids.forEach(id => attrs.push(`repeating_talent_${id}_talent_max_rule`));
            getAttrs(attrs, values => {
                const update = {};
                ids.forEach(id => {
                    const rule = values[`repeating_talent_${id}_talent_max_rule`];
                    if (rule && BONUS_RULES[rule.trim().toLowerCase()]) update[`repeating_talent_${id}_talent_ranks_max`] = resolveTalentMax(rule, values);
                });
                setAttrs(update, {silent: true});
            });
        });
    };

    // Career Functions

    const updateCareerPath = () => {
        const attrs = [];

        helperFunctions.getSectionIDsOrdered("careers", id_array => {
            id_array.forEach(id => attrs.push(`repeating_careers_${id}_career_name`));

            getAttrs(attrs, values => {
                const updateAttrs = {};

                const names = Object.values(values).filter(value => value !== ""); 
                const career_path = names.join("⟶");
    
                updateAttrs[`career_path`] = career_path;
    
                setAttrs(updateAttrs);
            });
        });
    }

    const updateFirstCareer = () => {
        helperFunctions.getSectionIDsOrdered("careers", id_array => {

            // No careers left (the last one deleted): clear the header (retest 4).
            if (id_array.length === 0) setAttrs({career: "Add your first career on the Advances tab", career_level: "", status: ""});

            if (id_array.length > 0) {

                const updateAttrs = {};
    
                const first = id_array.shift();
    
                updateAttrs [`repeating_careers_${first}_career_first`] = "on";
                id_array.forEach(id => updateAttrs[`repeating_careers_${id}_career_first`] = 0);
    
                setAttrs(updateAttrs);

            }

        });
    }

    const updateCurrentCareer = () => {
        const updateAttrs = {};

        helperFunctions.getSectionIDsOrdered("careers", id_array => {

            // No careers left (the last one deleted): clear the header (retest 4).
            if (id_array.length === 0) setAttrs({career: "Add your first career on the Advances tab", career_level: "", status: ""});

            if (id_array.length > 0) {
                const current_id = id_array.pop();

                id_array.forEach(id => updateAttrs[`repeating_careers_${id}_career_current`] = 0);

                updateAttrs[`repeating_careers_${current_id}_career_current`] = "on";
            
                getAttrs([`repeating_careers_${current_id}_career_name`,`repeating_careers_${current_id}_career_level`,`repeating_careers_${current_id}_career_status`], values => {    
                    updateAttrs[`career`] = values[`repeating_careers_${current_id}_career_name`] || "";
                    updateAttrs[`career_level`] = values[`repeating_careers_${current_id}_career_level`] || "";
                    updateAttrs[`status`] = values[`repeating_careers_${current_id}_career_status`] || "";
        
                    setAttrs(updateAttrs);
                });
            }
        });
    }

    const updateCurrentCareerLevel = (attribute, new_value) => {
        const section = "careers";   
        const repeating_id = helperFunctions.extractRepeatingId(attribute, section);
        const updateAttrs = {};

        updateAttrs[`${repeating_id}_career_level_current`] = new_value;           

        setAttrs(updateAttrs);
    }

    const updateCareerNames = (attribute) => {
        const section = "careers";   
        const repeating_id = helperFunctions.extractRepeatingId(attribute, section);

        const attrs = [];

        [1,2,3,4].forEach(level => {
            attrs.push(`${repeating_id}_career_level${level}_name`)
            attrs.push(`${repeating_id}_career_level${level}_status`)
        });  

        attrs.push(`${repeating_id}_career_current`);        
        attrs.push(`${repeating_id}_career_level_current`);

        getAttrs(attrs, values => {
            const updateAttrs = {};
            const current_level = values[`${repeating_id}_career_level_current`];
            const current_career = values[`${repeating_id}_career_current`];

            updateAttrs[`${repeating_id}_career_level`] = values[`${repeating_id}_career_level${current_level}_name`] || "";
            updateAttrs[`${repeating_id}_career_status`] = values[`${repeating_id}_career_level${current_level}_status`] || "";

            if (current_career === "on") {
                updateAttrs[`career_level`] = values[`${repeating_id}_career_level${current_level}_name`] || "-";
                updateAttrs[`status`] = values[`${repeating_id}_career_level${current_level}_status`] || "-";
            }

            setAttrs(updateAttrs);
        });       
    }

    // Experience Functions    

    const calculateTotalAdvances = (attribute) => {
        const section = "careers";   
        const repeating_id = helperFunctions.extractRepeatingId(attribute, section);

        const attrs = [];

        sl.characteristics.forEach(characteristic => attrs.push(`${repeating_id}_career_${characteristic}_advances`));

        for (let i = 1; i <= 4; i++) {
            for (let j = 1; j <= careerSkillSlots(i); j++) {
                attrs.push(`${repeating_id}_career_skill_${i}_${j}_advances`); 
                attrs.push(`${repeating_id}_career_skill_${i}_${j}_init`); 
            }

            for (let k = 1; k <= 5; k++) {
                attrs.push(`${repeating_id}_career_talent_${i}_${k}_advances`);
                attrs.push(`${repeating_id}_career_talent_${i}_${k}_init`); 
            }
        }

        attrs.push(`${repeating_id}_career_first`);

        getAttrs(attrs, values => { 
            const skills_filtered = Object.entries(values).filter(([key,value]) => key.includes("career_skill"));
            const talents_filtered = Object.entries(values).filter(([key,value]) => key.includes("talent"));

            let skills_values = skills_filtered.map(item => parseInt(item[1]) || 0);
            let talents_values = talents_filtered.map(item => parseInt(item[1]) || 0);

            let total_skills_advances = skills_values.reduce((a,b) => a+b);
            let total_talents_advances = talents_values.reduce((a,b) => a+b);

            const abs_total = total_skills_advances + total_talents_advances || "";

            const updateAttrs = {};

            // Creation (p39), first career only: 8 Advances (40 points) in level 1
            // career skills, none above 3 Advances (+15). Warns only.
            const inits = [];
            for (let j = 1; j <= careerSkillSlots(1); j++) inits.push(parseInt(values[`${repeating_id}_career_skill_1_${j}_init`]) || 0);
            const initTotal = inits.reduce((a, b) => a + b, 0);
            const creationNotes = [];
            if (initTotal > 0 && initTotal !== CREATION_CAREER_SKILL_POINTS) creationNotes.push(`${t("creation_skills_total", "Creation skill points (8 Advances = 40):")} ${initTotal}.`);
            if (inits.some(v => v > CREATION_SKILL_CAP)) creationNotes.push(t("creation_skills_cap", "No skill above +15 at creation."));
            updateAttrs[`${repeating_id}_career_creation_check`] = creationNotes.join(" ") || " ";

            updateAttrs[`${repeating_id}_career_advances`] = (abs_total > 0) ? abs_total : "";

            setAttrs(updateAttrs, recalculateSpentXP);
        });
    }

    // XP per +1 point, by how many points the Characteristic or Skill already has
    // (WFRP 5e Appendix II, p364). Five points of a band cost exactly one +5 step
    // of the p191 table, so +5 steps and single Advances price the same.
    const calculateCharacteristicXP = (value, free) => {
        let int = parseInt(value) + parseInt(free);
        let countdown = parseInt(free);
        let accumulator = 0;

        while (int > 0) {
            if (int > countdown) {
                accumulator +=
                    (int <= 5) ? 25 :
                    (int <= 10) ? 35 :
                    (int <= 15) ? 50 :
                    (int <= 20) ? 70 :
                    (int <= 25) ? 100 :
                    (int <= 30) ? 140 :
                    (int <= 35) ? 190 :
                    (int <= 40) ? 260 :
                    (int <= 45) ? 360 :
                    (int <= 50) ? 510 :
                    (int <= 55) ? 720 :
                    (int <= 60) ? 1005 :
                    (int <= 65) ? 1390 :
                    (int <= 70) ? 1800 :
                    2250;
            }

            int--;
        }

        return accumulator;
    }

    const calculateSkillXP = (value, free) => {
        let int = parseInt(value) + parseInt(free);
        let countdown = parseInt(free);
        let accumulator = 0;

        while (int > 0) {
            if (int > countdown) {
                accumulator +=
                    (int <= 5) ? 10 :
                    (int <= 10) ? 15 :
                    (int <= 15) ? 20 :
                    (int <= 20) ? 30 :
                    (int <= 25) ? 50 :
                    (int <= 30) ? 80 :
                    (int <= 35) ? 120 :
                    (int <= 40) ? 170 :
                    (int <= 45) ? 240 :
                    (int <= 50) ? 340 :
                    (int <= 55) ? 500 :
                    (int <= 60) ? 700 :
                    (int <= 65) ? 950 :
                    (int <= 70) ? 1300 :
                    1700;
            }

            int--;
        }

        return accumulator;
    }

    const calculateTalentXP = (value, free) => {
        let int = parseInt(value) + parseInt(free);
        let countdown = parseInt(free);
        let accumulator = 0;

        while (int > 0) {

            // WFRP 5e: every Talent purchase costs a flat 100 XP (p191).
            if (int > countdown) accumulator += 100

            int--;
        }

        return accumulator;
    }

    const recalculateSpentXP = () => {

        helperFunctions.aggregateRepeatingIDs([`careers`, `experience`, `experiencespent`, `grants`, `noncareer-skills`], ids => {

            const attrs = [];

            // Settings > Non-Career Advances (2.10.9): each has a cost choice, Free by default
            // (a GM award or gift), Career cost, or Double (the book's non-career price, p44).
            for (const characteristic of sl.characteristics) attrs.push(`${characteristic}_noncareer`, `${characteristic}_noncareer_cost`);
            for (const id of ids["noncareer-skills"]) {
                ["name", "advances", "cost"].forEach(f => attrs.push(`repeating_noncareer-skills_${id}_advance_${f}`));
            }

            for (const id of ids.careers) {

                for (const characteristic of sl.characteristics) {
                    attrs.push(`repeating_careers_${id}_career_${characteristic}_advances`);
                    attrs.push(`repeating_careers_${id}_career_${characteristic}_init`);
                }

                for (let i = 1; i <= 4; i++) {
                    for (let j = 1; j <= careerSkillSlots(i); j++) {
                        attrs.push(`repeating_careers_${id}_career_skill_${i}_${j}_name`); 
                        attrs.push(`repeating_careers_${id}_career_skill_${i}_${j}_advances`); 
                        attrs.push(`repeating_careers_${id}_career_skill_${i}_${j}_init`); 
                    }
        
                    for (let k = 1; k <= 5; k++) {
                        attrs.push(`repeating_careers_${id}_career_talent_${i}_${k}_name`);
                        attrs.push(`repeating_careers_${id}_career_talent_${i}_${k}_advances`);
                        attrs.push(`repeating_careers_${id}_career_talent_${i}_${k}_init`);
                    }
                }
            }

            for (let i = 1; i <= 10; i++) {
                attrs.push(`species_talent_${i}_name`); 
                attrs.push(`species_talent_${i}_advances`);
            }

            for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) {
                attrs.push(`species_skill_${i}_name`); 
                attrs.push(`species_skill_${i}_advances`);
            }

            for (const id of ids.experience) {
                attrs.push(`repeating_experience_${id}_experience_amount`);
            }

            for (const id of ids.grants) {
                ["type", "name", "advances", "discount", "source"].forEach(f => attrs.push(`repeating_grants_${id}_grant_${f}`));
            }

            for (const id of ids.experiencespent) {
                attrs.push(`repeating_experiencespent_${id}_experience_amount`);

            }
            
            getAttrs(attrs, values => {
                const entries = Object.entries(values).filter(([key, value]) => value !== "");

                const characteristic_advances = new Map();
                const characteristic_advances_free = new Map();

                const skill_advances = new Map();
                const skill_advances_free = new Map();
                
                const talent_advances = new Map();
                const talent_advances_free = new Map();

                for (const id of ids.careers) {

                    sl.characteristics.forEach(characteristic => {
                        const value = parseInt(values[`repeating_careers_${id}_career_${characteristic}_advances`]) || 0;
                        const current = characteristic_advances.get(characteristic) || 0; 
                        const total = value + current;

                        const value_free = parseInt(values[`repeating_careers_${id}_career_${characteristic}_init`]) || 0;
                        const current_free = characteristic_advances_free.get(characteristic) || 0; 
                        const total_free = value_free + current_free;

                        characteristic_advances.set(characteristic, total);
                        characteristic_advances_free.set(characteristic, total_free);
                    });
    
                    for (let i = 1; i <= 4; i++) {
                        for (let j = 1; j <= careerSkillSlots(i); j++) {
                            const skill = values[`repeating_careers_${id}_career_skill_${i}_${j}_name`];

                            const value = parseInt(values[`repeating_careers_${id}_career_skill_${i}_${j}_advances`]) || 0;
                            const current = skill_advances.get(skill) || 0;
                            const total = current + value;

                            const value_free = parseInt(values[`repeating_careers_${id}_career_skill_${i}_${j}_init`]) || 0;
                            const current_free = skill_advances_free.get(skill) || 0;
                            const total_free = current_free + value_free;

                            skill_advances.set(skill, total);
                            skill_advances_free.set(skill, total_free);
                        }
            
                        for (let k = 1; k <= 5; k++) {
                            const talent = values[`repeating_careers_${id}_career_talent_${i}_${k}_name`];

                            const value = parseInt(values[`repeating_careers_${id}_career_talent_${i}_${k}_advances`]) || 0;
                            const current = talent_advances.get(talent) || 0;
                            const total = current + value;

                            const value_free = parseInt(values[`repeating_careers_${id}_career_talent_${i}_${k}_init`]) || 0;
                            const current_free = talent_advances_free.get(talent) || 0;
                            const total_free = current_free + value_free;

                            talent_advances.set(talent, total);
                            talent_advances_free.set(talent, total_free);
                        }
                    }
                }

                for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) {
                    const skill = values[`species_skill_${i}_name`];

                    const value_free = parseInt(values[`species_skill_${i}_advances`]) || 0;
                    const current_free = skill_advances_free.get(skill) || 0;
                    const total_free = current_free + value_free;

                    skill_advances_free.set(skill, total_free);
                }

                for (let i = 1; i <= 10; i++) {
                    const talent = values[`species_talent_${i}_name`];

                    // Species talents are free ranks. Talents cost a flat 100 XP a rank,
                    // so this changes no total today, but keeps free ranks counted.
                    if (!talent) continue;
                    const value_free = parseInt(values[`species_talent_${i}_advances`]) || 0;
                    talent_advances_free.set(talent, (talent_advances_free.get(talent) || 0) + value_free);
                    if (!talent_advances.has(talent)) talent_advances.set(talent, 0);
                }

                // Granted Skills & Talents: skill Advances are paid like career
                // Advances, less the row's discount per Advance (5 for a skill
                // granted by a talent); granted talent ranks are free.
                // "Bought outside career" (5e p44, p201): talent ranks are paid as
                // usual; a skill's Advances cost double, so their cost is added again.
                const skill_discount = new Map();
                const bought_skills = [];
                for (const id of ids.grants) {
                    const row = `repeating_grants_${id}`;
                    const name = (values[`${row}_grant_name`] || "").trim();
                    if (!name) continue;
                    const advances = parseInt(values[`${row}_grant_advances`]) || 0;
                    const bought = values[`${row}_grant_source`] === "Bought";
                    if (bought && values[`${row}_grant_type`] === "talent") {
                        talent_advances.set(name, (talent_advances.get(name) || 0) + Math.max(1, advances));
                        if (!talent_advances_free.has(name)) talent_advances_free.set(name, 0);
                    } else if (bought) {
                        if (!skill_advances.has(name)) skill_advances.set(name, 0);
                        if (!skill_advances_free.has(name)) skill_advances_free.set(name, 0);
                        bought_skills.push([name, advances]);
                    } else if (values[`${row}_grant_source`] === "Gift" && values[`${row}_grant_type`] !== "talent") {
                        // Free Advances: they raise the skill but cost no XP.
                        skill_advances_free.set(name, (skill_advances_free.get(name) || 0) + advances);
                        if (!skill_advances.has(name)) skill_advances.set(name, 0);
                    } else if (values[`${row}_grant_type`] === "talent") {
                        talent_advances_free.set(name, (talent_advances_free.get(name) || 0) + Math.max(1, advances));
                        if (!talent_advances.has(name)) talent_advances.set(name, 0);
                    } else {
                        skill_advances.set(name, (skill_advances.get(name) || 0) + advances);
                        if (!skill_advances_free.has(name)) skill_advances_free.set(name, 0);
                        const discount = parseInt(values[`${row}_grant_discount`]) || 0;
                        const key = name.toLowerCase();
                        skill_discount.set(key, Math.max(skill_discount.get(key) || 0, discount));
                    }
                }

                // Settings > Non-Career Advances: skills sit on top of career Advances and
                // cost what the row's Cost says (Free adds nothing, as before 2.10.9).
                const costFactor = (v) => v === "double" ? 2 : v === "career" ? 1 : 0;
                for (const id of ids["noncareer-skills"]) {
                    const name = (values[`repeating_noncareer-skills_${id}_advance_name`] || "").trim();
                    const advances = parseInt(values[`repeating_noncareer-skills_${id}_advance_advances`]) || 0;
                    const factor = costFactor(values[`repeating_noncareer-skills_${id}_advance_cost`]);
                    if (!name || advances <= 0 || !factor) continue;
                    if (!skill_advances.has(name)) skill_advances.set(name, 0);
                    if (!skill_advances_free.has(name)) skill_advances_free.set(name, 0);
                    bought_skills.push([name, advances, factor]);
                }

                let xp = 0;

                characteristic_advances.forEach((value, key) => xp += calculateCharacteristicXP(value, characteristic_advances_free.get(key)));
                skill_advances.forEach((value, key) => xp += calculateSkillXP(value, skill_advances_free.get(key) || 0));
                skill_advances.forEach((value, key) => xp -= (skill_discount.get((key || "").trim().toLowerCase()) || 0) * (parseInt(value) || 0));
                talent_advances.forEach((value, key) => xp += calculateTalentXP(value, talent_advances_free.get(key) || 0));
                // Bought skill Advances sit on top of the career ones and cost double.
                bought_skills.forEach(([name, advances, factor = 2]) => {
                    const before = skill_advances.get(name) || 0;
                    const free = skill_advances_free.get(name) || 0;
                    const once = calculateSkillXP(before + advances, free) - calculateSkillXP(before, free);
                    skill_advances.set(name, before + advances);
                    xp += factor * once;
                });

                // Non-career Characteristic Advances also sit on top, at their chosen cost.
                sl.characteristics.forEach(characteristic => {
                    const advances = parseInt(values[`${characteristic}_noncareer`]) || 0;
                    const factor = costFactor(values[`${characteristic}_noncareer_cost`]);
                    if (advances <= 0 || !factor) return;
                    const before = characteristic_advances.get(characteristic) || 0;
                    const free = characteristic_advances_free.get(characteristic) || 0;
                    xp += factor * (calculateCharacteristicXP(before + advances, free) - calculateCharacteristicXP(before, free));
                });

                for (const id of ids.experiencespent) {
                    const value = parseInt(values[`repeating_experiencespent_${id}_experience_amount`]) || 0;

                    xp += value;
                }

                const updateAttrs = {};
    
                updateAttrs[`spent_xp`] = xp;
    
                setAttrs(updateAttrs, recalculateCurrentXP);

            });

        });

    }

    const recalculateEarnedXP = () => {
        const attrs = [];

        getSectionIDs("experience", id_array => {

            id_array.forEach(id => {
                attrs.push(`repeating_experience_${id}_experience_amount`);
            });

            attrs.push(`experience_mod`);
            attrs.push(`creation_xp`);

            getAttrs(attrs, values => {
                const int_values = Object.values(values).map(item => parseInt(item) || 0).filter(item => item > 0);
                const total_xp = int_values.reduce((a,b) => a+b, 0);

                setAttrs({total_xp: total_xp}, recalculateCurrentXP);
            });
        });
    }

    const recalculateCurrentXP = () => {
        getAttrs(["total_xp","spent_xp"], values => {
            const total = parseInt(values["total_xp"]) || 0;
            const spent = parseInt(values["spent_xp"]) || 0;
            const current = total - spent;

            setAttrs({current_xp:current});
        });
    }

    const consolidateXP = () => {
        
        let date = ( new Date() ).toLocaleDateString();
        
        getAttrs(["total_xp"], values => {

            getSectionIDs("experience", id_array => {

                id_array.forEach(id => removeRepeatingRow(`repeating_experience_${id}`));

            });

            const new_id = generateRowID();

            setAttrs({
                [`repeating_experience_${new_id}_experience_desc`]:`XP Consolidated (${date})`,
                [`repeating_experience_${new_id}_experience_amount`]:values.total_xp,
            });

        });
    }

    const calculateCharacteristicAdvances = (characteristic) => {
        getSectionIDs("careers", id_array => {
            const attrs = [];

            id_array.forEach(id => {
                attrs.push(`repeating_careers_${id}_career_${characteristic}_advances`); 
                attrs.push(`repeating_careers_${id}_career_${characteristic}_init`);     
            });

            attrs.push(`${characteristic}_noncareer`);

            getAttrs(attrs, values => {
                const int_values = Object.values(values).map(item => parseInt(item) || 0);
                const total_advances = int_values.reduce((a,b) => a+b);

                setAttrs({[`${characteristic}_advances`]:total_advances});
            });
        });   
    }

    // Map a skill name as written in a career, species or origin entry to the
    // sheet: a plain skill, a fixed specialisation, or a row in a grouped
    // skill. Text after a dash is an explanatory note ("Melee (Lightsaber —
    // defensive form only)"). Unresolved choices ("1H/2H", "Rural or Urban",
    // "Any") are skipped until the player picks one.
    const resolveSkillName = (name) => {
        const text = (name || "").trim();
        if (!text) return null;
        const lower = text.toLowerCase();

        const alias = sl.skill_aliases[lower];
        if (alias) {
            if (sl.skills.includes(alias)) return {type: "skill", attr: alias};
            if (sl.specialisations.includes(alias)) return {type: "specialisation", attr: alias};
        }

        const plain = lower.replace(/ /g, "-");
        if (sl.skills.includes(plain)) return {type: "skill", attr: plain};

        const match = text.match(/^([^(]+)\((.*)\)\s*$/);
        if (!match) return null;

        const group = match[1].trim().toLowerCase().replace(/ /g, "-");
        const groupAttr = group;
        const specialisation = match[2].split(/\s+[—–]\s+|\s+-\s+/)[0].trim();
        const specLower = specialisation.toLowerCase();

        if (!specialisation) return null;

        // Fixed specialisation rows ("Ranged (Grenade/Explosives)", "Melee (Two-Handed)").
        const specAttr = specLower.replace(/[ \/]/g, "_");
        if (sl.specialisations.includes(specAttr)) return {type: "specialisation", attr: specAttr};

        // Choices ("Blaster Pistol or Blaster Rifle", "Air/Land/Water", "Any") wait for the player.
        if (/\/|\bor\b|^any\b/i.test(specialisation)) return null;

        if (sl.repeating_skills.includes(groupAttr)) return {type: "repeating", group: groupAttr, specialisation: specialisation};

        return null;
    };

    const calculateSkillAdvances = () => {
        getSectionIDs("careers", id_array => {

            getSectionIDs("noncareer-skills", id_array_2 => {
            getSectionIDs("grants", grant_ids => {
                const attrs = [];
                const skills = new Map();

                // Granted skills (Granted Skills & Talents) count like career advances.
                grant_ids.forEach(id => attrs.push(`repeating_grants_${id}_grant_type`, `repeating_grants_${id}_grant_name`, `repeating_grants_${id}_grant_advances`));

                id_array.forEach((id, index) => {

                    for (let i = 1; i <= 4; i++) {
                        for (let j = 1; j <= careerSkillSlots(i); j++) {
                            attrs.push(`repeating_careers_${id}_career_skill_${i}_${j}_name`); 
                            attrs.push(`repeating_careers_${id}_career_skill_${i}_${j}_advances`); 
                            if (i === 1) attrs.push(`repeating_careers_${id}_career_skill_${i}_${j}_init`); 
                        }
                    }
                });

                id_array_2.forEach((id) => {
                    attrs.push(`repeating_noncareer-skills_${id}_advance_name`)
                    attrs.push(`repeating_noncareer-skills_${id}_advance_advances`)
                });

                for (let i = 1; i <= SPECIES_SKILL_SLOTS; i++) {
                    attrs.push(`species_skill_${i}_name`); 
                    attrs.push(`species_skill_${i}_advances`);
                }
                // skill_advances_set (2.10.6) lists the skills this calculation set last time,
                // so a removed grant, career skill or species skill takes back its Advances.
                // Skills it never set (typed in by hand) are left alone.
                attrs.push("skill_advances_set");
        
                getAttrs(attrs, values => {
                    let previous = [];
                    try { previous = JSON.parse(values.skill_advances_set || "[]"); } catch (e) { previous = []; }
                    delete values.skill_advances_set;
                    const skill_list = Object.entries(values);
                    const isGrantedTalent = (key) => key.startsWith("repeating_grants_") && values[key.replace(/_grant_name$/, "_grant_type")] === "talent";
                    const names = skill_list.filter(([key, value]) => key.match(/name/g) && value !== "" && !isGrantedTalent(key));

                    names.forEach(([id, name]) => {
                        const value_addr = id.substring(0,id.length-4) + "advances";
                        const init_addr = id.substring(0,id.length-4) + "init";
                        const value = parseInt(values[value_addr]) || 0;
                        const init = parseInt(values[init_addr]) || 0;

                        const current = skills.get(name) || 0;

                        const set = current + value + init;

                        skills.set(name, set);
                    });

                    const updateAttrs = {};
                    const setNow = [];

                    skills.forEach((value, key) => {
                        const target = resolveSkillName(key);

                        if (!target) return;
                        setNow.push(target.type === "repeating" ? `repeating:${target.group}:${target.specialisation.toLowerCase()}` : target.attr);

                        if (target.type === "skill") {
                            updateAttrs[`${target.attr}_advances`] = value;
                        } else if (target.type === "specialisation") {
                            updateAttrs[`${target.attr}_advances`] = value;
                            if (value > 0) updateAttrs[`${target.attr}_control`] = "on";
                        } else if (target.type === "repeating") {
                            modifyRepeatingSkill(target.group, target.specialisation, value);
                        }
                    });

                    previous.filter(key => !setNow.includes(key)).forEach(key => {
                        if (key.startsWith("repeating:")) {
                            const [, group, specialisation] = key.split(":");
                            modifyRepeatingSkill(group, specialisation, 0);
                        } else {
                            updateAttrs[`${key}_advances`] = 0;
                        }
                    });
                    const list = JSON.stringify([...new Set(setNow)].sort());
                    if (list !== JSON.stringify([...previous].sort())) updateAttrs.skill_advances_set = list;

                    setAttrs(updateAttrs);

                });

            });
            });   

        });   
    }

    const modifyRepeatingSkill = (group, specialisation, value) => {

        getSectionIDs(group, id_array => {
            const attrs = [];
            const updateAttrs = {};

            id_array.forEach(id => {
                const addr = `repeating_${group}_${id}`;
                attrs.push(`${addr}_specialisation_name`);
            });

            getAttrs(attrs, values => {
                const specialisation_test = specialisation.toLowerCase();
                const key = Object.keys(values).find(k => (values[k] || "").trim().toLowerCase() === specialisation_test);

                if (key) {
                    const new_key = `${key.substring(0, key.length-5)}_advances`;
                    
                    updateAttrs[new_key] = value;
                } else if (value > 0) {
                    const new_id = generateRowID();
                    updateAttrs[`repeating_${group}_${new_id}_specialisation_name`] = specialisation;
                    updateAttrs[`repeating_${group}_${new_id}_specialisation_advances`] = value;
                }

                setAttrs(updateAttrs);
            });
        });
    };

    const calculateTalentAdvances = () => {
        getSectionIDs("careers", id_array => {
        getSectionIDs("grants", grant_ids => {
            const attrs = [];
            const talents = new Map();

            grant_ids.forEach(id => attrs.push(`repeating_grants_${id}_grant_type`, `repeating_grants_${id}_grant_name`, `repeating_grants_${id}_grant_advances`));

            id_array.forEach((id, index) => {

                for (let i = 1; i <= 4; i++) {
                    for (let j = 1; j <= 5; j++) {
                        attrs.push(`repeating_careers_${id}_career_talent_${i}_${j}_name`); 
                        attrs.push(`repeating_careers_${id}_career_talent_${i}_${j}_advances`); 
                        if (index === 0) attrs.push(`repeating_careers_${id}_career_talent_${i}_${j}_init`); 
                    }
                }
            });

            for (let i = 1; i <= 10; i++) {
                attrs.push(`species_talent_${i}_name`); 
                attrs.push(`species_talent_${i}_advances`);
            }
            // talent_advances_set (2.10.7): the talents this calculation gave ranks last time.
            // When one is no longer given (a grant or career talent removed), its row's ranks go
            // to 0. The row stays, with its description and notes; the player can delete it.
            attrs.push("talent_advances_set");
    
            getAttrs(attrs, values => {
                let previous = [];
                try { previous = JSON.parse(values.talent_advances_set || "[]"); } catch (e) { previous = []; }
                delete values.talent_advances_set;
                // Granted talents: free ranks, at least one per row.
                grant_ids.forEach(id => {
                    const row = `repeating_grants_${id}`;
                    const name = (values[`${row}_grant_name`] || "").trim();
                    if (values[`${row}_grant_type`] !== "talent" || !name) return;
                    talents.set(name, (talents.get(name) || 0) + Math.max(1, parseInt(values[`${row}_grant_advances`]) || 0));
                });

                const talent_list = Object.entries(values).filter(([key]) => !key.startsWith("repeating_grants_"));
                const names = talent_list.filter(([key, value]) => key.match(/name/g) && value !== "");

                names.forEach(([id, name]) => {
                    const value_addr = id.substring(0,id.length-4) + "advances"; 
                    const init_addr = id.substring(0,id.length-4) + "init";
                    const value = parseInt(values[value_addr]) || 0;
                    const init = parseInt(values[init_addr]) || 0;

                    const current = talents.get(name) || 0;

                    const set = current + value + init;

                    talents.set(name, set);
                });

                const setNow = [...new Set([...talents].filter(([, v]) => v > 0).map(([k]) => k.trim().toLowerCase()))].sort();
                const removed = previous.filter(n => !setNow.includes(n));
                if (removed.length || JSON.stringify(setNow) !== JSON.stringify([...previous].sort())) {
                    getSectionIDs("talent", ids => {
                        getAttrs(ids.map(id => `repeating_talent_${id}_talent_name`), rows => {
                            const update = {talent_advances_set: JSON.stringify(setNow)};
                            ids.forEach(id => {
                                const name = (rows[`repeating_talent_${id}_talent_name`] || "").trim().toLowerCase();
                                if (removed.includes(name)) update[`repeating_talent_${id}_talent_ranks`] = 0;
                            });
                            setAttrs(update);
                        });
                    });
                }

                talents.forEach((value, key) => {
                    if (value !== 0) {

                        getSectionIDs("talent", id_array => {
                            const attrs = [];
                            const updateAttrs = {};

                            id_array.forEach(id => {
                                const addr = `repeating_talent_${id}`;
                                attrs.push(`${addr}_talent_name`);
                            });

                            getAttrs(attrs, values => {
                                const value_array = Object.values(values).filter(item => item !== "");
                                const value_array_test = value_array.map(item => item.toLowerCase());

                                const key_array = Object.keys(values).filter(item => item !== "");

                                let page_name = key.trim() || key;

                                if (value_array_test.includes(page_name.toLowerCase())) {
                                    const index = value_array_test.indexOf(page_name.toLowerCase());
                                    const array_key = key_array[index];
                                    const new_key = `${array_key.substring(0, array_key.length-5)}_ranks`;
                                    
                                    updateAttrs[new_key] = value;
                                } else if (value > 0) {
                                    const new_id = generateRowID();

                                    updateAttrs[`repeating_talent_${new_id}_talent_name`] = key;
                                    updateAttrs[`repeating_talent_${new_id}_talent_ranks`] = value;
                                }

                                setAttrs(updateAttrs);
                                
                            });
                        });

                    }

                });

            });

        });
        });
    }

    const calculateInitColumns = (source_attribute, new_value) => {
        const attrs = [];
        const source_type = (source_attribute.match(/talent/g)) ? "talent" :
                            (source_attribute.match(/career_skill/g)) ? "skill" :
                            false;
        const source_id = helperFunctions.extractRepeatingId(source_attribute, "careers");
        const is_init = source_attribute.match(/init/);

        if (!source_type || !is_init) return;

        if (source_type === "talent") {
            for (let i = 1; i <= 5; i++) {
                attrs.push(`${source_id}_career_talent_1_${i}_init`); 
            }
        }

        if (source_type === "skill") {
            for (let i = 1; i <= careerSkillSlots(1); i++) {
                attrs.push(`${source_id}_career_skill_1_${i}_init`); 
            }
        }

        getAttrs(attrs, values => {
            const spent = Object.values(values).filter(item => item !== "").map(item => parseInt(item));
            if (spent.length === 0) return;
            const total = spent.reduce((a,b) => a+b) || 0;
            const maximum_allowed = (source_type === "skill") ? 40 : 1;
            
            if (total > maximum_allowed) {
                const difference = parseInt(new_value) - (total - maximum_allowed);

                setAttrs({[source_attribute]:difference});
            }

        });

    }

    const updateAdvances = () => {
        sl.characteristics.forEach(characteristic => calculateCharacteristicAdvances(characteristic));
        calculateSkillAdvances();
        calculateTalentAdvances();

        setAttrs({advances_changed:0});
    }

    // Trappings, Weapons & Armor Functions

    const calculateArmour = () => {
        
        getSectionIDs("armour", id_array=> {
            const attrs = []

            id_array.forEach(id => {
                attrs.push(`repeating_armour_${id}_armour_points`);
                attrs.push(`repeating_armour_${id}_armour_locations`);
                attrs.push(`repeating_armour_${id}_armour_worn`);
            });

            getAttrs(attrs, values => {
                let armour_head = 0;
                let armour_leftarm = 0;
                let armour_rightarm = 0;
                let armour_body = 0;
                let armour_leftleg = 0;
                let armour_rightleg = 0;
                let armour_shield = 0;
                let armour_all = 0;

                id_array.forEach(id => {
                    const points = parseInt(values[`repeating_armour_${id}_armour_points`]) || 0;
                    const locations = values[`repeating_armour_${id}_armour_locations`];
                    const worn = values[`repeating_armour_${id}_armour_worn`];

                    const locations_array = locations.split(",").map(location => location.trim().replace(" ",""));
                    const locations_array_test = locations_array.map(location => location.toLowerCase());

                    if (worn === "on") {

                        if (locations_array_test.includes("head") || locations_array.includes("H")) armour_head += points;
                        if (locations_array_test.includes("leftarm") || locations_array.includes("LA")) armour_leftarm += points;
                        if (locations_array_test.includes("rightarm") || locations_array.includes("RA")) armour_rightarm += points;
                        if (locations_array_test.includes("body") || locations_array.includes("B")) armour_body += points;
                        if (locations_array_test.includes("leftleg") || locations_array.includes("LL")) armour_leftleg += points;
                        if (locations_array_test.includes("rightleg") || locations_array.includes("RL")) armour_rightleg += points;
                        if (locations_array_test.includes("shield") || locations_array.includes("S")) armour_shield += points;
                        if (locations_array_test.includes("all") || locations_array.includes("ALL")) armour_all += points;

                    }

                    const location_out = locations_array.map(item => {
                        return (item.toLowerCase() === "head" || item === "H") ? "H" : 
                               (item.toLowerCase() === "leftarm" || item === "LA") ? "LA" : 
                               (item.toLowerCase() === "rightarm" || item === "RA") ? "RA" : 
                               (item.toLowerCase() === "body" || item === "B") ? "B" : 
                               (item.toLowerCase() === "leftleg" || item === "LL") ? "LL" : 
                               (item.toLowerCase() === "rightleg" || item === "RL") ? "RL" : 
                               (item.toLowerCase() === "shield" || item === "S") ? "S" :  
                               (item.toLowerCase() === "all" || item === "ALL") ? "ALL" : 
                               "";
                    }).filter(item => item !== "").join(", ");

                    setAttrs({
                        [`repeating_armour_${id}_armour_locations_display`]: location_out 
                    })
                });

                setAttrs({
                    armour_head:armour_head + armour_all,
                    armour_rightarm:armour_rightarm + armour_all,
                    armour_leftarm:armour_leftarm + armour_all,
                    armour_body:armour_body + armour_all,
                    armour_leftleg:armour_leftleg + armour_all,
                    armour_rightleg:armour_rightleg + armour_all,
                    armour_shield:armour_shield + armour_all,
                });

            });

        });
    }

    const calculateMaxEncumbrance = () => {
        const attrs = ["strength_bonus", "toughness_bonus", "encumbrance_bonus", "encumbrance_mod"];

        getAttrs(attrs, values => {
            const strength_bonus = parseInt(values["strength_bonus"]) || 0;
            const toughness_bonus = parseInt(values["toughness_bonus"]) || 0;
            const encumbrance_bonus = parseInt(values["encumbrance_bonus"]) || 0;
            const encumbrance_mod = parseInt(values["encumbrance_mod"]) || 0;

            const new_enc = strength_bonus + toughness_bonus + encumbrance_bonus + encumbrance_mod;

            const updateAttrs = {};

            updateAttrs["encumbrance_max"] = new_enc;
            
            setAttrs(updateAttrs);
        });
    }

    const calculateCurrentEncumbrance = () => {        
        
        getSectionIDs("trappings", trappings_array => {
            getSectionIDs("armour", armour_array => {
                getSectionIDs("weapons", weapons_array => {
                    const attrs = []
                    
                    armour_array.forEach(id => {
                        attrs.push(`repeating_armour_${id}_armour_enc`);
                        attrs.push(`repeating_armour_${id}_armour_worn`);
                    });
                    
                    weapons_array.forEach(id => {
                        attrs.push(`repeating_weapons_${id}_weapon_enc`);
                    });

                    trappings_array.forEach(id => { 
                        attrs.push(`repeating_trappings_${id}_trappings_enc`);
                        attrs.push(`repeating_trappings_${id}_trappings_amount`);
                        attrs.push(`repeating_trappings_${id}_trappings_inenc`);
                        attrs.push(`repeating_trappings_${id}_trappings_worn`);
                    });

                    getAttrs(attrs, values => {

                        let total_enc = 0;

                        armour_array.forEach(id => {
                            const worn = values[`repeating_armour_${id}_armour_worn`] || false;
                            const enc = parseInt(values[`repeating_armour_${id}_armour_enc`])
                            const total = (enc > 0 && worn === "on") ? enc - 1 : enc || 0

                            total_enc += total;
                        });

                        weapons_array.forEach(id => {
                            const enc = parseInt(values[`repeating_weapons_${id}_weapon_enc`]) || 0;

                            total_enc += enc;
                        });
                        
                        trappings_array.forEach(id => {
                            const enc = parseInt(values[`repeating_trappings_${id}_trappings_enc`]) || 0;
                            const amount = parseInt(values[`repeating_trappings_${id}_trappings_amount`]) || 1;
                            const worn = values[`repeating_trappings_${id}_trappings_worn`] || false;
                            const inenc = values[`repeating_trappings_${id}_trappings_inenc`] || "0";

                            const total = (enc > 0 && worn === "on") ? (enc - 1) * amount : enc * amount;

                            if (inenc === "on") total_enc += total;
                        });

                        setAttrs({encumbrance:total_enc})

                    });

                });

            });

        });

    }

    const calculateMaxWounds = () => {
        const attrs = ["strength_bonus", "toughness_bonus", "willpower_bonus", "size", "wound_mod", "wounds", "wounds_max"];

        getAttrs(attrs, values => {
            const strength_bonus = parseInt(values["strength_bonus"]) || 0;
            const toughness_bonus = parseInt(values["toughness_bonus"]) || 0;
            const willpower_bonus = parseInt(values["willpower_bonus"]) || 0;
            const size = values["size"] || "average";
            const size_test = size.toLowerCase();
            const wound_mod = parseInt(values["wound_mod"]) || 0;

            const new_wounds = (size_test === "tiny") ? 1 :
                               (size_test === "little") ? toughness_bonus : 
                               (size_test === "small") ? (toughness_bonus * 2) + willpower_bonus : 
                               (size_test === "average") ? strength_bonus + (toughness_bonus * 2) + willpower_bonus : 
                               (size_test === "large") ? (strength_bonus + (toughness_bonus * 2) + willpower_bonus) * 2 : 
                               (size_test === "enormous") ? (strength_bonus + (toughness_bonus * 2) + willpower_bonus) * 4 : 
                               (size_test === "monstrous") ? (strength_bonus + (toughness_bonus * 2) + willpower_bonus) * 8 : 
                               (strength_bonus + (toughness_bonus * 2) + willpower_bonus) * 2;

            const updateAttrs = {};

            updateAttrs["wounds_max"] = new_wounds + wound_mod;
            // A blank Current Wounds (new character) starts at full, and Current is
            // never left above a lower Max (retest 3: species change Human to Halfling).
            // An unhurt character (Current = old Max) stays at full when Max changes, so
            // Current follows Max while a new character's Initials go in (retest 4).
            const current = (values["wounds"] || "").toString().trim();
            const old_max = (values["wounds_max"] || "").toString().trim();
            if (current === "" || parseInt(current) > updateAttrs["wounds_max"] || (old_max !== "" && current === old_max)) updateAttrs["wounds"] = updateAttrs["wounds_max"];
            
            setAttrs(updateAttrs);
        });
        
    }  

    const incrementAdvantage = () => {
        getAttrs(["advantage", "setting_max_advantage"], values => {
            const maximum = (values.setting_max_advantage && parseInt(values.setting_max_advantage) > 0) ? parseInt(values.setting_max_advantage) : 9999;
            const advantage = (parseInt(values.advantage) < maximum) ? parseInt(values.advantage) + 1 : parseInt(values.advantage);
            
            setAttrs({advantage:advantage});
        });
    }

    const decrementAdvantage = () => {
        getAttrs(["advantage"], values => {
            const advantage = (parseInt(values.advantage) > 0) ? parseInt(values.advantage) - 1 : 0;
            
            setAttrs({advantage:advantage});
        });
    }

    const updateWeaponDamage = (attribute) => {
        const section = "weapons";   
        const repeating_id = helperFunctions.extractRepeatingId(attribute, section);

        const attrs = [];

        attrs.push(`${repeating_id}_weapon_damage_flat`); 
        attrs.push(`${repeating_id}_weapon_damage_bonus`); 

        getAttrs(attrs, values => {
            // An empty Damage box counts as 0, so the roll never sees "@{strength_bonus}+".
            const flat = (values[`${repeating_id}_weapon_damage_flat`] || "").trim() || "0";
            const string = (values[`${repeating_id}_weapon_damage_bonus`] === "on") ? `@{strength_bonus}+${flat}` : flat;
            
            setAttrs({
                [`${repeating_id}_weapon_damage`]:string
            });
        })
    }

    const updateWeaponTarget = (attribute) => {
        const section = "weapons";   
        const repeating_id = helperFunctions.extractRepeatingId(attribute, section);

        getAttrs([`${repeating_id}_weapon_group`], values => {

            // A new row shows Basic in the Group list but Roll20 has not saved it yet.
            const group = values[`${repeating_id}_weapon_group`] || "";
            const name = (group || "Basic").toLowerCase().replace(/[ \/]/g, "_");
    
            getAttrs([name], values => {
                const display = values[name];
                const target = `@{${name}}`;
                
                const update = {
                    [`${repeating_id}_weapon_target`]:target,
                    [`${repeating_id}_weapon_target_display`]:display,
                };
                if (!group) update[`${repeating_id}_weapon_group`] = "Basic";
                setAttrs(update);
            });
        });
    }

    // Wealth (as the 4e sheet): 1 GC = 20 SS, 1 SS = 12 D.
    const currencyConversion = (conversion) => {
        getAttrs(["gold", "silver", "brass"], values => {
            const gold = parseInt(values.gold) || 0;
            const silver = parseInt(values.silver) || 0;
            const brass = parseInt(values.brass) || 0;

            if (conversion === "gold_to_silver" && gold >= 1) setAttrs({gold: gold - 1, silver: silver + 20});
            else if (conversion === "silver_to_gold" && silver >= 20) setAttrs({gold: gold + 1, silver: silver - 20});
            else if (conversion === "silver_to_brass" && silver >= 1) setAttrs({silver: silver - 1, brass: brass + 12});
            else if (conversion === "brass_to_silver" && brass >= 12) setAttrs({silver: silver + 1, brass: brass - 12});
        });
    };

    // Spells & Prayers. spell_type is Spell or Prayer, as the 4e sheet. A
    // prayer rolls Pray; a spell rolls the skill in spell_skill: Language
    // (Magick) (the 4e default) or one Channelling wind.
    // TODO(5e): check the casting skill against the 5e Magic chapter.
    const calculateSpellValue = (attribute) => {
        const section = "spells";
        const repeating_id = helperFunctions.extractRepeatingId(attribute, section);

        getAttrs(["magick", "pray", ...sl.winds, `${repeating_id}_spell_type`, `${repeating_id}_spell_skill`], values => {
            const isPrayer = isPrayerType(values[`${repeating_id}_spell_type`]);
            // 5e: spells are always cast with Language (Magick) (p235); Channelling is a
            // separate test whose SL is entered when casting. spell_skill is ignored.
            const skill = isPrayer ? "pray" : "magick";

            setAttrs({
                [`${repeating_id}_spell_total`]: `@{${skill}}`,
                [`${repeating_id}_spell_display`]: values[skill] || 0,
            });
        });
    }



    // Spell rows hold spells and prayers. "Prayer" is the 4e type; 5e splits
    // prayers into Blessings (Bless talent) and Miracles (Invoke talent), p217.
    const PRAYER_TYPES = ["Prayer", "Blessing", "Miracle"];
    const isPrayerType = (type) => PRAYER_TYPES.includes(type);

    // Spell library (Chapter 8). From the library select everything is filled in;
    // from a typed name only the fields that are still empty, so edited rows keep
    // their text. Petty spells keep "Petty" as their lore.
    const findSpell = (name) => {
        // Curly and straight apostrophes match (retest 5: "Hunter’s Hide").
        const norm = (text) => (text || "").replace(/[\u2018\u2019`]/g, "'").trim().toLowerCase();
        const key = norm(name);
        return key ? sl100Data.spells.find(sp => norm(sp.name) === key) : undefined;
    };

    const fillSpell = (attribute, name, overwrite) => {
        const row = helperFunctions.extractRepeatingId(attribute, "spells");
        const spell = findSpell(name);
        if (!spell) return;
        const fields = {name: spell.name, type: "Spell", lore: spell.lore, cn: String(spell.cn), range: spell.range,
            target: spell.target, duration: spell.duration, description: spell.text};
        getAttrs(Object.keys(fields).map(f => `${row}_spell_${f}`), values => {
            const update = {};
            Object.entries(fields).forEach(([f, value]) => {
                const current = (values[`${row}_spell_${f}`] || "").toString().trim();
                const empty = current === "" || (f === "cn" && String(current) === "0") || (f === "type" && current === "Spell");
                if (overwrite || empty) update[`${row}_spell_${f}`] = value;
            });
            if (overwrite) update[`${row}_spell_library`] = "";
            setAttrs(update, {silent: true}, () => {
                calculateSpellValue(`${row}_spell_type`);
                applySpellFilter();
            });
        });
    };

    // Prayer library (Chapter 7): Blessings and each cult's Miracles. Same fill
    // rules as the spell library. A Blessing keeps the row's Deity if it has one.
    const findPrayer = (name) => {
        const norm = (text) => (text || "").replace(/[\u2018\u2019`]/g, "'").trim().toLowerCase();
        const key = norm(name);
        return key ? sl100Data.prayers.find(pr => norm(pr.name) === key) : undefined;
    };

    // A Blessing takes the given deity only if that cult has it (p220); with one
    // cult it takes that one, otherwise the Deity is left blank.
    const prayerDeity = (prayer, deity) => prayer.deity ||
        (deity && prayer.deities.includes(deity) ? deity : (prayer.deities.length === 1 ? prayer.deities[0] : ""));

    const prayerFields = (prayer, deity) => ({name: prayer.name, type: prayer.kind, deity: prayerDeity(prayer, deity),
        cn: "0", range: prayer.range, target: prayer.target, duration: prayer.duration, description: prayer.text});

    const fillPrayer = (attribute, name, overwrite) => {
        const row = helperFunctions.extractRepeatingId(attribute, "spells");
        const prayer = findPrayer(name);
        if (!prayer) return;
        getAttrs(["cult", ...["name", "type", "deity", "cn", "range", "target", "duration", "description"].map(f => `${row}_spell_${f}`)], values => {
            const rowDeity = values[`${row}_spell_deity`];
            const fields = prayerFields(prayer, rowDeity && prayer.deities.includes(rowDeity) ? rowDeity : values.cult);
            const update = {};
            Object.entries(fields).forEach(([f, value]) => {
                const current = (values[`${row}_spell_${f}`] || "").toString().trim();
                const empty = current === "" || (f === "cn" && String(current) === "0") || (f === "type" && (current === "Spell" || current === "Prayer"));
                if (overwrite || empty) update[`${row}_spell_${f}`] = value;
            });
            if (overwrite) update[`${row}_spell_prayer_library`] = "";
            setAttrs(update, {silent: true}, () => {
                calculateSpellValue(`${row}_spell_type`);
                applySpellFilter();
            });
        });
    };

    // Magic notice (2.10.0). The core rules (Talents chapter) say: one Bless and
    // one Invoke (Deity) "under normal circumstances"; Bless or Invoke can't be
    // held with Channelling, Arcane Magic, Chaos Magic, Petty Magic, Witch! or
    // Magic Resistance; one Arcane Lore, plus one Dark Lore with GM permission.
    // Long campaigns make exceptions, so this only records them for the GM.
    const DARK_LORES = ["daemonology", "necromancy"];
    // Talent names come from the Talents list, the species talents and talent rows
    // in Granted Skills & Talents (gifts). Channelling counts when any
    // fixed wind (azyr_advances ... ulgu_advances) or repeating_channelling row has
    // Advances. A notice the GM approved stays hidden
    // until the text changes; then it shows again (magic_notice_approved).
    const checkMagicRules = () => {
        getSectionIDs("talent", talentIds => getSectionIDs("grants", grantIds => getSectionIDs("channelling", channelIds => {
            const attrs = ["magic_notice", "magic_notice_hide", "magic_notice_approved", ...sl.winds.map(w => `${w}_advances`)];
            talentIds.forEach(id => attrs.push(`repeating_talent_${id}_talent_name`, `repeating_talent_${id}_talent_ranks`));
            grantIds.forEach(id => attrs.push(`repeating_grants_${id}_grant_type`, `repeating_grants_${id}_grant_name`));
            channelIds.forEach(id => attrs.push(`repeating_channelling_${id}_specialisation_advances`));
            for (let i = 1; i <= 10; i++) attrs.push(`species_talent_${i}_name`);
            getAttrs(attrs, values => {
                const names = [
                    // A talent row set to 0 ranks (e.g. its grant was removed) isn't held.
                    // Roll20 can return the rank as the number 0 or the text "0"; a blank rank still counts.
                    ...talentIds.filter(id => { const r = String(values[`repeating_talent_${id}_talent_ranks`] ?? "").trim(); return r === "" || Number(r) !== 0; }).map(id => values[`repeating_talent_${id}_talent_name`]),
                    ...grantIds.filter(id => values[`repeating_grants_${id}_grant_type`] === "talent").map(id => values[`repeating_grants_${id}_grant_name`]),
                    ...[...Array(10).keys()].map(i => values[`species_talent_${i + 1}_name`])
                ].map(n => (n || "").trim()).filter(Boolean);
                const channelling = sl.winds.reduce((sum, w) => sum + (parseInt(values[`${w}_advances`]) || 0), 0) + channelIds.reduce((sum, id) => sum + (parseInt(values[`repeating_channelling_${id}_specialisation_advances`]) || 0), 0);
                const held = (base) => names.filter(n => talentBase(n) === base);
                const spec = (n) => ((n.match(/\(([^)]*)\)/) || [])[1] || "").trim();
                const bless = held("bless"), invoke = held("invoke");
                const divine = [...bless, ...invoke];
                const arcaneTalents = [...held("arcane magic"), ...held("chaos magic"), ...held("petty magic"), ...held("witch!"), ...held("magic resistance")];
                if (channelling > 0) arcaneTalents.push(t("Channelling Advances", "Channelling Advances"));
                const notes = [];
                const distinct = (list) => [...new Set(list.map(n => spec(n).toLowerCase()).filter(Boolean))];
                if (distinct(bless).length > 1) notes.push(`${t("More than one Bless", "More than one Bless")}: ${[...new Set(bless)].join(", ")}.`);
                if (distinct(invoke).length > 1) notes.push(`${t("More than one Invoke", "More than one Invoke")}: ${[...new Set(invoke)].join(", ")}.`);
                if (divine.length && arcaneTalents.length) notes.push(`${[...new Set(divine)].join(", ")} ${t("with", "with")} ${[...new Set(arcaneTalents)].join(", ")}: ${t("the core rules keep these apart.", "the core rules keep these apart.")}`);
                const lores = distinct(held("arcane magic"));
                const plain = lores.filter(l => !DARK_LORES.some(d => l.includes(d)));
                const dark = lores.filter(l => DARK_LORES.some(d => l.includes(d)));
                if (plain.length > 1) notes.push(`${t("More than one Arcane Lore", "More than one Arcane Lore")}: ${plain.join(", ")}.`);
                if (dark.length > 1) notes.push(`${t("More than one Dark Lore", "More than one Dark Lore")}: ${dark.join(", ")}.`);
                else if (dark.length === 1 && plain.length) notes.push(`${t("A Dark Lore with an Arcane Lore needs the GM's permission", "A Dark Lore with an Arcane Lore needs the GM's permission")}: ${[...plain, ...dark].join(", ")}.`);
                const text = notes.join(" ");
                const update = {};
                if ((values.magic_notice || "") !== text) update.magic_notice = text;
                // A new, different notice is not covered by the GM's earlier approval.
                if (text && values.magic_notice_hide === "1" && text !== (values.magic_notice_approved || "")) {
                    update.magic_notice_hide = "0";
                    update.magic_notice_approved = "";
                }
                if (Object.keys(update).length) setAttrs(update, {silent: true});
            });
        })));
    };

    // Ticking "GM approved: hide this" records the notice the GM saw.
    const approveMagicNotice = (value) => {
        getAttrs(["magic_notice"], values => setAttrs({magic_notice_approved: value === "1" ? (values.magic_notice || "") : ""}, {silent: true}));
    };

    // Career step logger (Advances tab): adds an Experience Spends line for Advance
    // Career (100 XP, p196) or Change Career (100 XP in the Class, 200 XP to another,
    // p197). Nothing is required first; the line can be edited or deleted.
    const CAREER_STEPS = {
        advance: ["Advance Career", 100],
        same: ["Change Career (same Class)", 100],
        "class": ["Change Career (new Class)", 200]
    };
    const logCareerStep = () => {
        getAttrs(["careerstep_type", "careerstep_note", "career"], values => {
            const [label, xp] = CAREER_STEPS[values.careerstep_type] || CAREER_STEPS.advance;
            const note = (values.careerstep_note || "").trim();
            const row = `repeating_experiencespent_${generateRowID()}`;
            setAttrs({
                [`${row}_experience_desc`]: `${t(label, label)}${note ? `: ${note}` : values.career ? ` (${t("from", "from")} ${values.career})` : ""}`,
                [`${row}_experience_amount`]: xp,
                careerstep_note: ""
            });
        });
    };

    // "Add cult Blessings" (Magic tab): the Bless (Deity) talent gives all six
    // Blessings of the cult (p220). Adds the ones the character doesn't have yet.
    const addCultBlessings = () => {
        getAttrs(["cult", "pray"], top => {
            const cult = top.cult;
            if (!cult) return;
            getSectionIDs("spells", ids => {
                getAttrs(ids.map(id => `repeating_spells_${id}_spell_name`), values => {
                    const have = new Set(ids.map(id => (values[`repeating_spells_${id}_spell_name`] || "").toLowerCase()));
                    const update = {};
                    sl100Data.prayers.filter(pr => pr.kind === "Blessing" && pr.deities.includes(cult) && !have.has(pr.name.toLowerCase()))
                        .forEach(pr => {
                            const row = `repeating_spells_${generateRowID()}`;
                            Object.entries(prayerFields(pr, cult)).forEach(([f, value]) => { update[`${row}_spell_${f}`] = value; });
                            update[`${row}_spell_total`] = "@{pray}";
                            update[`${row}_spell_display`] = top.pray || 0;
                            update[`${row}_spell_settings`] = "0";
                        });
                    if (Object.keys(update).length) setAttrs(update, {silent: true}, () => applySpellFilter());
                });
            });
        });
    };

    // Lore filter and sort on the Magic tab. A row's lore matches the filter by
    // its short name ("Heavens" matches "Lore of Heavens"); "Prayer" shows prayers.
    const loreKey = (lore) => (lore || "").toLowerCase().replace(/^lore of (the )?/, "").replace(/ spells?$/, "").trim();

    const applySpellFilter = () => {
        getSectionIDs("spells", ids => {
            const attrs = ["spell_filter"];
            ids.forEach(id => attrs.push(`repeating_spells_${id}_spell_lore`, `repeating_spells_${id}_spell_type`, `repeating_spells_${id}_spell_hide`));
            getAttrs(attrs, values => {
                const filter = values.spell_filter || "";
                const update = {};
                ids.forEach(id => {
                    const isPrayer = isPrayerType(values[`repeating_spells_${id}_spell_type`]);
                    const shown = !filter || (filter === "Prayer" ? isPrayer : !isPrayer && loreKey(values[`repeating_spells_${id}_spell_lore`]) === loreKey(filter));
                    const hide = shown ? "0" : "1";
                    if (values[`repeating_spells_${id}_spell_hide`] !== hide) update[`repeating_spells_${id}_spell_hide`] = hide;
                });
                if (Object.keys(update).length) setAttrs(update, {silent: true});
            });
        });
    };

    const sortSpells = () => {
        getSectionIDs("spells", ids => {
            const attrs = [];
            ids.forEach(id => attrs.push(`repeating_spells_${id}_spell_lore`, `repeating_spells_${id}_spell_type`, `repeating_spells_${id}_spell_name`));
            getAttrs(attrs, values => {
                const order = sl100Data.spell_lores.map(loreKey);
                const rank = (id) => {
                    if (isPrayerType(values[`repeating_spells_${id}_spell_type`])) return order.length + 1;
                    const i = order.indexOf(loreKey(values[`repeating_spells_${id}_spell_lore`]));
                    return i < 0 ? order.length : i;
                };
                const name = (id) => (values[`repeating_spells_${id}_spell_name`] || "").toLowerCase();
                const sorted = [...ids].sort((a, b) => rank(a) - rank(b) || name(a).localeCompare(name(b)));
                setSectionOrder("spells", sorted);
            });
        });
    };

    // ---- WFRP 5e tests (core book p130-131) -------------------------------
    // SL = tens digit of the target - tens digit of the roll; difficulty and
    // other modifiers add to the SL, not the target. A final SL above 0 is a
    // success, below 0 a failure; at exactly 0 the dice decide (roll <= target
    // is a Marginal Success, else a Marginal Failure). 01-05 always succeeds,
    // 96-00 always fails. Advantage lets you swap the roll's digits if that is
    // better, Disadvantage makes you swap them if that is worse; each extra
    // source of either is +1 / -1 SL. Doubles (11, 22 ... 99, 00) are a
    // Critical on a success (at least +5 SL) or a Fumble on a failure (at most
    // -5 SL), unless the caller handles doubles itself (Casting, p235).
    // Written as a pure function so every roll can move to it later.
    const tens = (n) => (n >= 100 ? 10 : Math.floor(n / 10));
    const reverseRoll = (roll) => {
        if (roll >= 100) return 100;
        const swapped = (roll % 10) * 10 + Math.floor(roll / 10);
        return swapped === 0 ? 100 : swapped;
    };
    const isDouble = (roll) => roll >= 100 || (roll % 11 === 0 && roll > 0);

    const test5e = ({target, roll, mods = 0, advantage = 0, criticals = true}) => {
        const judge = (r, extra) => {
            let sl = tens(target) - tens(r) + extra;
            let success = sl > 0 ? true : sl < 0 ? false : r <= target;
            if (r <= 5 && !success) { success = true; sl = Math.max(sl, 0); }
            if (r >= 96 && success) { success = false; sl = Math.min(sl, 0); }
            return {roll: r, sl, success};
        };
        const better = (a, b) => (a.success !== b.success ? (a.success ? a : b) : (a.sl >= b.sl ? a : b));
        const worse = (a, b) => (better(a, b) === a ? b : a);
        const extra = mods + (advantage > 0 ? advantage - 1 : advantage < 0 ? advantage + 1 : 0);
        const plain = judge(roll, extra);
        const swapped = judge(reverseRoll(roll), extra);
        const used = advantage > 0 ? better(plain, swapped) : advantage < 0 ? worse(plain, swapped) : plain;
        const result = Object.assign({}, used, {double: isDouble(used.roll), reversed: used.roll !== roll, critical: false, fumble: false});
        if (criticals && result.double) {
            if (result.success) { result.critical = true; result.sl = Math.max(result.sl, 5); }
            else { result.fumble = true; result.sl = Math.min(result.sl, -5); }
        }
        return result;
    };

    // "+3" / "-2", and +0 / -0 for Marginal results.
    const formatSL = (sl, success) => (sl > 0 || (sl === 0 && success)) ? `+${sl}` : `-${Math.abs(sl)}`;

    const outcomeName = (sl, success) => {
        if (success) return sl >= 5 ? t("Astounding Success", "Astounding Success") : sl >= 3 ? t("Impressive Success", "Impressive Success") :
            sl >= 1 ? t("Success", "Success") : t("Marginal Success", "Marginal Success");
        return sl <= -5 ? t("Astounding Failure", "Astounding Failure") : sl <= -3 ? t("Impressive Failure", "Impressive Failure") :
            sl <= -1 ? t("Failure", "Failure") : t("Marginal Failure", "Marginal Failure");
    };

    const DIFFICULTY_5E = [
        ["Challenging (+0 SL)", 0], ["Very Easy (+6 SL)", 6], ["Easy (+4 SL)", 4], ["Average (+2 SL)", 2],
        ["Difficult (-1 SL)", -1], ["Hard (-2 SL)", -2], ["Very Hard (-3 SL)", -3]
    ];
    const difficultyQuery5e = `?{${t("Difficulty", "Difficulty")}|${DIFFICULTY_5E.map(([label, sl]) => `${label},${sl}`).join("|")}}`;
    const difficultyName5e = (sl) => (DIFFICULTY_5E.find(([, n]) => n === sl) || [`${sl >= 0 ? "+" : ""}${sl} SL`])[0];

    // Text typed into a spell row goes into a roll template: keep it from
    // closing a template field or starting a query or attribute call.
    const templateSafe = (text) => (text || "").toString().replace(/\}\}/g, "} }").replace(/\{\{/g, "{ {").replace(/[?@%&]\{/g, m => `${m[0]} {`);

    // Casting (p235-236): a Challenging Language (Magick) Test. The spell is cast
    // if the test succeeds and its SL is at least the CN. Channelled SL of the
    // spell's lore adds to the SL, but cannot prevent a fumble. Doubles on a
    // success are a Critical Casting (not for Petty spells), doubles on a failure
    // a Fumble; both mean a roll on the Minor Miscast Table (p238). SL beyond the
    // CN can be spent on Overcasting, up to IntB + WPB (none for Petty spells).
    // Prayers use the same 5e test with Pray, without CN.
    const castSpell = (eventInfo) => {
        const row = helperFunctions.extractRepeatingId(eventInfo.sourceAttribute, "spells");
        const fields = ["name", "type", "lore", "deity", "cn", "range", "target", "duration", "description", "source", "witch"];
        const attrs = ["magick", "pray", "sin", "intelligence_bonus", "willpower_bonus", "roll_whisper", "magick_advances", "pray_advances", ...fields.map(f => `${row}_spell_${f}`)];

        getAttrs(attrs, values => {
            const v = (f) => values[`${row}_spell_${f}`] || "";
            const type = v("type");
            const isPrayer = isPrayerType(type);
            const target = parseInt(values[isPrayer ? "pray" : "magick"]) || 0;
            const sin = Math.max(0, parseInt(values.sin) || 0);
            const cn = parseInt(v("cn")) || 0;
            // Petty by lore only: Hedgecraft spells are CN 0 too but are not Petty.
            const petty = /petty/i.test(v("lore"));
            const witch = !isPrayer && v("witch") === "1";
            const parts = [
                values.roll_whisper || "",
                "&{template:sl}",
                "{{name=@{character_name}}}",
                `{{roll_name=${templateSafe(v("name"))}}}`,
                `{{roll_type=${isPrayer ? t(type, type) : t("Spell", "Spell")}${isPrayer ? (v("deity") ? ` (${templateSafe(v("deity"))})` : "") : (v("lore") ? ` (${templateSafe(v("lore"))})` : "")}${witch ? ` · ${t("Witch!", "Witch!")}` : ""}}}`,
                "{{crp=1}}",
                "{{roll=[[1d100]]}}",
                `{{difficulty_sl=[[${difficultyQuery5e}]]}}`,
                `{{adv=[[?{${t("Advantage (+number) or Disadvantage (-number)", "Advantage (+number) or Disadvantage (-number)")}|0}]]}}`,
                `{{sl_mod=[[?{${t("Other SL modifier", "Other SL modifier")}|0}]]}}`,
                isPrayer ? "" : `{{channel_sl=[[?{${t("Channelled SL", "Channelled SL")}|0}]]}}`,
                isPrayer ? "{{wrath=[[1d100]]}}" : "",
                "{{casting_line=1}}",
                `{{target=${target}}}`,
                "{{diff5e=[[0]]}} {{outcome=[[0]]}} {{ok=[[0]]}} {{sl=[[0]]}} {{casting=[[0]]}} {{notes5e=[[0]]}}",
                isPrayer ? "" : `{{roll_cn=${cn}}}`,
                v("range") ? `{{roll_range=${templateSafe(v("range"))}}}` : "",
                v("target") ? `{{roll_target=${templateSafe(v("target"))}}}` : "",
                v("duration") ? `{{roll_duration=${templateSafe(v("duration"))}}}` : "",
                v("description") ? `{{roll_text=${templateSafe(v("description"))}}}` : ""
            ];

            startRoll(parts.filter(Boolean).join(" "), results => {
                const r = (key) => parseInt((results.results[key] || {}).result) || 0;
                const difficulty = r("difficulty_sl");
                const channel = isPrayer ? 0 : r("channel_sl");
                const base = {target, roll: r("roll"), mods: difficulty + r("sl_mod"), advantage: r("adv")};
                const computed = {diff5e: difficultyName5e(difficulty)};
                const notes = [];
                let test;
                // Where it came from, and Advanced Skills without Advances (p109). These
                // are notes, never a block: gifts and odd cases are the GM's call.
                if (v("source")) notes.push(`${t("Source", "Source")}: ${templateSafe(v("source"))}.`);
                const advances = parseInt(values[isPrayer ? "pray_advances" : "magick_advances"]) || 0;
                if (witch && advances < 1) notes.push(t("Witch!: Language (Magick) counts as a Basic Skill for this spell.", "Witch!: Language (Magick) counts as a Basic Skill for this spell."));
                else if (!isPrayer && advances < 1) notes.push(t("No Language (Magick) Advances: an Advanced Skill needs one to be used (p109), unless the spell came from Witch! or the GM allows it.", "No Language (Magick) Advances: an Advanced Skill needs one to be used (p109), unless the spell came from Witch! or the GM allows it."));
                else if (isPrayer && advances < 1) notes.push(t("No Pray Advances: an Advanced Skill needs one to be used (p109), unless the GM allows it (a gift of the gods, say).", "No Pray Advances: an Advanced Skill needs one to be used (p109), unless the GM allows it (a gift of the gods, say)."));

                if (isPrayer) {
                    // Pray Test (p217-222): Challenging by default. A success manifests the
                    // prayer; a failure is unanswered; a Fumble, or a units die at or under
                    // the Sin Points (even on a success, p218), means Wrath of the Gods:
                    // d100 + 10 per Sin Point, then Sin -1. A units die of 0 counts as 10,
                    // so a character without Sin never triggers Wrath that way.
                    test = test5e(base);
                    const units = test.roll % 10 || 10;
                    const sinWrath = sin > 0 && units <= sin;
                    computed.casting = test.success ? t("Manifests", "Manifests") : t("Not answered", "Not answered");
                    const steps = test.success ? Math.floor(test.sl / 2) : 0;
                    if (steps > 0) {
                        const noRange = /^you$/i.test(v("range").trim());
                        const noTargets = /^you$/i.test(v("target").trim());
                        const noDuration = /instant/i.test(v("duration"));
                        const limits = [noRange ? t("not Range (You)", "not Range (You)") : "", noTargets ? t("not Targets (You)", "not Targets (You)") : "", noDuration ? t("not Duration (Instant)", "not Duration (Instant)") : ""].filter(Boolean).join(", ");
                        const each = type === "Blessing"
                            ? t("each +6 yards, +1 Target or +6 Rounds", "each +6 yards, +1 Target or +6 Rounds")
                            : type === "Miracle" ? t("each adds the listed Range, Targets or Duration again", "each adds the listed Range, Targets or Duration again")
                            : t("extra Range, Targets or Duration", "extra Range, Targets or Duration");
                        computed.casting += `; ${steps} ${t("extra", "extra")} (${each}${limits ? `; ${limits}` : ""})`;
                    }
                    if (test.critical) notes.push(t("Critical Success (double).", "Critical Success (double)."));
                    if (test.fumble || sinWrath) {
                        const wrath = r("wrath") + 10 * sin;
                        notes.push(`${t("Wrath of the Gods", "Wrath of the Gods")} (${test.fumble ? t("Fumble", "Fumble") : `${t("units die", "units die")} ${units} <= ${t("Sin", "Sin")} ${sin}`}): ${r("wrath")} + ${10 * sin} = ${wrath}, ${t("see pp218-219.", "see pp218-219.")} ${t("Sin is now", "Sin is now")} ${Math.max(0, sin - 1)}.`);
                        setAttrs({sin: Math.max(0, sin - 1)});
                    }
                    // Advantage or Disadvantage: the other reading of the dice (swapped or as
                    // rolled) may change whether Wrath strikes. The sheet picks by SL; when the
                    // two disagree on Wrath, the card says so and the table decides (p130, p218).
                    if (base.advantage !== 0) {
                        const extraSources = base.advantage > 0 ? base.advantage - 1 : base.advantage + 1;
                        const otherRoll = test.reversed ? base.roll : reverseRoll(base.roll);
                        const other = test5e({target, roll: otherRoll, mods: base.mods + extraSources, advantage: 0});
                        const otherWrath = other.fumble || (sin > 0 && (other.roll % 10 || 10) <= sin);
                        const usedWrath = test.fumble || sinWrath;
                        if (otherRoll !== test.roll && otherWrath !== usedWrath) {
                            const label = test.reversed ? t("As rolled", "As rolled") : t("Swapped", "Swapped");
                            const shown = otherRoll < 10 ? `0${otherRoll}` : String(otherRoll);
                            const outcome = `${shown} (${other.success ? t("success", "success") : t("failure", "failure")}, SL ${formatSL(other.sl, other.success)})`;
                            const effect = otherWrath ? t("would bring Wrath of the Gods", "would bring Wrath of the Gods") : t("would not bring Wrath of the Gods", "would not bring Wrath of the Gods");
                            const rule = base.advantage > 0
                                ? t("With Advantage the swap is your choice (p130).", "With Advantage the swap is your choice (p130).")
                                : t("With Disadvantage the swap is forced when worse (p130); whether Wrath counts as worse is the GM's call.", "With Disadvantage the swap is forced when worse (p130); whether Wrath counts as worse is the GM's call.");
                            const sinNote = usedWrath ? ` ${t("Sin was lowered for this card's reading: put it back by hand if you choose the other.", "Sin was lowered for this card's reading: put it back by hand if you choose the other.")}` : "";
                            notes.push(`${label}, ${outcome} ${effect}. ${rule}${sinNote}`);
                        }
                    }
                } else {
                    test = test5e(Object.assign({}, base, {mods: base.mods + channel, criticals: false}));
                    const without = channel ? test5e(Object.assign({}, base, {criticals: false})) : test;
                    const fumble = test.double && !without.success;
                    const critical = test.double && test.success && !fumble && !petty;
                    const cast = test.success && test.sl >= cn && !fumble;
                    const cap = (parseInt(values.intelligence_bonus) || 0) + (parseInt(values.willpower_bonus) || 0);
                    computed.casting = cast ? t("Cast", "Cast") : t("Not cast", "Not cast");
                    if (cast && !petty) computed.casting += `; ${t("Overcast SL", "Overcast SL")} ${Math.min(test.sl - cn, cap)} (${t("max", "max")} ${cap})`;
                    if (cast && petty) computed.casting += `; ${t("Petty: no Overcasting", "Petty: no Overcasting")}`;
                    if (!cast && test.success && !fumble) computed.casting += ` (SL ${formatSL(test.sl, true)} < CN ${cn})`;
                    // Total Power casts the spell anyway (p235).
                    if (!cast && critical) computed.casting += `; ${t("cast if you choose Total Power", "cast if you choose Total Power")}`;
                    if (channel) notes.push(`${t("Includes", "Includes")} ${channel} ${t("channelled SL.", "channelled SL.")}`);
                    if (critical) notes.push(t("Critical Casting: roll on the Minor Miscast Table (p238), then choose Critical Damage, Total Power (add the roll's tens digit to the SL for Overcasting) or Unstoppable Force.", "Critical Casting: roll on the Minor Miscast Table (p238), then choose Critical Damage, Total Power (add the roll's tens digit to the SL for Overcasting) or Unstoppable Force."));
                    if (fumble) notes.push(t("Fumbled Casting: roll on the Minor Miscast Table (p238).", "Fumbled Casting: roll on the Minor Miscast Table (p238)."));
                    // A fumble shows the test without channelled SL, which cannot save it.
                    if (fumble) test = Object.assign({}, without, {fumble: true});
                    if (critical) test = Object.assign({}, test, {critical: true});
                }

                if (test.reversed) notes.push(`${t("Digits swapped", "Digits swapped")} (${base.advantage > 0 ? t("Advantage", "Advantage") : t("Disadvantage", "Disadvantage")}): ${base.roll} to ${test.roll}.`);
                computed.roll = test.roll < 10 ? `0${test.roll}` : String(test.roll);
                computed.sl = formatSL(test.sl, test.success);
                computed.outcome = test.fumble ? `${t("Fumble", "Fumble")} (${computed.sl})` :
                    `${test.critical ? t("Critical", "Critical") + " " : ""}${outcomeName(test.sl, test.success)} (${computed.sl})`;
                // The green / red box shows the test's success, not whether the spell was
                // cast (retest 6): the Casting line says Cast / Not cast.
                computed.ok = test.success && !test.fumble ? 1 : 0;
                computed.notes5e = notes.join(" ") || " ";
                finishRoll(results.rollId, computed);
            });
        });
    };

    // 5e skill and characteristic tests (pp130-131), from the action buttons
    // act_t5_<key> (TESTS_5E, built in rolls.pug) and act_t5spec on repeating
    // skill rows. Same prompts and card as casting: Difficulty in SL, Advantage
    // (digit swap, then +/-1 SL per extra source), other SL modifier.
    const rollTest5e = (spec, row) => {
        const prefix = row ? `${row}_` : "";
        const attr = `${prefix}${spec.attr}`;
        const attrs = ["roll_whisper", attr, `${attr}_notes`];
        if (spec.nameAttr) attrs.push(`${prefix}${spec.nameAttr}`);
        getAttrs(attrs, values => {
            const target = parseInt(values[attr]) || 0;
            const own = spec.nameAttr ? values[`${prefix}${spec.nameAttr}`] : "";
            const name = spec.nameFormat === "group" ? (own ? `${spec.name} (${own})` : spec.name)
                : spec.nameFormat === "own" ? (own || spec.name)
                : spec.nameAttr ? (own ? spec.name.replace(/\(Custom\)$/, `(${own})`) : spec.name) : spec.name;
            const notes = values[`${attr}_notes`] || "";
            const parts = [
                values.roll_whisper || "",
                "&{template:sl}",
                "{{name=@{character_name}}}",
                `{{roll_name=${templateSafe(name)}}}`,
                `{{roll_type=${t(spec.type, spec.type)}}}`,
                "{{crp=1}}",
                "{{roll=[[1d100]]}}",
                `{{difficulty_sl=[[${difficultyQuery5e}]]}}`,
                `{{adv=[[?{${t("Advantage (+number) or Disadvantage (-number)", "Advantage (+number) or Disadvantage (-number)")}|0}]]}}`,
                `{{sl_mod=[[?{${t("Other SL modifier", "Other SL modifier")}|0}]]}}`,
                `{{target=${target}}}`,
                "{{diff5e=[[0]]}} {{outcome=[[0]]}} {{ok=[[0]]}} {{sl=[[0]]}} {{notes5e=[[0]]}}",
                notes ? `{{roll_notes=${templateSafe(notes)}}}` : ""
            ];
            startRoll(parts.filter(Boolean).join(" "), results => {
                const r = (key) => parseInt((results.results[key] || {}).result) || 0;
                const difficulty = r("difficulty_sl");
                const base = {target, roll: r("roll"), mods: difficulty + r("sl_mod"), advantage: r("adv")};
                const test = test5e(base);
                const notes5e = [];
                if (test.reversed) notes5e.push(`${t("Digits swapped", "Digits swapped")} (${base.advantage > 0 ? t("Advantage", "Advantage") : t("Disadvantage", "Disadvantage")}): ${base.roll} to ${test.roll}.`);
                if (Math.abs(base.advantage) > 1) notes5e.push(`${t("Includes", "Includes")} ${base.advantage > 0 ? "+" : "-"}${Math.abs(base.advantage) - 1} ${t("SL for extra sources.", "SL for extra sources.")}`);
                const sl = formatSL(test.sl, test.success);
                finishRoll(results.rollId, {
                    diff5e: difficultyName5e(difficulty),
                    roll: test.roll < 10 ? `0${test.roll}` : String(test.roll),
                    sl,
                    outcome: test.fumble ? `${t("Fumble", "Fumble")} (${sl})` : `${test.critical ? t("Critical", "Critical") + " " : ""}${outcomeName(test.sl, test.success)} (${sl})`,
                    ok: test.success && !test.fumble ? 1 : 0,
                    notes5e: notes5e.join(" ") || " "
                });
            });
        });
    };

    // 5e weapon attacks (pp163-165). Melee is an Opposed Melee Test, ranged a
    // Ranged Test. Hit Location: reverse the digits of the final roll (after any
    // Advantage swap). Damage = Weapon Damage + SL (melee: the final SL of the
    // Opposed Test, so the card shows the formula). Successful double = Critical
    // Hit, failed double = Fumble (p165).
    const HIT_LOCATIONS_5E = [[9, "Head"], [24, "Left Arm"], [44, "Right Arm"], [79, "Body"], [89, "Left Leg"], [100, "Right Leg"]];
    const hitLocation5e = (roll) => {
        const padded = (roll % 100).toString().padStart(2, "0");
        const reversed = parseInt(padded.split("").reverse().join("")) || 100;
        return {reversed, name: HIT_LOCATIONS_5E.find(([max]) => reversed <= max)[1]};
    };

    // PC weapon rows (repeating_weapons) and NPC attack rows (repeating_attacks,
    // whose Target is Weapon Skill, Ballistic Skill, a Melee / Ranged
    // specialisation or a Custom number held in attack_target).
    const attack5e = (eventInfo, npc) => {
        const section = npc ? "attacks" : "weapons";
        const pre = npc ? "attack" : "weapon";
        const row = helperFunctions.extractRepeatingId(eventInfo.sourceAttribute, section);
        const fields = npc ? ["name", "type", "range", "description"] : ["name", "group", "range", "qualities", "notes", "description"];
        getAttrs(["roll_whisper", ...fields.map(f => `${row}_${pre}_${f}`)], values => {
            const v = (f) => values[`${row}_${pre}_${f}`] || "";
            let group, ranged;
            if (npc) {
                const type = v("type") || "Weapon Skill";
                ranged = type === "Ballistic Skill" || /^Ranged/.test(type);
                group = type;
            } else {
                group = v("group") || "Basic";
                ranged = RANGED_GROUPS_5E.includes(group);
            }
            const typeLabel = npc ? `${ranged ? t("Ranged", "Ranged") : t("Melee", "Melee")}${/\(/.test(group) ? ` ${group.replace(/^[^(]*/, "")}` : ` (${t(group, group)})`}` : `${ranged ? t("Ranged", "Ranged") : t("Melee", "Melee")} (${t(group, group)})`;
            const range = v("range") && v("range") !== "0" ? v("range") : "";
            const parts = [
                values.roll_whisper || "",
                "&{template:sl}",
                "{{name=@{character_name}}}",
                `{{roll_name=${templateSafe(v("name"))}}}`,
                `{{roll_type=${typeLabel}}}`,
                "{{crp=1}}",
                "{{roll=[[1d100]]}}",
                `{{difficulty_sl=[[${difficultyQuery5e}]]}}`,
                `{{adv=[[?{${t("Advantage (+number) or Disadvantage (-number)", "Advantage (+number) or Disadvantage (-number)")}|0}]]}}`,
                `{{sl_mod=[[?{${t("Other SL modifier", "Other SL modifier")}|0}]]}}`,
                `{{target=[[@{${row}_${pre}_target}]]}}`,
                `{{dmg=[[@{${row}_${pre}_damage}]]}}`,
                "{{diff5e=[[0]]}} {{outcome=[[0]]}} {{ok=[[0]]}} {{sl=[[0]]}} {{casting=[[0]]}} {{notes5e=[[0]]}}",
                "{{casting_line=1}}",
                range ? `{{roll_range=${templateSafe(range)}}}` : "",
                v("qualities") ? `{{roll_qualities=${templateSafe(v("qualities"))}}}` : "",
                v("notes") ? `{{roll_notes=${templateSafe(v("notes"))}}}` : "",
                v("description") ? `{{roll_text=${templateSafe(v("description"))}}}` : ""
            ];
            startRoll(parts.filter(Boolean).join(" "), results => {
                const r = (key) => parseInt((results.results[key] || {}).result) || 0;
                const difficulty = r("difficulty_sl");
                const base = {target: r("target"), roll: r("roll"), mods: difficulty + r("sl_mod"), advantage: r("adv")};
                const test = test5e(base);
                const damage = r("dmg");
                const sl = formatSL(test.sl, test.success);
                const notes = [];
                if (test.reversed) notes.push(`${t("Digits swapped", "Digits swapped")} (${base.advantage > 0 ? t("Advantage", "Advantage") : t("Disadvantage", "Disadvantage")}): ${base.roll} to ${test.roll}.`);
                if (Math.abs(base.advantage) > 1) notes.push(`${t("Includes", "Includes")} ${base.advantage > 0 ? "+" : "-"}${Math.abs(base.advantage) - 1} ${t("SL for extra sources.", "SL for extra sources.")}`);
                if (test.critical) notes.push(t("Critical Hit (double): see p165.", "Critical Hit (double): see p165."));
                if (test.fumble) notes.push(t("Fumble (double): see p165.", "Fumble (double): see p165."));
                const location = hitLocation5e(test.roll);
                const where = `${t("Hit Location", "Hit Location")}: ${t(location.name, location.name)} (${location.reversed === 100 ? "00" : location.reversed.toString().padStart(2, "0")})`;
                let line;
                if (ranged) {
                    line = test.success && !test.fumble
                        ? `${t("Hit", "Hit")}. ${where}. ${t("Damage", "Damage")} ${damage} + SL ${test.sl} = ${damage + test.sl}`
                        : t("Miss", "Miss");
                } else {
                    // Opposed: the higher SL wins; damage uses the final Opposed SL.
                    line = `${t("Opposed: the higher SL wins.", "Opposed: the higher SL wins.")} ${t("If you win", "If you win")}: ${where}; ${t("Damage", "Damage")} ${damage} + (${t("your SL", "your SL")} ${sl} - ${t("their SL", "their SL")})`;
                }
                finishRoll(results.rollId, {
                    diff5e: difficultyName5e(difficulty),
                    roll: test.roll < 10 ? `0${test.roll}` : String(test.roll),
                    sl,
                    outcome: test.fumble ? `${t("Fumble", "Fumble")} (${sl})` : `${test.critical ? t("Critical", "Critical") + " " : ""}${outcomeName(test.sl, test.success)} (${sl})`,
                    ok: test.success && !test.fumble ? 1 : 0,
                    casting: line,
                    notes5e: notes.join(" ") || " "
                });
            });
        });
    };

    // Corrupting (p188): more Corruption Points than WPB + TB means a Challenging
    // Endurance Test each time you gain more. Shows the threshold and a warning.
    const updateCorruptionThreshold = () => {
        getAttrs(["willpower_bonus", "toughness_bonus", "corruption_points", "corruption_threshold", "corruption_over"], values => {
            const threshold = (parseInt(values.willpower_bonus) || 0) + (parseInt(values.toughness_bonus) || 0);
            const points = parseInt(values.corruption_points) || 0;
            const over = points > threshold ? 1 : 0;
            // Write only a change: a write to a sheet whose data has not loaded yet
            // makes a duplicate attribute (retest 14).
            if (String(values.corruption_threshold) === String(threshold) && String(values.corruption_over) === String(over)) return;
            setAttrs({corruption_threshold: threshold, corruption_over: over}, {silent: true});
        });
    };

    // NPC Functions

    const getAttackValue = (attribute) => {
        const section = "attacks";
        const repeating_id = helperFunctions.extractRepeatingId(attribute, section);

        const request = [
            `${repeating_id}_attack_type`,
            "weapon_skill",
            "ballistic_skill",
            ...sl.weapon_specialisations
        ];

        getAttrs(request, values => {
            const type = values[`${repeating_id}_attack_type`];
            
            if (type.toLowerCase() === "custom") {
                setAttrs({[`${repeating_id}_attack_target`]:0});
            } else {  
                const type_parsed = (!type.match(/\(/)) ? type.replace(/[ \/]/g, "_")
                                                              .toLowerCase() :
                                                         type.split("(")[1]
                                                             .replace(/\)/g, "")
                                                             .replace(/[ \/]/g, "_")
                                                             .toLowerCase();

                const value = values[type_parsed];

                const update = {};

                update[`${repeating_id}_attack_target`] = value;

                setAttrs(update);
            }
        });
    }

    const cascadeNPCAttacks = () => {

        getSectionIDs("attacks", ids => {
            const attrs = [
                "weapon_skill",
                "ballistic_skill",
                ...sl.weapon_specialisations
            ];
            
            for (const id of ids) {
                attrs.push(`repeating_attacks_${id}_attack_type`);
            }

            getAttrs(attrs, values => {
                const update = [];

                for (const id of ids) {
                    const type = values[`repeating_attacks_${id}_attack_type`].toLowerCase();  
                    const type_parsed = (!type.match(/\(/)) ? type.replace(/[ \/]/g, "_")
                                                                  .toLowerCase() :
                                                             type.split("(")[1]
                                                                 .replace(/\)/g, "")
                                                                 .replace(/[ \/]/g, "_")
                                                                 .toLowerCase();
                    const target = `repeating_attacks_${id}_attack_target`; 
                    
                    if (type_parsed === "custom") return;
                    else update[target] = values[type_parsed];
                }

                setAttrs(update);

            });
        })
    }

    const updateNPCButtons = () => {

        const attrs = [
            "npc",
            "dodge",
            "endurance",
            "intuition",
            "perception",
            "cool",
            "npc_dodge",
            "npc_endurance",
            "npc_intuition",
            "npc_perception",
            "npc_cool",
            ...sl.characteristics
        ];

        getAttrs(attrs, values => {
            if (values[`npc`] !== "on") return;
            const update = {};

            const dodge = (values["dodge"]) ? values["dodge"] :
                            (values["npc_dodge"]) ? values["npc_dodge"] : 
                            values["agility"];

            const endurance = (values["endurance"]) ? values["endurance"] :
                            (values["npc_endurance"]) ? values["npc_endurance"] : 
                            values["toughness"];

            const intuition = (values["intuition"]) ? values["intuition"] :
                            (values["npc_intuition"]) ? values["npc_intuition"] : 
                            values["initiative"];

            const perception = (values["perception"]) ? values["perception"] :
                            (values["npc_perception"]) ? values["npc_perception"] : 
                            values["initiative"];

            const cool = (values["cool"]) ? values["cool"] :
                            (values["npc_cool"]) ? values["npc_cool"] : 
                            values["willpower"];

            update[`npc_dodge`] = dodge;
            update[`npc_endurance`] = endurance;
            update[`npc_intuition`] = intuition;
            update[`npc_perception`] = perception;
            update[`npc_cool`] = cool;

            setAttrs(update);

        });

    }

    // MODULE INTERFACE 

    return {
        castSpell: castSpell,
        rollTest5e: rollTest5e,
        updateCorruptionThreshold: updateCorruptionThreshold,
        attack5e: attack5e,
        hitLocation5e: hitLocation5e,
        fillPrayer: fillPrayer,
        addCultBlessings: addCultBlessings,
        checkMagicRules: checkMagicRules,
        approveMagicNotice: approveMagicNotice,
        logCareerStep: logCareerStep,
        isPrayerType: isPrayerType,
        fillSpell: fillSpell,
        applySpellFilter: applySpellFilter,
        sortSpells: sortSpells,
        test5e: test5e,
        // Globals
        sl: sl,

        // Sheet Functions
        initSheet: initSheet,
        toggleRollDifficulty:toggleRollDifficulty,
        toggleRollBonus:toggleRollBonus,
        toggleRollCrits:toggleRollCrits,
        toggleInitOption:toggleInitOption,
        toggleWhisper:toggleWhisper,
        recalculateAttribute:recalculateAttribute,
        parseModField:parseModField,

        // Class and Species Controls
        changeSpecies:changeSpecies,
        speciesChanged:speciesChanged,
        stampVersion:stampVersion,
        checkSpeciesAdvances:checkSpeciesAdvances,
        updateSpeciesSkillsUsed:updateSpeciesSkillsUsed,
        careerSkillSlots:careerSkillSlots,
        syncTalentGrants:syncTalentGrants,
        updateGrantDiscount:updateGrantDiscount,
        applySpeciesFate:applySpeciesFate,
        checkCreation:checkCreation,
        currencyConversion:currencyConversion,
        fillTalent:fillTalent,
        updateTalentMaxima:updateTalentMaxima,
        fillCareer:fillCareer,
        updateCareerCharacteristics:updateCareerCharacteristics,
        applySizeFromTalents:applySizeFromTalents,
        checkCareerLevels:checkCareerLevels,
        updateSheet:updateSheet,
        refreshFortune:refreshFortune,

        // Characteristic Functions
        calculateCharacteristic: calculateCharacteristic,
        cascadeAttributeChange: cascadeAttributeChange,
        updateMovementRates: updateMovementRates,

        // Skill Functions
        calculateSkill: calculateSkill,
        calculateSpecialisation: calculateSpecialisation,
        recalculateRepeatingSkill: recalculateRepeatingSkill,
        cascadeSkillChanges:cascadeSkillChanges,

        // Career Functions
        updateCareerPath: updateCareerPath,
        updateCurrentCareer: updateCurrentCareer,
        updateCurrentCareerLevel: updateCurrentCareerLevel,
        updateCareerNames: updateCareerNames,
        updateFirstCareer: updateFirstCareer,

        // Experience Functions
        calculateCharacteristicAdvances:calculateCharacteristicAdvances,
        calculateSkillAdvances:calculateSkillAdvances,
        calculateTalentAdvances:calculateTalentAdvances,
        calculateTotalAdvances:calculateTotalAdvances,
        calculateInitColumns:calculateInitColumns,
        consolidateXP:consolidateXP,
        recalculateEarnedXP:recalculateEarnedXP,
        recalculateCurrentXP:recalculateCurrentXP,
        recalculateSpentXP:recalculateSpentXP,
        updateAdvances: updateAdvances,

        // Trappings, Weapons & Armor Functions
        calculateArmour:calculateArmour,
        calculateCurrentEncumbrance:calculateCurrentEncumbrance,
        calculateMaxEncumbrance:calculateMaxEncumbrance,
        updateWeaponDamage:updateWeaponDamage,
        updateWeaponTarget:updateWeaponTarget,

        // Combat Functions
        incrementAdvantage:incrementAdvantage,
        decrementAdvantage:decrementAdvantage,
        calculateMaxWounds:calculateMaxWounds,

        // Force Power Functions
        calculateSpellValue:calculateSpellValue,

        // NPC Functions
        getAttackValue:getAttackValue,
        cascadeNPCAttacks:cascadeNPCAttacks,
        updateNPCButtons:updateNPCButtons,
    };

})();

// ===================== EVENT HANDLERS ====================== //

// SHEET OPENED

on(`clicked:logcareerstep`, () => slModule.logCareerStep());
// On the current Roll20 tabletop a character's attributes load lazily: a sheet
// can open before its data is there, and a write then makes duplicates (retest
// 14). So the derived values are refreshed on open only once the data is loaded,
// which shows as a readable sheet_version; change events keep them current anyway.
on(`sheet:opened`, eventInfo => {
    slModule.initSheet();
    getAttrs(["sheet_version"], values => {
        if (!values.sheet_version) return;
        slModule.updateCorruptionThreshold();
        slModule.checkMagicRules();
    });
});
on(`change:magic_notice_hide`, eventInfo => { if (eventInfo.sourceType === "player") slModule.approveMagicNotice(eventInfo.newValue); });
on(`change:repeating_talent:talent_name change:repeating_talent:talent_ranks remove:repeating_talent ${["azyr", "aqshy", "chamon", "dhar", "ghur", "ghyran", "hysh", "shyish", "ulgu"].map(w => `change:${w}_advances`).join(" ")} change:repeating_channelling:specialisation_advances remove:repeating_channelling change:repeating_grants:grant_name change:repeating_grants:grant_type remove:repeating_grants ${[...Array(10).keys()].map(i => `change:species_talent_${i + 1}_name`).join(" ")}`, () => slModule.checkMagicRules());
on(`change:willpower_bonus change:toughness_bonus change:corruption_points`, () => slModule.updateCorruptionThreshold());
// A character with no sheet_version (new, or one whose version never got saved)
// is brought up to date on its first player change, when its data has loaded.
on(`change:character_name change:species change:npc ${slModule.sl.characteristics.map(c => `change:${c}_initial`).join(" ")}`, eventInfo => {
    if (eventInfo.sourceType === "player") slModule.stampVersion();
});
// Level completion indicators on each career level. Each trigger is registered on its
// own, in the simple forms the rest of the sheet uses, so one event name Roll20 does
// not accept cannot stop the others.
{
    const levelCheck = () => slModule.checkCareerLevels();
    on("change:repeating_careers remove:repeating_careers", levelCheck);
    on("change:repeating_talent remove:repeating_talent", levelCheck);
    on("change:repeating_grants remove:repeating_grants", levelCheck);
    slModule.sl.repeating_skills.forEach(g => on(`change:repeating_${g} remove:repeating_${g}`, levelCheck));
    slModule.sl.characteristics.forEach(c => on(`change:${c}_advances`, levelCheck));
    slModule.sl.skills.forEach(s => on(`change:${s}_advances`, levelCheck));
    slModule.sl.specialisations.forEach(s => on(`change:${s}_advances`, levelCheck));
    for (let i = 1; i <= 10; i++) on(`change:species_talent_${i}_name change:species_talent_${i}_advances`, levelCheck);
}
on(`change:repeating_talent:talent_name change:repeating_talent:talent_ranks remove:repeating_talent ${[...Array(10).keys()].map(i => `change:species_talent_${i + 1}_name change:species_talent_${i + 1}_advances`).join(" ")}`, eventInfo => slModule.applySizeFromTalents());

// SHEET FUNCTIONS

on(`change:setting_diff_option`, eventInfo => slModule.toggleRollDifficulty(eventInfo.newValue));
on(`change:setting_bonus_option`, eventInfo => slModule.toggleRollBonus(eventInfo.newValue));
on(`change:setting_crit_option`, eventInfo => slModule.toggleRollCrits(eventInfo.newValue));
on(`change:setting_init_option`, eventInfo => slModule.toggleInitOption(eventInfo.newValue));
on(`change:setting_whisper`, eventInfo => slModule.toggleWhisper(eventInfo.newValue));

[
    "repeating_talent:talent_mods", 
    "repeating_condition:condition_mods", 
    "repeating_psychology:psychology_mods", 
    "repeating_corruption:corruption_mods",
    "repeating_trappings:trappings_mods",
    "repeating_weapon:weapon_mods",
    "repeating_armour:armour_mods",
].forEach(modifier => {
    on(`change:${modifier}`, eventInfo => slModule.parseModField(eventInfo.newValue, eventInfo.previousValue));
    // A deleted row's modifiers must stop applying.
    const section = modifier.split(":")[0];
    on(`remove:${section}`, eventInfo => {
        const removed = eventInfo.removedInfo || {};
        Object.entries(removed).filter(([key]) => key.endsWith("_mods")).forEach(([key, value]) => slModule.parseModField("", value));
    });
});

// Ranks feed [rank] and [rank:1|3] in Modifiers, so a rank change re-applies them.
on(`change:repeating_talent:talent_ranks`, eventInfo => {
    const row = eventInfo.sourceAttribute.replace(/_talent_ranks$/, "");
    getAttrs([`${row}_talent_mods`], values => slModule.parseModField(values[`${row}_talent_mods`] || ""));
});

slModule.sl.characteristics.forEach(characteristic => {
    on(`change:${characteristic}_custom_mod`, eventInfo => slModule.recalculateAttribute(`${characteristic}_modifier`, characteristic));
});

// CLASS AND SPECIES CONTROLS

on(`clicked:remove_custom_class`, eventInfo => setAttrs({"class":""}));

on(`clicked:remove_custom_species`, eventInfo => setAttrs({"species":""}));

// Fill species data only when the species really changes. Roll20 can fire
// change:species while a character loads (the sheet has two Species selects),
// which re-ran the fill and wiped the player's species picks (Roll20 retest 2,
// 21 Dec). species_applied records the species last filled in.
on(`change:species`, eventInfo => slModule.speciesChanged(eventInfo));

on(`change:species_fate change:species_fortune change:creation_accept_species change:creation_accept_all`, eventInfo => slModule.applySpeciesFate());

["gold_to_silver", "silver_to_gold", "silver_to_brass", "brass_to_silver"].forEach(conversion => on(`clicked:${conversion}`, eventInfo => slModule.currencyConversion(conversion)));

on(`clicked:refresh_fortune`, eventInfo => slModule.refreshFortune());

for (let index = 1; index <= 15; index++) {
    on(`clicked:remove_skill_${index}`, eventInfo => setAttrs({[`species_skill_${index}_advances`]: "0"}));
}

on(`change:species ${slModule.sl.characteristics.map(c => `change:${c}_initial`).join(" ")}`, eventInfo => slModule.checkCreation());

slModule.sl.characteristics.forEach(c => on(`change:${c}_species`, eventInfo => slModule.calculateCharacteristic(c)));

for (let index = 1; index <= 15; index++) {
    on(`change:species_skill_${index}_name change:species_skill_${index}_advances`, eventInfo => slModule.checkSpeciesAdvances());
    // Species picks are free Advances, so they change the price of bought ones (retest 3).
    on(`change:species_skill_${index}_name change:species_skill_${index}_advances`, eventInfo => slModule.recalculateSpentXP());
    on(`change:species_skill_${index}_name change:species_skill_${index}_advances`, eventInfo => slModule.updateSpeciesSkillsUsed());
} 

// CHARACTERISTIC CALCULATIONS

slModule.sl.characteristics.forEach(characteristic => {
    on(`change:${characteristic} change:${characteristic}_initial change:${characteristic}_advances change:${characteristic}_modifier change:${characteristic}_custom_mod change:${characteristic}_bonusmod change:${characteristic}_bonus`, eventInfo => slModule.calculateCharacteristic(characteristic));

    on(`change:${characteristic}`, eventInfo => slModule.cascadeAttributeChange(characteristic));

    on(`change:${characteristic}_noncareer_cost`, eventInfo => slModule.recalculateSpentXP());
    on(`change:${characteristic}_noncareer`, eventInfo => {
        slModule.calculateCharacteristicAdvances(characteristic);
        slModule.recalculateSpentXP();
    });

    on(`change:repeating_careers:career_${characteristic}_advances`, eventInfo => slModule.calculateCharacteristicAdvances(characteristic))
});

on(`change:movement`, eventInfo => slModule.updateMovementRates(eventInfo.newValue));

// SKILL CALCULATIONS

slModule.sl.skills.forEach(skill => {
    on(`change:${skill} change:${skill}_advances change:${skill}_modifier change:${skill}_bonus change:${skill}_characteristic`, eventInfo => {slModule.calculateSkill(skill)});
});

slModule.sl.specialisations.forEach(specialisation => {
    on(`change:${specialisation} change:${specialisation}_advances change:${specialisation}_bonus change:${specialisation}_characteristic`, eventInfo => {
        slModule.calculateSpecialisation(specialisation);
        slModule.cascadeNPCAttacks();
    });
});

slModule.sl.repeating_skills.forEach(section => {
    //on(`change:repeating_${section}`, eventInfo => slModule.updateRepeatingSkillBase(eventInfo.sourceAttribute, section, eventInfo.newValue));

    on(`change:repeating_${section}`, eventInfo => slModule.recalculateRepeatingSkill(eventInfo.sourceAttribute, section));
});

slModule.sl.specialisations.forEach(skill => on(`change:${skill}`, eventInfo => slModule.cascadeSkillChanges(skill)));

// CAREERS CHANGES

on(`clicked:update_advances`, eventInfo => slModule.updateAdvances());

on(`change:repeating_careers change:_reporder:careers`, eventInfo => {
    if (eventInfo.sourceType === "player" && !eventInfo.sourceAttribute.match(/reporder/g)) slModule.calculateTotalAdvances(eventInfo.sourceAttribute);
    slModule.updateCareerPath();
    slModule.updateFirstCareer();
    slModule.updateCurrentCareer();
});

on(`remove:repeating_careers`, eventInfo => {
    // A deleted career's Advances and XP must go too (Roll20 retest 2, 21 Dec).
    slModule.recalculateSpentXP();
    slModule.calculateSkillAdvances();
    slModule.sl.characteristics.forEach(c => slModule.calculateCharacteristicAdvances(c));
    slModule.updateCareerPath();
    slModule.updateFirstCareer();
    slModule.updateCurrentCareer();
});

on(`change:repeating_careers:career_current`, eventInfo => (eventInfo.sourceType === "player") ? slModule.updateCurrentCareer(eventInfo.sourceAttribute) : false);

on(`change:repeating_careers:career_name change:repeating_careers:career_level_current`, eventInfo => slModule.updateCareerNames(eventInfo.sourceAttribute));

[1,2,3,4].forEach(level => {
    on(`change:repeating_careers:career_level${level}_name change:repeating_careers:career_level${level}_status`, eventInfo => slModule.updateCareerNames(eventInfo.sourceAttribute));
    on(`clicked:repeating_careers:newcareerlevel-${level}`, eventInfo => slModule.updateCurrentCareerLevel(eventInfo.sourceAttribute, level));
});

on(`change:repeating_careers:career_level_current`, eventInfo => {
    slModule.updateCurrentCareerLevel(eventInfo.sourceAttribute, eventInfo.newValue);
    slModule.updateCareerCharacteristics(eventInfo.sourceAttribute);
});

on(`change:repeating_careers:career_preset`, eventInfo => slModule.fillCareer(eventInfo.sourceAttribute, eventInfo.newValue));

on(`change:repeating_talent:talent_library`, eventInfo => slModule.fillTalent(eventInfo.sourceAttribute, eventInfo.newValue, true));

// Typed names, and rows the sheet adds from species and career talents, are
// filled only where the rules text is still empty.
on(`change:repeating_talent:talent_name`, eventInfo => slModule.fillTalent(eventInfo.sourceAttribute, eventInfo.newValue, false));

on(`change:repeating_talent:talent_name remove:repeating_talent`, eventInfo => slModule.syncTalentGrants());

on(`change:repeating_grants:grant_source change:repeating_grants:grant_type`, eventInfo => {
    if (eventInfo.sourceType === "player") slModule.updateGrantDiscount(eventInfo.sourceAttribute);
});

on(`change:repeating_grants remove:repeating_grants`, eventInfo => slModule.recalculateSpentXP());

on(slModule.sl.characteristics.map(c => `change:${c}_bonus`).join(" "), eventInfo => slModule.updateTalentMaxima());

// EXPERIENCE CHANGES

on(`change:repeating_experience change:repeating_experiencespent change:experience_mod remove:repeating_experiencespent remove:repeating_experience`, eventInfo => slModule.recalculateEarnedXP());

on(`change:current_xp change:spent_xp change:total_xp remove:repeating_experience`, eventInfo => slModule.recalculateCurrentXP());

on(`change:repeating_experience change:repeating_experiencespent change:experience_mod remove:repeating_experiencespent remove:repeating_experience`, eventInfo => slModule.recalculateSpentXP());

const advance_triggers = []

slModule.sl.characteristics.forEach(characteristic => {
    advance_triggers.push(`change:repeating_careers:career_${characteristic}_advances change:repeating_careers:career_${characteristic}_init`)
});

[1,2,3,4].forEach(level => {
    [1,2,3,4,5].forEach(talent => {
        advance_triggers.push(`change:repeating_careers:career_talent_${level}_${talent}_name change:repeating_careers:career_talent_${level}_${talent}_init change:repeating_careers:career_talent_${level}_${talent}_advances`)
    });

    [1,2,3,4,5,6,7,8,9,10,11,12].slice(0, slModule.careerSkillSlots(level)).forEach(skill => {
        advance_triggers.push(`change:repeating_careers:career_skill_${level}_${skill}_name change:repeating_careers:career_skill_${level}_${skill}_init change:repeating_careers:career_skill_${level}_${skill}_advances`);
    });
});

for (let index = 1; index <= 15; index++) {
    advance_triggers.push(`clicked:remove_skill_${index}`);

    advance_triggers.push(`change:species_skill_${index}_advances`);
} 

for (let index = 1; index <= 10; index++) {
    advance_triggers.push(`change:species_talent_${index}_advances`);
};

advance_triggers.push(`change:repeating_grants:grant_name change:repeating_grants:grant_type change:repeating_grants:grant_advances remove:repeating_grants`);

on(advance_triggers.join(" "), eventInfo => setAttrs({advances_changed:"1"}));

// Granted Skills & Talents apply at once (2.10.8), as non-career skills do, so a grant is recorded when it's
// added and taken back when it's deleted, whether or not Update was pressed in between (retest 17).
on(`change:repeating_grants:grant_name change:repeating_grants:grant_type change:repeating_grants:grant_advances remove:repeating_grants`, eventInfo => {
    slModule.calculateSkillAdvances();
    slModule.calculateTalentAdvances();
});

on(`clicked:combinexp`, eventInfo => slModule.consolidateXP());

on(`clicked:advance`, eventInfo => slModule.advanceXP());

on(`clicked:career_incomplete`, eventInfo => slModule.incompleteCareerXP());

on(`clicked:career_complete`, eventInfo => slModule.completeCareerXP());

on(`change:repeating_noncareer-skills remove:repeating_noncareer-skills`, eventInfo => {
    slModule.calculateSkillAdvances();
    slModule.recalculateSpentXP();
});

on(`change:repeating_careers`, eventInfo => slModule.calculateInitColumns(eventInfo.sourceAttribute, eventInfo.newValue));

// TRAPPINGS, WEAPONS & ARMOR FUNCTIONS

on(`change:repeating_armour remove:repeating_armour`, eventInfo => slModule.calculateArmour());

on(`change:repeating_trappings change:repeating_armour:armour_enc change:repeating_armour:armour_worn change:repeating_weapons:weapon_enc`, eventInfo => slModule.calculateCurrentEncumbrance());

on(`change:repeating_weapons:weapon_damage_flat change:repeating_weapons:weapon_damage_bonus`, eventInfo => slModule.updateWeaponDamage(eventInfo.sourceAttribute));

on(`change:repeating_weapons:weapon_group`, eventInfo => slModule.updateWeaponTarget(eventInfo.sourceAttribute, eventInfo.newValue));
// New rows: Roll20 does not save a select's shown default, so the first roll
// had an empty target or damage (Roll20 test, 21 Dec). Fill both as soon as
// the row gets a name.
on(`change:repeating_weapons:weapon_name`, eventInfo => {
    slModule.updateWeaponTarget(eventInfo.sourceAttribute);
    slModule.updateWeaponDamage(eventInfo.sourceAttribute);
});

on(`change:strength_bonus change:toughness_bonus change:encumbrance_bonus change:encumbrance_mod`, eventInfo => slModule.calculateMaxEncumbrance());


// COMBAT FUNCTIONS 

on(`change:strength_bonus change:toughness_bonus change:willpower_bonus change:wound_mod change:size`, eventInfo => slModule.calculateMaxWounds());
// Modifiers that use a Characteristic Bonus (Hardy "Wounds +[TB]", Sturdy
// "Encumbrance +[SB]") must follow that bonus when it changes.
on(`change:strength_bonus change:toughness_bonus change:willpower_bonus`, eventInfo => {
    slModule.recalculateAttribute("wound_mod", "wounds");
    slModule.recalculateAttribute("encumbrance_bonus", "encumbrance");
});

on(`change:strength_bonus change:toughness_bonus change:encumbrance_mod`, eventInfo => slModule.calculateMaxEncumbrance());

on(`clicked:increment_advantage`, eventInfo => slModule.incrementAdvantage());

on(`clicked:decrement_advantage`, eventInfo => slModule.decrementAdvantage());

on(`clicked:reset_advantage`, eventInfo => setAttrs({advantage:0}));

// SPELL FUNCTIONS

on(`clicked:repeating_spells:cast`, eventInfo => slModule.castSpell(eventInfo));
on(`change:repeating_spells:spell_library`, eventInfo => { if (eventInfo.newValue) slModule.fillSpell(eventInfo.sourceAttribute, eventInfo.newValue, true); });
on(`change:repeating_spells:spell_name`, eventInfo => {
    if (eventInfo.sourceType !== "player") return;
    slModule.fillSpell(eventInfo.sourceAttribute, eventInfo.newValue, false);
    slModule.fillPrayer(eventInfo.sourceAttribute, eventInfo.newValue, false);
});
on(`change:repeating_spells:spell_prayer_library`, eventInfo => { if (eventInfo.newValue) slModule.fillPrayer(eventInfo.sourceAttribute, eventInfo.newValue, true); });
on(`clicked:addblessings`, () => slModule.addCultBlessings());

on(`clicked:repeating_weapons:attack5e`, eventInfo => slModule.attack5e(eventInfo, false));
on(`clicked:repeating_attacks:attack5e`, eventInfo => slModule.attack5e(eventInfo, true));

// 5e tests for characteristics, skills and specialisations (see rollTest5e).
Object.entries(TESTS_5E).forEach(([key, spec]) => on(`clicked:t5_${key}`, () => slModule.rollTest5e(spec)));
// NPC extra skills (repeating_npc-skills): name and value typed on the row.
on(`clicked:repeating_npc-skills:t5npcskill`, eventInfo => {
    const row = helperFunctions.extractRepeatingId(eventInfo.sourceAttribute, "npc-skills");
    slModule.rollTest5e({attr: "npc_skill", name: "Skill", type: "Skill", nameAttr: "npc_skillname", nameFormat: "own"}, row);
});

// Repeating specialisation rows: the card reads "Skill (Specialisation)".
Object.entries(SKILL_FIELDSETS_5E).forEach(([fieldset, skill]) => on(`clicked:repeating_${fieldset}:t5spec`, eventInfo => {
    const row = helperFunctions.extractRepeatingId(eventInfo.sourceAttribute, fieldset);
    slModule.rollTest5e({attr: "specialisation", name: skill, type: "Skill", nameAttr: "specialisation_name", nameFormat: "group"}, row);
}));
on(`change:spell_filter change:repeating_spells:spell_lore change:repeating_spells:spell_type`, () => slModule.applySpellFilter());
on(`clicked:sortspells`, () => slModule.sortSpells());
on(`change:repeating_spells:spell_type change:repeating_spells:spell_skill change:repeating_spells:spell_name`, eventInfo => slModule.calculateSpellValue(eventInfo.sourceAttribute));

// NPC FUNCTIONS

on(`change:repeating_attacks:attack_name change:repeating_attacks:attack_type`, eventInfo => slModule.getAttackValue(eventInfo.sourceAttribute));

on(`change:weapon_skill change:ballistic_skill`, eventInfo => slModule.cascadeNPCAttacks());

[...slModule.sl.characteristics, "initiative", "dodge", "endurance", "intuition", "perception", "cool"].forEach(characteristic => {
    on(`change:${characteristic} change:${characteristic}_bonus`, eventInfo => slModule.updateNPCButtons())
});

on(`change:npc`, eventInfo => slModule.updateNPCButtons());

