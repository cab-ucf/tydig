"""How AI-like a text reads as a whole, and passage by passage, to GPTTrace v8s [nakas2026gpttrace]:
an open (CC BY-SA) Ettin-1B encoder trained to tell human writing from machine text, 2026's models
and their "humanizer" rewrites among it. It judges passages: whole documents of chat models it
tells from human ones almost without error, a paragraph alone less well, a sentence alone hardly
(isms.py reads those, and says why).

The text is read in equal windows of at most 512 tokens, what the model was trained on; a
window's score is its logit, machine less human, and the text's the mean of its windows'. A
tail is the share of human documents that score at least as high (calib.py), never a probability
that the text is AI."""
import json
from pathlib import Path
import torch
from huggingface_hub import snapshot_download
from transformers import AutoModelForSequenceClassification, AutoTokenizer
from .isms import tail

REPO, REV = "nakas/gpttrace-v8s-1b", "80ab78ad0a5a7072ac91cbc72904e6b1ee0c8cc1"
CAL = Path(__file__).parent / "calib" / "gpttrace.json"
NAME = "GPTTrace v8s"
FOLD = str.maketrans("‘’“”\u00a0", "''\"\" ")  # an editor's marks, not an author's
LEAST, CAP = 200, 8192  # tokens: fewer (some 150 words) are not judged; more are not read


def fetch(): return snapshot_download(REPO, revision=REV, allow_patterns="model/*")


class Detector:
    def __init__(s, path=None, device=None):
        path = Path(path or fetch(), "model")
        s.dev = device or ("cuda" if torch.cuda.is_available() else "cpu")
        s.tok = AutoTokenizer.from_pretrained(path)
        s.m = AutoModelForSequenceClassification.from_pretrained(path).to(s.dev).eval()
        s.pts, s.last = json.loads(CAL.read_text())["points"], None

    @torch.no_grad()
    def __call__(s, text):  # score, tail; parts: each window's, with its characters s, e
        if s.last and s.last[0] == text: return s.last[1]
        t = s.tok(text.translate(FOLD), add_special_tokens=False, return_offsets_mapping=True)
        ids, at = t.input_ids[:CAP], t.offset_mapping
        if len(ids) < LEAST: return dict(detector=NAME)
        w = -(-len(ids) // -(-len(ids) // 510)); parts = []
        for i in range(0, len(ids), w):
            l = s.m(input_ids=torch.tensor([[s.tok.cls_token_id, *ids[i:i + w], s.tok.sep_token_id]],
                                           device=s.dev)).logits[0].float()
            x = round(float(l[1] - l[0]), 2)
            parts.append(dict(s=at[i][0], e=at[min(i + w, len(ids)) - 1][1], score=x, tail=tail(x, s.pts)))
        x = round(sum(p["score"] for p in parts) / len(parts), 2)
        s.last = text, dict(score=x, tail=tail(x, s.pts), parts=parts, detector=NAME)
        return s.last[1]
