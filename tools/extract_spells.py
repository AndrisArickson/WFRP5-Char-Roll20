#!/usr/bin/env python3
"""Extract the spell and prayer lists from YOUR OWN copy of the WFRP 5e core rulebook PDF.

    python3 tools/extract_spells.py /path/to/wfrp5_core_rulebook.pdf

Writes:
    data/spells-5e.json             public: name, lore, CN, Range, Target, Duration, page
                                    (the spell's statistics only, no rules text)
    build/private/spells-text.json  private, gitignored, never commit or share: the
                                    same plus each spell's description from the book
    data/prayers-5e.json            public: Blessings (with the cults that have each, p220)
                                    and Miracles by deity: name, Range, Target, Duration, page
    build/private/prayers-text.json private: the same plus descriptions
    build/private/spells-report.txt what was found, and anything that looked wrong

Needs: pip install pdfplumber
Layout facts used (checked against the 261027 PDF, Chapter 8, pp239-262):
  * lore and "Miracles of <god>" headings: CaslonAntique-Bold-SC700 (small caps, split)
  * spell names: ACaslonPro-Bold 12 pt
  * statistic labels "CN:", "Range:", "Target:", "Duration:": ACaslonPro-Bold 9 pt
  * two columns; the gutter is found per page as the widest empty band
"""
import sys, re, json, os
import pdfplumber

PDF = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
ROOT = os.path.join(os.path.dirname(__file__), '..')
PRIVATE = os.path.join(ROOT, 'build', 'private')
FIRST, LAST = 238, 262
COLUMN_EDGES = {221: [215, 378]}
LABELS = {'CN:': 'cn', 'Range:': 'range', 'Target:': 'target', 'Duration:': 'duration'}

pdf = pdfplumber.open(PDF)
report = []


def page_words(pn):
    page = pdf.pages[pn - 1]
    ws = page.extract_words(extra_attrs=['fontname', 'size'], keep_blank_chars=False, use_text_flow=False)
    return page, [w for w in ws if w['top'] > 40 and w['bottom'] < page.height - 40
                  and 'DwarvenAxe' not in w['fontname'] and w['size'] < 30]


def gutter(page, ws, mid=None, span=60):
    # The x between the columns that no word crosses, nearest the given middle.
    mid = page.width / 2 if mid is None else mid
    best = None
    for x in range(int(mid - span), int(mid + span)):
        if not any(w['x0'] < x < w['x1'] for w in ws):
            if best is None or abs(x - mid) < abs(best - mid):
                best = x
    return best or mid


def lines_of(ws):
    ws = sorted(ws, key=lambda w: (round(w['top']), w['x0']))
    lines = []
    for w in ws:
        # Small-caps headings set their first letter larger and a few points higher.
        heading = 'SC700' in w['fontname'] and 'SC700' in lines[-1][0]['fontname'] if lines else False
        if lines and abs(lines[-1][0]['top'] - w['top']) < (7 if heading else 3):
            lines[-1].append(w)
        else:
            lines.append([w])
    return [sorted(l, key=lambda w: w['x0']) for l in lines]


def small_caps(line):
    # "p" "eTTY" "s" "pells" -> "Petty Spells": pieces closer than 2pt are one word.
    words, current, last_x1 = [], '', None
    for w in line:
        if last_x1 is not None and w['x0'] - last_x1 > 2:
            words.append(current)
            current = ''
        current += w['text']
        last_x1 = w['x1']
    words.append(current)
    return ' '.join(x.lower().capitalize() if x.lower() not in ('of', 'the') else x.lower() for x in words if x)


def parse(first, last):
    """Entries (12pt bold name + Range/Target/Duration[/CN] labels) under small-caps headings."""
    out, state = [], {'section': None, 'entry': None, 'field': None, 'desc': []}

    def close():
        e = state['entry']
        if e:
            e['description'] = re.sub(r'\s+', ' ', ' '.join(state['desc'])).replace('- ', '-').strip()
            out.append(e)
        state['entry'], state['desc'] = None, []

    for pn in range(first, last + 1):
        page, ws = page_words(pn)
        if pn in COLUMN_EDGES:
            # The Blessings page (p221) is set in three columns: fixed edges.
            edges = [0, *COLUMN_EDGES[pn], page.width]
            cols = [[w for w in ws if a <= w['x0'] < b] for a, b in zip(edges, edges[1:])]
        else:
            g = gutter(page, ws)
            cols = [[w for w in ws if w['x1'] <= g], [w for w in ws if w['x0'] >= g]]
        for col in cols:
            for line in lines_of(col):
                first_word = line[0]
                if any('SC700' in w['fontname'] for w in line) and first_word['size'] >= 12:
                    close()
                    state['section'] = small_caps([w for w in line if 'SC700' in w['fontname']])
                    state['field'] = None
                    continue
                if 'Bold' in first_word['fontname'] and round(first_word['size']) == 12:
                    close()
                    state['entry'] = {'name': ' '.join(w['text'] for w in line).replace('\u2019', "'"), 'lore': state['section'],
                                      'cn': None, 'range': '', 'target': '', 'duration': '', 'page': pn}
                    state['field'] = None
                    continue
                e = state['entry']
                if e is None:
                    continue
                for w in line:
                    if w['text'] in LABELS and 'Bold' in w['fontname']:
                        state['field'] = LABELS[w['text']]
                    elif state['field']:
                        f = state['field']
                        e[f] = (e[f] + ' ' + w['text']).strip() if f != 'cn' else (e[f] or '') + w['text']
                    else:
                        state['desc'].append(w['text'])
                if state['field'] == 'duration':
                    state['field'] = None
    close()
    return out


