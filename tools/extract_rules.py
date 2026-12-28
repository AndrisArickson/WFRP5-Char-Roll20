#!/usr/bin/env python3
"""Extract rules data from YOUR OWN copy of the WFRP 5e core rulebook PDF.

    python3 tools/extract_rules.py /path/to/wfrp5_core_rulebook.pdf

Writes (all gitignored, never commit or share):
    build/private/rules-text.json   skills, talents and careers with the book's full text
    build/private/report.txt        what was found, and anything that looked wrong

Needs: pip install pdfplumber
Layout facts used (checked against the 01_09_26 PDF):
  * two columns per page, gutter near x=297
  * talent and skill headings: ACaslonPro-Bold 12 pt
  * career names: CaslonAntique-Bold 19 pt; level names ACaslonPro-Bold 10 pt
  * level 1 characteristic marks are the glyph 'h' (font crossbatstfb);
    levels 2-4 are drawn shapes, matched to the icon beside each level name
"""
import sys, re, json, os
import pdfplumber

PDF = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
OUT = os.path.join(os.path.dirname(__file__), '..', 'build', 'private')
pdf = pdfplumber.open(PDF)
report = []
CHARS = ['WS', 'BS', 'S', 'T', 'I', 'Ag', 'Dex', 'Int', 'WP', 'Fel']
FOOTER = re.compile(r'^(\d{1,3}|IV|II|III|V|VI|VII|VIII|IX|X|XI|XII|S k i l l s a n d ta l e n t s|Cl ass and Careers|C h a r act e r b u i l d i n g|WA R H A M M E R FA N TA S Y R O L E P L AY)$')


_wcache = {}


def words(pn):
    # drop the running header (top of page) and the chapter tab (DwarvenAxe font)
    if pn not in _wcache:
        ws = pdf.pages[pn - 1].extract_words(extra_attrs=['fontname', 'size'], keep_blank_chars=False, use_text_flow=False)
        _wcache[pn] = [w for w in ws if w['top'] > 40 and 'DwarvenAxe' not in w['fontname']]
    return _wcache[pn]


def gutter(ws, lo=270, hi=330):
    best, gx = None, 297
    for x in range(lo, hi):
        n = sum(1 for w in ws if w['x0'] < x < w['x1'])
        if best is None or n < best:
            best, gx = n, x
    return gx


def lines(ws):
    """Group words into lines (by top), each line a dict with text, bold flag, size, top."""
    ws = sorted(ws, key=lambda w: (round(w['top']), w['x0']))
    out = []
    for w in ws:
        if out and abs(out[-1]['top'] - w['top']) < 2.5:
            out[-1]['w'].append(w)
        else:
            out.append({'top': w['top'], 'w': [w]})
    res = []
    for l in out:
        l['w'].sort(key=lambda w: w['x0'])
        text = ' '.join(w['text'] for w in l['w'])
        fonts = {w['fontname'].split('+')[-1] for w in l['w']}
        size = max(w['size'] for w in l['w'])
        res.append({'top': l['top'], 'text': text, 'fonts': fonts, 'size': size, 'x0': l['w'][0]['x0'], 'w': l['w']})
    return res


def column_lines(pn):
    ws = [w for w in words(pn) if w['top'] < 740]
    g = gutter(ws)
    left = [w for w in ws if (w['x0'] + w['x1']) / 2 < g]
    right = [w for w in ws if (w['x0'] + w['x1']) / 2 >= g]
    res = []
    for col in (left, right):
        ls = [l for l in lines(col) if not FOOTER.match(l['text'].strip())]
        res.append(ls)
    return res


def is_bold12(l):
    return any('Bold' in f for f in l['fonts']) and abs(l['size'] - 12) < 0.6 and all('Bold' in w['fontname'] or 'Italic' in w['fontname'] for w in l['w'])


def entries(page_from, page_to, start_pred, stop_pred=None):
    """Walk columns in reading order; a heading starts an entry; body lines join into paragraphs."""
    out, cur, started, prev_top, prev_size = [], None, False, None, None
    for pn in range(page_from, page_to + 1):
        for col in column_lines(pn):
            prev_top = None
            for l in col:
                t = l['text'].strip()
                if stop_pred and started and stop_pred(l):
                    return out
                if is_bold12(l) and (started or start_pred(l)):
                    # a heading can wrap onto two lines (same font, close together)
                    if cur and not cur['body'] and prev_top is not None and l['top'] - prev_top < 16:
                        cur['name'] += ' ' + t
                    else:
                        cur = {'name': t, 'page': pn, 'body': []}
                        out.append(cur)
                    started = True
                    prev_top = l['top']
                    continue
                if cur is not None:
                    gap = (l['top'] - prev_top) if prev_top is not None else 0
                    if gap > 16 and cur['body']:
                        cur['body'].append('')  # paragraph break
                    cur['body'].append(t)
                prev_top = l['top']
    return out


