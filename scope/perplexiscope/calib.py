"""The detector's thresholds, from human writing (one document per file), into calib/:

    python -m perplexiscope.calib human/*.txt"""
import json, sys
from pathlib import Path
from .detect import CAL, Detector

CAL.parent.mkdir(exist_ok=True)
CAL.exists() or CAL.write_text('{"points": [[0, 0.5], [1, 0.25]]}')  # none yet: a stand-in, to load by
d = Detector()
xs = sorted(x["score"] for f in sys.argv[1:] if "score" in (x := d(Path(f).read_text(errors="replace"))))
# the score a share f of human documents reach, where 5 or more reach it
pts = [[round(xs[int(len(xs) * (1 - f))], 2), f] for f in (.5, .25, .1, .05, .02, .01) if len(xs) * f >= 5]
if len(pts) < 3: sys.exit(f"{len(xs)} documents scored; calibration needs 50 or more")
CAL.write_text(json.dumps(dict(points=pts, documents=len(xs))) + "\n")
print(f"{CAL}: {len(xs)} documents, points {pts}")