def tidy(text):
    return text.replace('\u2019', "'").replace('\u2013', '-').replace('\u2014', '-').strip()


spells = parse(FIRST, LAST)

public = []
for s in spells:
    try:
        s['cn'] = int(re.sub(r'\D', '', s['cn'] or ''))
    except ValueError:
        report.append(f"no CN, dropped: {s['name']} (p{s['page']}, lore {s['lore']})")
        continue
    for f in ('range', 'target', 'duration'):
        s[f] = tidy(s[f])
        if not s[f]:
            report.append(f"empty {f}: {s['name']} (p{s['page']})")
    public.append({k: s[k] for k in ('name', 'lore', 'cn', 'range', 'target', 'duration', 'page')})

by_lore = {}
for s in public:
    by_lore[s['lore']] = by_lore.get(s['lore'], 0) + 1
report.insert(0, f"{len(public)} spells: " + ', '.join(f"{k} {v}" for k, v in by_lore.items()))

os.makedirs(PRIVATE, exist_ok=True)
# ---- prayers (Chapter 7, pp220-229)
# Blessings by cult (table p220): deity, then six Blessing names.
BLESSING_NAMES = ['Battle', 'Breath', 'Charisma', 'Conscience', 'Courage', 'Finesse', 'Fortune', 'Grace', 'Hardiness',
                  'Healing', 'The Hunt', 'Might', 'Protection', 'Recuperation', 'Righteousness', 'Savagery', 'Tenacity',
                  'Wisdom', 'Wit']
DEITIES = ['Manann', 'Morr', 'Myrmidia', 'Ranald', 'Rhya', 'Shallya', 'Sigmar', 'Taal', 'Ulric', 'Verena']
cults = {}
page, ws = page_words(220)
rows = {}
for w in ws:
    rows.setdefault(round(w['top']), []).append(w)
for top in sorted(rows):
    text = ' '.join(w['text'] for w in sorted(rows[top], key=lambda w: w['x0']))
    deity = text.split(' ')[0]
    if deity in DEITIES and deity not in cults:
        rest = text[len(deity):]
        found = [b for b in BLESSING_NAMES if re.search(r'(^|\s)' + re.escape(b) + r'(\s|$)', rest)]
        cults[deity] = found
for d in DEITIES:
    if len(cults.get(d, [])) != 6:
        report.append(f"cult table: {d} has {len(cults.get(d, []))} Blessings: {cults.get(d)}")

prayer_entries = parse(220, 229)
blessings, miracles = [], []
for e in prayer_entries:
    for f in ('range', 'target', 'duration'):
        e[f] = tidy(e[f])
    if not (e['range'] or e['target'] or e['duration']):
        continue
    section = e['lore'] or ''
    if e['name'].startswith('Blessing of'):
        short = e['name'][len('Blessing of '):]
        e['deities'] = [d for d in DEITIES if short in cults.get(d, [])]
        blessings.append(e)
    elif section.lower().startswith('miracles of'):
        e['deity'] = section[len('Miracles of '):].strip().capitalize()
        miracles.append(e)
    else:
        report.append(f"prayer outside a Miracles section: {e['name']} (p{e['page']}, {section})")
by_god = {}
for m in miracles:
    by_god[m['deity']] = by_god.get(m['deity'], 0) + 1
report.append(f"{len(blessings)} Blessings; {len(miracles)} Miracles: " + ', '.join(f"{k} {v}" for k, v in by_god.items()))
keep = lambda e, extra: {k: e[k] for k in ('name', *extra, 'range', 'target', 'duration', 'page')}
with open(os.path.join(ROOT, 'data', 'prayers-5e.json'), 'w') as f:
    json.dump({'source': os.path.basename(PDF), 'cults': cults,
               'blessings': [keep(e, ('deities',)) for e in blessings],
               'miracles': [keep(e, ('deity',)) for e in miracles]}, f, indent=1, ensure_ascii=False)
with open(os.path.join(PRIVATE, 'prayers-text.json'), 'w') as f:
    json.dump({'blessings': blessings, 'miracles': miracles}, f, indent=1, ensure_ascii=False)

os.makedirs(PRIVATE, exist_ok=True)  # (also needed above for prayers-text.json)
with open(os.path.join(ROOT, 'data', 'spells-5e.json'), 'w') as f:
    json.dump({'source': os.path.basename(PDF), 'spells': public}, f, indent=1, ensure_ascii=False)
with open(os.path.join(PRIVATE, 'spells-text.json'), 'w') as f:
    json.dump([s for s in spells if isinstance(s['cn'], int)], f, indent=1, ensure_ascii=False)
with open(os.path.join(PRIVATE, 'spells-report.txt'), 'w') as f:
    f.write('\n'.join(report) + '\n')
print('\n'.join(report))