def join(body):
    paras, p = [], []
    for t in body + ['']:
        if t == '':
            if p:
                s = ' '.join(p)
                s = re.sub(r'(\w)-\s(\w)', lambda m: m.group(1) + '-' + m.group(2) if m.group(2).isupper() else m.group(1) + m.group(2), s)
                paras.append(re.sub(r'\s+', ' ', s).strip())
            p = []
        else:
            p.append(t)
    return paras


SPEC_SMALL_WORDS = {'of', 'the', 'and', 'or', 'a', 'an', 'in', 'on', 'one'}


def split_spec_tail(item):
    """Split 'Pigeon Your understanding of beasts' into ('Pigeon', 'Your understanding of beasts')."""
    if item.lower() == 'and many more':
        return item, ''
    ws = item.split()
    for i, w in enumerate(ws):
        if i > 1 and w[:1].islower() and w.lower() not in SPEC_SMALL_WORDS:
            return ' '.join(ws[:i - 1]), ' '.join(ws[i - 1:])
    return item, ''


# ---------- skills (pages 110-114) ----------
SK = re.compile(r'^(.+?) \((WS|BS|S|T|I|Ag|Dex|Int|WP|Fel)\) (basic|advanced)(, grouped)?$')
skills = []
for e in entries(110, 114, lambda l: bool(SK.match(l['text'])), stop_pred=lambda l: l['text'].strip() == 'TALENTS'):
    m = SK.match(e['name'])
    if not m:
        report.append(f"skill heading not parsed: {e['name']} p{e['page']}")
        continue
    paras = join(e['body'])
    spec = ''
    if paras and re.match(r'Specialisations( Include)?:', paras[0]):
        mm = re.match(r'Specialisations( Include)?:\s*(.*?)\.\s*(.*)', paras[0])
        spec = mm.group(2) if mm else paras[0]
        rest = mm.group(3) if mm else ''
        items = [s.strip() for s in re.split(r',\s*', spec) if s.strip()]
        # A list printed without a closing full stop runs into the next
        # sentence ("Pigeon Your understanding of ..., and ..."): stop at the
        # first item that turns into a sentence and hand the prose back.
        specs, tail_items = [], []
        for n, item in enumerate(items):
            if item[:1].islower() and item.lower() not in ('and many more',):
                tail_items = items[n:]
                break
            head, tail = split_spec_tail(item)
            specs.append(head)
            if tail:
                tail_items = [tail] + items[n + 1:]
                break
        if tail_items:
            prose = ', '.join(tail_items)
            rest = prose + ('. ' + rest if rest else '')
        paras = ([rest] if rest else []) + paras[1:]
    else:
        specs = []
    skills.append({'name': m.group(1), 'characteristic': m.group(2), 'type': m.group(3), 'grouped': bool(m.group(4)),
                   'specialisations': specs, 'page': e['page'], 'text': paras})

# ---------- talents (pages 114-128) ----------
raw = entries(114, 128, lambda l: l['text'].strip() == 'Accurate Shot')
talents = []
for e in raw:
    if e['name'] in ('Dooming', 'DOOMINGS') or e['name'].isupper():
        if talents:
            talents[-1]['body_extra'] = True
        continue
    talents.append({'name': e['name'], 'page': e['page'], 'text': join(e['body'])})

# ---------- careers ----------
def career_pages():
    found = []
    for pn in range(44, 112):
        for w in words(pn):
            if 'CaslonAntique-Bold' in w['fontname'] and w['size'] > 17 and w['text'].isupper():
                found.append(pn)
                break
    return sorted(set(found))


def icon_sig(curves, x0, x1, y0, y1):
    """Signature of the drawn icon inside a box: point count of its largest curve."""
    best = None
    for c in curves:
        cx, cy = (c['x0'] + c['x1']) / 2, (c['top'] + c['bottom']) / 2
        if x0 <= cx <= x1 and y0 <= cy <= y1:
            n = len(c.get('pts', []))
            if best is None or n > best:
                best = n
    return best


