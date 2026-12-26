"""One-off converter: the user's public-figures list (.docx, 22.12.2026) -> config/public_figures_149.json (text extraction only)."""
import sys, re, json, docx
from docx.oxml.ns import qn
src, out = sys.argv[1], sys.argv[2]
d = docx.Document(src); body = d.element.body
CAT = {1: 'union_civic', 2: 'academia', 3: 'security', 4: 'business', 5: 'former_mk', 6: 'influencer', 7: 'union_civic'}
cat = None; sub = ''; ti = 0; rows = []; last = ''
for el in body.iterchildren():
    if el.tag == qn('w:p'):
        t = ''.join(x.text or '' for x in el.iter(qn('w:t'))).strip()
        if not t: continue
        m = re.match(r'^(\d)\. ', t)
        if m and int(m.group(1)) in CAT and '(' in t: cat = CAT[int(m.group(1))]; sub = ''; sec = int(m.group(1)); continue
        if t.startswith('סיכום ונקודות'): cat = None
        last = t
        if cat: sub = '' if (t.startswith('כאן ') or len(t) > 45) else t
    elif el.tag == qn('w:tbl'):
        tb = d.tables[ti]; ti += 1
        if not cat: continue
        for r in tb.rows[1:]:
            c = [x.text.strip() for x in r.cells]
            if len(c) < 5: continue
            rows.append({'name': re.sub(r'\s+', ' ', c[0]), 'age': c[1], 'ideology': c[2], 'activity': c[3], 'verified': c[4] == '✓', 'cat': cat, 'section': sec, 'subGroup': sub})
for i, r in enumerate(rows): r['id'] = f"pf-{i+1:03d}"
json.dump({'_doc': 'Generated from the user-supplied public figures list (22.12.2026) by scripts/docx_to_figures.py. verified=true means the document marks the status checked against Nov-Dec 2026 sources.', 'asOf': '2026-12-22', 'figures': rows}, open(out, 'w'), ensure_ascii=False, indent=1)
import collections; print(len(rows), collections.Counter(r['cat'] for r in rows), collections.Counter(r['section'] for r in rows))
