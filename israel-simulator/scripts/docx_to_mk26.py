"""One-off converter: the user's MK database (.docx, version 3, 25.12.2026) -> config/mk26_profiles_120.json.
Pure text extraction, nothing is added or inferred. Usage: python3 scripts/docx_to_mk26.py in.docx out.json"""
import sys, re, json, docx
src, out = sys.argv[1], sys.argv[2]
d = docx.Document(src); ps = [p.text.strip() for p in d.paragraphs]
AX = {'ביטחון': 'security', 'דת ומדינה': 'religion', 'כלכלה': 'economy', 'מערכת המשפט': 'judiciary'}
head = re.compile(r'^(.+?)\s{2,}(MK26-[A-Z]+-\d+)$')
fac = re.compile(r'^(.+?) \((\d+)\)$')
SECT = {'עובדות מאומתות': 'facts', 'הערכה ציבורית': 'assessment', 'איך תופסים אותו': 'perception', 'פרשנות משחק': 'game'}
mks = []; faction = None; cur = None; sect = None; factions = {}
for i, t in enumerate(ps):
    if not t: continue
    f = fac.match(t)
    if f and i + 1 < len(ps) and ps[i + 1].startswith('מעמד:'):
        faction = f.group(1); factions[faction] = {'seats': int(f.group(2)), 'status': ps[i + 1].split(':', 1)[1].strip()}; cur = None; continue
    h = head.match(t)
    if h and faction:
        cur = {'id': h.group(2), 'name': re.sub(r'\s+', ' ', h.group(1)).strip(), 'faction': faction, 'facts': {}, 'assessment': {}, 'perception': {}, 'game': {}}; mks.append(cur); sect = None; continue
    if cur is None: continue
    if t in SECT: sect = SECT[t]; continue
    if sect and ':' in t:
        k, v = t.split(':', 1); k = k.strip(); v = v.strip()
        if sect == 'game' and k == 'מדדים':
            ax = {}
            for part in v.split('·'):
                m = re.match(r'\s*(.+?)\s+(\d+)\s*$', part)
                if m and m.group(1) in AX: ax[AX[m.group(1)]] = int(m.group(2))
            cur['game']['axes'] = ax
        else:
            cur[sect][k] = v
    elif sect == 'perception' and cur:
        pass
# link every profile to its roster id (src/data/knesset26.ts); spelling differences between the sources are listed explicitly
ALIAS = {'אורית סטרוק':'אורית מלכה סטרוק','אורית פרקש-הכהן':'אורית פרקש הכהן','איברהים אלטורי':'איברהים אל טורי','דבורה שריפיאן בכר':'דבורה בכר',"היית'ם זחאלקה":'האיתם זחאלקה','אתי עטייה':'חוה אתי עטייה','חיים כ"ץ':'חיים כץ','חסן נסאסרה':'חסן אלנסאסרה','טל אוחנה':'טל אוחנה חכמון','יהודה וייספיש':'יהודה וויספיש','יצחק וסרלאוף':'יצחק שמעון וסרלאוף','ישראל כ"ץ':'ישראל כץ','לימור סון הר-מלך':'לימור סון הר מלך','מיכל הירש נגרי':'מיכל נגרי','מיקי זוהר':'מכלוף מיקי זוהר','מירי רגב':'מירי מרים רגב','משה פייגלין':'משה זלמן פייגלין','סומייה בשיר':'סומיה בשיר','ענבר יחזקאלי בליליוס':'ענבר יחזקאלי','צביקה מור':'צבי מור','רפי בן שטרית':'רפאל בן שטרית'}
nz = lambda s: re.sub(r"[\s\-־'\"״’׳]", '', s)
ros = {nz(n): i for i, n in re.findall(r'id: "([^"]+)".*?name: "([^"]+)"', open('src/data/knesset26.ts').read())}
for m in mks: m['rosterId'] = ros.get(nz(ALIAS.get(m['name'], m['name'])))
json.dump({'_doc': 'Generated from the user-supplied MK database v3 (25.12.2026) by scripts/docx_to_mk26.py. Facts and assessments are the user\'s text; axes are 1-10 simulator scores.', 'version': 3, 'asOf': '2026-12-25', 'factions': factions, 'mks': mks}, open(out, 'w'), ensure_ascii=False, indent=1)
print(len(mks), {k: v['seats'] for k, v in factions.items()}, sum(1 for m in mks if len(m['game'].get('axes', {})) == 4))
