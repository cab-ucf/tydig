"""AI-isms: the words and turns of phrase that tell AI text from human writing, learned from
text and weighed as evidence. A feature is a run of one to three words, or a template of three
to six tokens: the function words and punctuation around masked content words (text distortion
[stamatatos2017]), so "not merely a * *, but a *" matches any filler. Those that AI text, or
human text, holds more of in most domains and in two corpora or more are weighed together by
sparse logistic regression [tibshirani1996]: a weight is bits of evidence [good1950], each bit
doubling the odds that AI wrote the sentence. A sentence's evidence is the sum of its
features'; a paragraph's, or the text's, of its sentences'. A tail is the share of runs of as
many sentences of held-out human writing that hold as much evidence, never a probability that
the text is AI.

    Isms()(text, sents) -> isms [{s, e, x, f}], sents [{n, bits, tail}], paras [{s, e, ...}], n, bits, tail
        (n: the sentences judged, those of five words or more)
    python -m perplexiscope.isms   fits isms.json from three corpora (see main)"""
import collections, json, math, re
from bisect import bisect_left
from pathlib import Path

PROFILE = Path(__file__).with_suffix(".json")
TOK = re.compile(r"\w+(?:['-]\w+)*|--|[^\w\s]")
NORM = str.maketrans("“”‘’–", "\"\"''—")
SHOW = 1  # marked from one bit: twice the odds


def toks(t):
    return [(m.group().lower().replace("--", "—"), m.start(), m.end()) for m in TOK.finditer(t.translate(NORM))]


def grams(ws, fw):  # (start, length, feature) for every feature in the words
    m = [w if w in fw else "*" for w in ws]
    for n in range(1, 7):
        for i in range(len(ws) - n + 1):
            g, k = ws[i:i + n], m[i:i + n]
            if n <= 3 and "*" in k: yield i, n, " ".join(g)
            if n >= 3 and k[0] != "*" != k[-1] and 0 < k.count("*") < n - 1: yield i, n, " ".join(k)


def tail(x, pts):  # share of human texts scoring at least x, log-interpolated in [score, share]
    if x <= pts[0][0]: return max(pts[0][1], .5)  # below every point: typical
    for (a, p), (b, q) in zip(pts, pts[1:]):
        if x < b: break
    return round(max(1e-3, p * (q / p) ** ((x - a) / (b - a))), 4)  # past the last: its slope, to 1 in 1,000


class Isms:
    def __init__(s, path=PROFILE):
        p = json.loads(Path(path).read_text())
        s.fw, s.x, s.b = set(p["fw"]), p["x"], p["b"]
        s.pts = {int(k): v for k, v in p["pts"].items()}; s.ks = sorted(s.pts)

    def read(s, T):  # a sentence's tokens: its evidence, and each token's strongest AI-ism
        best, seen = [(0., "")] * len(T), {}
        for i, n, f in grams([w for w, *_ in T], s.fw):
            if v := s.x.get(f):
                seen[f] = v
                for j in range(i, i + n): best[j] = max(best[j], (v, f))
        return s.b + sum(seen.values()), best

    def run(s, bits):  # sentences' evidence as one run, against human runs as long (the longest, if longer)
        bits = [x for x in bits if x is not None]; n = max(1, len(bits)); e = sum(bits)
        i = min(bisect_left(s.ks, n), len(s.ks) - 1); b = s.ks[i]; a = s.ks[i - 1] if i and b > n else b
        t = math.log(n / a) / math.log(b / a) if a < b else 0
        pts = [[x + (y - x) * t, f] for (x, f), (y, _) in zip(s.pts[a], s.pts[b])]
        return dict(n=len(bits), bits=round(e, 2), tail=tail(e / n, pts) if bits else .5)

    def __call__(s, text, sents):  # sents: (start, end) characters of each sentence, in order
        T = toks(text); at = [a for _, a, _ in T]; out, ev, paras = [], [], []
        for k, (a, b) in enumerate(sents):
            lo, hi = bisect_left(at, a), bisect_left(at, b); e, best = s.read(T[lo:hi])
            ev.append(e if len(text[a:b].split()) >= 5 else None)  # under five words (a heading): not judged
            c, d = (T[lo][1], T[hi - 1][2]) if lo < hi else (a, b)  # from its first word to its last
            if k and lo and "\n" not in text[T[lo - 1][2]:c]: paras[-1][1] = d; paras[-1][2].append(ev[-1])
            else: paras.append([c, d, [ev[-1]]])  # a line's break begins a paragraph
            first = len(out)  # the words of one feature, side by side, are one span
            for (_, c, d), (v, f) in zip(T[lo:hi], best):
                if v < SHOW: continue
                if len(out) > first and out[-1]["f"] == f and not text[out[-1]["e"]:c].strip(): out[-1]["e"] = d
                else: out.append(dict(s=c, e=d, x=v, f=f))
        return dict(isms=out, sents=[s.run([e]) for e in ev], **s.run(ev),
                    paras=[dict(s=c, e=d, **s.run(E)) for c, d, E in paras])


SENT = re.compile(r"""(?<=[.!?])["')\]]*\s+(?=["'(\[]?[A-Z0-9])""")
JUNK = re.compile(r"word count|words? \)|[\[\]#$\\{}`^=~|<>_/@\d]|\*\*")


