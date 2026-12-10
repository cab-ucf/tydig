# Perplexiscope

How a language model reads a text: each word's surprise, how flat the model's guesses were
before it, each sentence's perplexity; and how AI-like it reads: its AI-isms (the words and
turns of phrase that tell AI text from human writing), weighed as evidence per sentence,
paragraph and text, and a detector's reading of the text as one
([GPTTrace v8s](https://huggingface.co/nakas/gpttrace-v8s-1b)). A page and a websocket;
[tydig](https://github.com/cab-ucf/tydig)'s surprise overlay is a client.

- `just` serves it at http://localhost:8000 (needs [uv](https://docs.astral.sh/uv/)).
  `just image` builds the container with its models in it, so it runs with no network.
- Settings, as variables to `just` and build args: `MODEL`, an attention-only base model
  (`Qwen/Qwen3-0.6B-Base`); `DETECTOR`, `gpttrace` or empty for none (AI-isms need none); for
  the image, `TORCH`, `cpu` or `cu130` (NVIDIA GPU). `just serve --help` lists the server's options.
- `ws://HOST:8000/ws` takes `{seq, text, cursor, k, depth, m, a, T}` (`cursor: null` for no
  completion tree; `whole: false` for no detector's reading) and answers each `seq`, a newer
  request cutting the older one short:
  - `hello` on connecting: `model`, `detector` (`null`: none), `watching`
  - `heat`: `words` (`s, e` characters, `bits`, `rank`, `ent`, `toks`), `sents` (`s, e`, `w`
    words, `n` tokens, `bits`), `ppl`, `bpt`, `ntok`
  - `tree` where `cursor` is set; with `type: "sample"`, a `sample` from the caret
  - `ai`: `isms` (`s, e`, `x`: bits of evidence, `f`: the feature), `sents` (`{n, bits, tail}`:
    sentences judged (those of five words or more), their evidence summed, and the share of
    human runs of as many sentences with as much), `paras` (the same, with `s, e`), and
    `n, bits, tail` of the whole text; `words`
  - `whole`, where a detector runs: `score`, `tail` (the share of human documents scoring as
    AI-like), `parts` (the same for each passage it read, with `s, e`), `detector`; bare under
    150 words
  - `error`: `message`
- AI-isms (`perplexiscope/isms.py`) are learned, not listed: runs of one to three words, and
  templates of function words around masked content words ("not merely a * *, but a *"). Those
  that AI text (or human text) holds more of across domains and in two corpora or more are
  weighed together by sparse logistic regression, so a weight is bits of evidence: each bit
  doubles the odds that AI wrote the sentence. A sentence's evidence is the sum of its
  features'; a paragraph's, of its sentences'. Marked from one bit. Fitted on sentences of
  DetectRL-X (MIT), LLMTrace (Apache-2.0) and Heterogeneous AI Spans, which mark where AI wrote
  within a human document, in English; `just isms` fits `perplexiscope/isms.json` again (2 GB
  to download).
- What to expect, on held-out text the fit never saw (MELD-eval: Claude, GPT, Gemini and Qwen
  chat models of 2026 against human news, abstracts, books, Reddit, Wikipedia and reviews): the
  evidence tells AI sentences from human at AUROC 0.83 (abstracts 0.93, Reddit 0.66), runs of
  five sentences at 0.93; one word in 20 of AI's is marked, one in 90 of a person's; and of
  human runs, the 10% and 1% it should flag are 11% and 0.8% of sentences, 14% and 0.8% of
  runs of five. Text that 2026's strongest models wrote into a human document, in its style,
  leaves less to find (0.71 per sentence for Claude Opus 5.5), and formal human writing reads
  more AI-like than casual. Evidence to discuss, never a verdict.
- The detector reads whole texts: of 180 held-out documents (MELD-eval, TextSight) it ranked
  nearly every AI one above every human one (AUROC 0.999; the evidence, 0.94). A sentence
  alone it reads near chance (0.60), a paragraph of 60 words or more at 0.84, so sentences and
  paragraphs are the evidence's. It reads equal windows of at most 512 tokens, as trained,
  3 seconds each on four CPU cores, to 8,192 tokens. `just calib human/*.txt` sets its
  thresholds from human documents (into `perplexiscope/calib/`; in the container, mount it at
  `/app/perplexiscope/calib/`). The one shipped is from 204 human documents (news, abstracts,
  books, Reddit, Wikipedia, reviews, literature, science by non-native writers), measured to
  1 in 20; past that it follows the slope, and puts the score its authors give for 1 in 100
  human documents at 1 in 180.
- `pip install .` gives the `perplexiscope` command and `perplexiscope.Engine`, `.Isms`, `.Detector`.

By Chase Brown, GPL-3.0-or-later (LICENSE). GPTTrace is CC BY-SA 4.0, fetched when first run.
