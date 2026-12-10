# out/budget.xlsx. With budget-excel.yaml (an institution's layer) and its
# workbook: budget.yaml's inputs, written into a copy of that workbook, whose
# own formulas do the rest. Otherwise a plain workbook of the budget
# lib/budget.typ computes, its totals live formulas.
#   python3 lib/budget_xlsx.py          export
#   python3 lib/budget_xlsx.py import F read workbook F back into budget.yaml
import json, os, re, subprocess, sys
from openpyxl import Workbook, load_workbook
from ruamel.yaml import YAML

yaml = YAML()  # round-trip: it knows where each value stands in budget.yaml
typst = os.environ.get('TYPST', 'typst')
computed = lambda: json.loads(subprocess.run([typst, 'eval', 'import "/lib/budget.typ": budget; budget', '--in', 'main.typ'],
                                             capture_output=True, text=True, check=True).stdout)
xl = yaml.load(open('budget-excel.yaml')) if os.path.exists('budget-excel.yaml') else {}

# a path's every place, (container, key): a list's entries by index, name or
# item, or by selector (key=v, key!=v, key^=v starts, key*=v contains; &
# all, | any; letter case aside), #n the nth of them
OPS = {'!=': str.__ne__, '^=': str.startswith, '*=': str.__contains__, '=': str.__eq__}
def test(e, c):
    op = next(o for o in OPS if o in c); k, v = c.split(op, 1)
    return OPS[op](str(e.get(k, '')).lower(), v.lower())
def at(v, k):
    if isinstance(v, dict): return [k] if k in v else []
    if not isinstance(v, list): return []
    k, _, n = k.partition('#')
    ix = [i for i, e in enumerate(v) if str(i) == k or isinstance(e, dict) and
          (k in (e.get('name'), e.get('item')) or '=' in k and
           any(all(test(e, c) for c in a.split('&')) for a in k.split('|')))]
    return ix[int(n) - 1:int(n)] if n else ix
def find(v, path):
    hits = [({'': v}, '')]
    for k in path.split('.'): hits = [(p[j], i) for p, j in hits for i in at(p[j], k)]
    return hits
def value(v, path):  # one value, the sum of several, or None
    vs = [p[k] for p, k in find(v, path)]
    return sum(vs) if len(vs) > 1 else vs[0] if vs else None
def cell(wb, ref):  # Sheet!C5, its factor too: Sheet!C5*0.75, Sheet!C5/12
    s, c, op, f = re.fullmatch(r"'?(.+?)'?!(\w+)(?:([*/])([\d.]+))?", ref).groups()
    return wb[s][c], 1 / float(f) if op == '/' else float(f or 1)
# a value as written: quoted, or up to a comment, the line's end or (in a flow) , ] }
SCALAR = r'"(?:[^"\\]|\\.)*"|\'(?:[^\']|\'\')*\'|.*?(?=\s*(?:%s\s#|$))'

if sys.argv[1:2] == ['import']:
    src = sys.argv[2]
    wb = load_workbook(src, data_only=True)  # the values Excel last computed
    text = open('budget.yaml').read().split('\n'); b = yaml.load('\n'.join(text))
    put, many = {}, []  # each changed input, by where it stands: the rest of budget.yaml stays as written
    for path, ref in (xl.get('inputs') or {}).items():
        hits, (c, f) = find(b, path), cell(wb, ref)
        if len(hits) > 1: many.append(path)
        if len(hits) != 1 or c.value is None: continue
        (p, k), v = hits[0], c.value
        if isinstance(v, (int, float)): v = round(v / f, 4); v = int(v) if v == int(v) else v
        if v != p[k]: put[(p.lc.item if isinstance(p, list) else p.lc.value)(k)] = p.fa.flow_style(), v
    for (r, c), (flow, v) in sorted(put.items(), reverse=True):  # rightmost first: columns hold
        n = re.match(SCALAR % ('[,\\]}]|' if flow else ''), text[r][c:]).end()
        text[r] = text[r][:c] + json.dumps(v) + text[r][c + n:]
    open('budget.yaml', 'w').write('\n'.join(text))
    c, off = computed(), []
    for path, ref in (xl.get('check') or {}).items():  # Excel rounds each line to the dollar
        theirs, mine = cell(wb, ref)[0].value, value(c, path)
        if isinstance(theirs, (int, float)) and mine is not None and abs(mine - theirs) > 10:
            off.append(f'{path}: workbook {theirs:,.2f}, tydig {mine:,.2f}')
    print(f'budget.yaml updated from {src}' + (f"; totals disagree: {'; '.join(off)}" if off else
          '; totals agree' if xl.get('check') else '') + (f"; not read back, as several entries add up to them: {', '.join(many)}" if many else ''))
    sys.exit(1 if off else 0)

os.makedirs('out', exist_ok=True)
if xl.get('template') and os.path.exists(xl['template']) and xl.get('inputs'):
    wb, b = load_workbook(xl['template']), yaml.load(open('budget.yaml'))
    for path, ref in xl['inputs'].items():
        (c, f), v = cell(wb, ref), value(b, path)
        if v is not None: c.value = v if f == 1 else v * f
    # derived: cells written from budget.yaml and grant.yaml ({path}), not read back
    g = {**b, 'grant': yaml.load(open('grant.yaml')) if os.path.exists('grant.yaml') else {}}
    for ref, t in (xl.get('derived') or {}).items():
        cell(wb, ref)[0].value = re.sub(r'\{(.+?)\}', lambda m: str(v) if (v := value(g, m[1])) is not None
                                        else '0' if t.startswith('=') else '', t)
    wb.save('out/budget.xlsx'); print(f"out/budget.xlsx (budget.yaml's inputs in {xl['template']})"); sys.exit()
if xl: print(f"note: {xl.get('template')} or its inputs map is missing (budget-excel.yaml); a plain workbook instead")
b = computed()
wb = Workbook(); ws = wb.active; ws.title = 'Budget'
n = b['years']; col = lambda y: chr(ord('B') + y)
ws.append(['', *[f'Year {y + 1}' for y in range(n)], 'Total'])
def row(label, vals):
    ws.append([label, *[round(v, 2) for v in vals]]); r = ws.max_row
    ws.cell(r, n + 2, f'=SUM(B{r}:{col(n - 1)}{r})'); return r
first = ws.max_row + 1
for p in b['personnel']:
    row(f"{p['name']}: salary", p['salary']); row(f"{p['name']}: fringe", p['fringe'])
for o in b['other']: row(o['item'], o['cost'])
last = ws.max_row
ws.append(['Direct costs', *[f'=SUM({col(y)}{first}:{col(y)}{last})' for y in range(n + 1)]]); d = ws.max_row
row('F&A', b['fa'])
ws.append(['Total', *[f'={col(y)}{d}+{col(y)}{d + 1}' for y in range(n + 1)]])
if b['modular']: row('NIH modules ($25,000 of direct costs)', b['modules'])
ws.column_dimensions['A'].width = 42
wb.save('out/budget.xlsx'); print('out/budget.xlsx')