def fit(rows, C=.1, agree=.75):  # rows: [(sentence, AI's, corpus, domain, document, held out)]
    import numpy as np
    from sklearn.feature_extraction.text import CountVectorizer
    from sklearn.linear_model import LogisticRegression
    tr = [r for r in rows if not r[5]]
    c = collections.Counter(w for t, y, *_ in tr[::7] if not y for w, *_ in toks(t))
    fw = {w for w, _ in c.most_common(150)} | {w for w in c if re.match(r"\W", w)}  # and punctuation
    feats = lambda t: [f for *_, f in grams([w for w, *_ in toks(t)], fw)
                       if re.search("[a-z—;:]", f) and not JUNK.search(f)]
    V = CountVectorizer(analyzer=feats, binary=True, min_df=6).fit(t for t, *_ in tr[::3])
    X, y = V.transform(t for t, *_ in tr).tocsr(), np.array([r[1] for r in tr])

    def sides(key, least, by=1.):  # per feature: in how many groups AI's share is the larger, human's is
        up = dn = 0
        for k in sorted({*key}):
            A, H = X[(key == k) & (y == 1)], X[(key == k) & (y == 0)]
            if min(A.shape[0], H.shape[0]) < 500: continue
            a, h = np.asarray(A.sum(0))[0], np.asarray(H.sum(0))[0]; ra, rh = a / A.shape[0], h / H.shape[0]
            up, dn = up + ((a + h >= least) & (ra > by * rh)), dn + ((a + h >= least) & (rh > by * ra))
        return up, dn
    up, dn = sides(np.array([r[2] + "/" + r[3] for r in tr]), 3)
    cu, cd = sides(np.array([r[2] for r in tr]), 5, 1.25)
    ix = np.nonzero((up + dn >= 3) & (np.maximum(up, dn) >= agree * (up + dn)) & (np.where(up > dn, cu, cd) >= 2))[0]
    m = LogisticRegression(alpha=1 / C, l1_ratio=1., solver="liblinear", random_state=0).fit(X[:, ix], y)
    w = m.coef_[0] / math.log(2); w = np.where(np.sign(w) == np.where(up > dn, 1, -1)[ix], w, 0)  # no turncoats
    I = Isms.__new__(Isms); I.fw, I.b = fw, round(float(m.intercept_[0]) / math.log(2), 2)
    I.x = {f: round(float(v), 2) for f, v in zip(V.get_feature_names_out()[ix], w) if abs(v) >= .05}
    docs = collections.defaultdict(list)  # held-out human sentences, document by document
    for t, y_, *_, doc, held in rows:
        if held and not y_: docs[doc].append(I.read(toks(t))[0])
    pts = {}  # the null: the mean evidence a share f of human runs of k sentences reach, where enough do
    for k in (1, 2, 3, 5, 8, 12, 20, 40):
        m = np.sort([sum(d[i:i + k]) / k for d in docs.values() for i in range(len(d) - k + 1)])
        pts[k] = [[round(float(m[-int(len(m) * f)]), 3), f]
                  for f in (.5, .25, .1, .05, .01, .001) if len(m) * f >= 5 * k]
    return dict(fw=sorted(fw), b=I.b, pts=pts, x=dict(sorted(I.x.items())))


def main():  # the shipped profile: DetectRL-X (MIT), LLMTrace (Apache-2.0), Heterogeneous AI Spans
    import io, random, urllib.request
    import pyarrow.parquet as pq
    hub = lambda p: urllib.request.urlopen("https://huggingface.co/datasets/" + p, timeout=600).read()
    rows, doc = [], 0

    def add(text, ai, corpus, domain, held):  # ai: the (start, end) characters AI wrote
        nonlocal doc; doc += 1
        for line in re.finditer(r"[^\n]+", text):
            cut = [0, *(c for m in SENT.finditer(line.group()) for c in m.span()), len(line.group())]
            for a, b in zip(cut[::2], cut[1::2]):
                a, b = a + line.start(), b + line.start()
                part = sum(max(0, min(d, b) - max(c, a)) for c, d in ai) / max(1, b - a)
                if 5 <= len(text[a:b].split()) <= 80 and not .1 < part < .9:
                    rows.append((text[a:b], int(part >= .9), corpus, domain, doc, held))
    for s in ("general", "polishing"):  # polishing: the same human texts, AI's polished by AI
        for x in json.loads(hub(f"WUJUNCHAO/DetectRL-X/resolve/main/Binary/binary_{s}_open.json")):
            if x["lang"] != "english": continue
            if s == "general": add(x["human_written_text"], [], "drx", x["domain"], x["split"] == "test")
            if x["split"] == "train": add(x["llm_generated_text"], [(0, 1e9)], "drx", x["domain"], False)
    for s in ("train", "test"):
        for l in hub(f"iitolstykh/LLMTrace_detection/resolve/main/{s}.jsonl").splitlines():
            r = json.loads(l)
            if r["lang"] == "eng" and r["data_type"] != "poetry":
                add(r["text"], r["ai_char_intervals"], "lt", r["data_type"], s == "test")
        t = pq.read_table(io.BytesIO(hub(
            f"open-text-detector/heterogeneous-ai-spans/resolve/main/data/mixed/{s}.parquet")))
        for r in t.select(["text", "spans", "source_dataset"]).to_pylist():  # 2026 models, in human documents
            add(r["text"], [(x["start"], x["end"]) for x in r["spans"] if x["label"] != "human"], "has",
                r["source_dataset"], s == "test")
    random.Random(0).shuffle(tr := [r for r in rows if not r[5]])
    cap = lambda R, key, n, c: [r for r in R if (c.update([key(r)]) or c[key(r)]) <= n]
    tr = cap(tr, lambda r: r[1:3], 150_000, collections.Counter())  # as much of each corpus's AI text as of its human
    p = fit(tr + cap([r for r in rows if r[5] and not r[1]], lambda r: r[2], 50_000, collections.Counter()))
    PROFILE.write_text(json.dumps(p, separators=(",", ":"), ensure_ascii=False))
    print(f"{PROFILE}: {len(p['x'])} features from {len(tr)} sentences; points {p['pts']}")


if __name__ == "__main__":
    main()
