"""abstract.md from loi.typ and grant.yaml, so neither can drift from the
PDF. Prints to stdout: `python3 scripts/abstract.py > abstract.md`."""
import re, pathlib, yaml

G = yaml.safe_load(pathlib.Path("grant.yaml").read_text())
src = pathlib.Path("loi.typ").read_text()

body = src[src.index("#let abstract = [") + 17:src.index("\n]\n\n#section")]
for a, b in [("#sub[50]", "50"), ("---", "--"), ("\\$", "$")]:
    body = body.replace(a, b)
body = re.sub(r"\n(?!\n)", " ", body).strip()
body = re.sub(r"\n +", "\n\n", body)

pi = G["investigators"][0]
limit = 2000

print(f"""# {G['short']} -- LOI Scientific Abstract

*{G['program']}, {G['cycle']}.*
*Limit {limit:,} characters with spaces; this abstract is {len(body)}.*

**Project title:** {G['title']}

**Project director:** {pi['name']}, {pi['degrees']}, {pi['title']},
{G['institution']['department']}, {G['institution']['name']}

## Abstract

{body}

## Keywords

{', '.join(G['keywords'])}
""")