careers = []
LEVEL = re.compile(r'^(?:h\s+)?(.+?)\s+[—–-]\s+(Brass|Silver|Gold)\s+(\d)$')
for pn in career_pages():
    page = pdf.pages[pn - 1]
    ws = words(pn)
    curves = page.curves
    # career names on this page (big caps)
    big = [w for w in ws if 'CaslonAntique-Bold' in w['fontname'] and w['size'] > 17 and w['text'].isupper()]
    names = []
    for w in sorted(big, key=lambda w: (round(w['top']), w['x0'])):
        if names and abs(names[-1]['top'] - w['top']) < 3 and w['x0'] - names[-1]['x1'] < 20:
            names[-1] = dict(names[-1], text=names[-1]['text'] + ' ' + w['text'], x1=w['x1'])
        else:
            names.append(dict(w))
    # advance-scheme headers: a 'WS' label in CaslonAntique-Bold 10
    heads = [w for w in ws if w['text'] == 'WS' and 'CaslonAntique' in w['fontname']]
    for hi, hw in enumerate(heads):
        # characteristic column centres from the header row
        row = [w for w in ws if abs(w['top'] - hw['top']) < 2 and w['text'] in CHARS and w['x0'] >= hw['x0'] - 2 and w['x0'] < hw['x0'] + 240]
        cols = {w['text']: ((w['x0'] + w['x1']) / 2) for w in row}
        if len(cols) != 10:
            report.append(f'p{pn}: header row has {len(cols)} characteristics')
            continue
        xs = sorted(cols.values())
        half = (xs[1] - xs[0]) / 2
        mark_y0, mark_y1 = hw['top'] + 8, hw['top'] + 30
        # region of this scheme: from header down to next header or page bottom, same column
        xL, xR = min(xs) - 15, max(xs) + 20
        nexttop = min([h['top'] for h in heads if h['top'] > hw['top'] + 5 and abs(h['x0'] - hw['x0']) < 30] + [760])
        g = gutter(ws)
        xmax = g if xL < g else 600
        reg = [w for w in ws if xL <= w['x0'] < xmax and hw['top'] + 30 < w['top'] < nexttop]
        ls = lines(reg)
        levels, cur, field = [], None, None
        for l in ls:
            t = re.sub(r'^h\s+', '', l['text'].strip())
            m = LEVEL.match(t)
            if m and any('Bold' in f for f in l['fonts']):
                cur = {'name': m.group(1).strip(), 'status': f'{m.group(2)} {m.group(3)}', 'skills': '', 'talents': '', 'trappings': '', 'top': l['top']}
                levels.append(cur)
                field = None
                continue
            if cur is None:
                continue
            mm = re.match(r'^(Skills|Talents|Trappings):\s*(.*)$', t)
            if mm:
                field = mm.group(1).lower()
                cur[field] = mm.group(2)
            elif field:
                cur[field] += ' ' + t
        if len(levels) != 4:
            report.append(f'p{pn}: found {len(levels)} career levels near y={round(hw["top"])}')
        # level icon signatures, from the icon just left of each level name
        sigs = []
        for i, lv in enumerate(levels):
            if i == 0:
                sigs.append('h')
            else:
                sigs.append(icon_sig(curves, xL - 5, xL + 30, lv['top'] - 4, lv['top'] + 14))
        adv = {c: None for c in CHARS}
        for c, cx in cols.items():
            glyph = [w for w in ws if w['text'] in ('h', 'H') and 'crossbat' in w['fontname'] and abs((w['x0'] + w['x1']) / 2 - cx) < half and mark_y0 <= w['top'] <= mark_y1]
            if glyph:
                adv[c] = 1
                continue
            s = icon_sig(curves, cx - half, cx + half, mark_y0, mark_y1)
            if s is not None:
                for i, sg in enumerate(sigs):
                    if sg == s:
                        adv[c] = i + 1
                if adv[c] is None:
                    report.append(f'p{pn}: unmatched icon under {c} (sig {s}, level sigs {sigs})')
        # which career name does this scheme belong to: nearest name above in page order, else same index
        name = names[min(hi, len(names) - 1)]['text'] if names else '?'
        # class line: "<Class> Class: species..."
        cls = ''
        for l in lines(ws):
            m = re.match(r'^(\w+) Class: (.*)$', l['text'])
            if m and abs(l['top'] - names[min(hi, len(names) - 1)]['top']) < 40:
                cls = m.group(1)
                species = m.group(2)
                break
        else:
            species = ''
        for lv in levels:
            lv.pop('top', None)
            for k in ('skills', 'talents', 'trappings'):
                lv[k] = re.sub(r'\s+,', ',', re.sub(r'\s+', ' ', lv[k])).strip()
        careers.append({'name': name.title(), 'class': cls, 'species': species, 'page': pn,
                        'advances': {c: v for c, v in adv.items() if v},
                        'levels': levels})

os.makedirs(OUT, exist_ok=True)
json.dump({'source': os.path.basename(PDF), 'skills': skills, 'talents': talents, 'careers': careers},
          open(os.path.join(OUT, 'rules-text.json'), 'w'), indent=1, ensure_ascii=False)
summary = f'{len(skills)} skills, {len(talents)} talents, {len(careers)} careers'
open(os.path.join(OUT, 'report.txt'), 'w').write(summary + '\n' + '\n'.join(report) + '\n')
print(summary)
print('\n'.join(report[:40]))
