// Surprise, flatness and AI-likeness over the text, from a Perplexiscope
// engine (the hub's, or one on this person's machine): each word tinted by how
// much it surprised the model, or by how flat the model's guesses were before
// it, each sentence underlined on the same scale; or AI-likeness: the AI-isms
// (words and turns of phrase that tell AI text from human writing) underlined,
// each sentence tinted and each paragraph barred by how rare its evidence is
// among human writing. Typst
// source is scored as the prose it typesets: the engine sees text, the editor
// keeps where it came from.
import { StateField, StateEffect, ChangeSet } from '@codemirror/state'
import { EditorView, Decoration, ViewPlugin, hoverTooltip } from '@codemirror/view'

// prose: the text a .typ file reads as, and for each of its characters the
// source position it stands for. Typst's two modes, scanned: markup is text
// (headings and list items too) less its markup characters, math, raw text,
// comments, labels and references; code (after a #, to the end of its
// expression or statement) gives only its [content] blocks, and its strings
// that read as prose ("Thermal relaxation of water", "Approach", never
// "fig.png"); an #if's branches are kept apart.
const SKIP = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|(`{3,})[\s\S]*?\1|`[^`]*`|\$(\\.|[^$\\])*\$|<[\w:.-]+>|@[\w:.-]*\w/y
const KEYWORD = /(let|set|show|import|include|if|for|while|context|return)\b/y
const STRING = /"(\\.|[^"\\])*"?/y, PARA = /\n[ \t]*\n/y, LINE = /[ \t]*(=+[ \t]+|[-+/][ \t]+|\d+\.[ \t]+)?/y
const FONT = /\b(font|family)\s*:\s*\(?\s*("[^"]*"\s*,\s*)*$/ // a font's name is not prose
export function prose(src, typst = true) {
  if (!typst) return { text: src, at: Array.from({ length: src.length }, (_, i) => i) }
  const out = [], at = []
  let i = 0
  const put = (c, j) => { out.push(c); at.push(j) }
  const stick = re => (re.lastIndex = i, re.exec(src)?.[0])
  // a space or a break between two runs of text (a break ends any sentence)
  const sep = (c, j) => {
    const l = out.at(-1)
    if (!l || l === '\n') return
    if (l !== ' ') put(c, j)
    else if (c === '\n') out[out.length - 1] = c
  }
  const string = () => {
    const s = stick(STRING), from = i; i += s.length
    if (!/\p{L}{2,}\s+\p{L}|^"\p{Lu}\p{Ll}+"$/u.test(s) || FONT.test(src.slice(Math.max(0, from - 200), from))) return
    sep('\n', from)
    for (let j = from + 1; j < from + s.length - 1; j++)
      src[j] === '\\' ? put('nt'.includes(src[++j]) ? ' ' : src[j], j) : put(src[j], j)
    sep('\n', i)
  }
  const code = () => { // just after a #: one expression, or a statement to its line's end
    const stmt = !!stick(KEYWORD)
    for (let depth = 0; i < src.length;) {
      const c = src[i], skip = stick(SKIP)
      if (skip) { i += skip.length; continue }
      if (c === '"') { string(); continue }
      if (c === '[') {
        if (stmt) sep('\n', i)
        i++; markup(true)
        if (!depth && !stmt && src[i] !== '[') return
        continue
      }
      if ('({'.includes(c)) { depth++; i++; continue }
      if (')}'.includes(c)) {
        if (!depth) return
        i++
        if (!--depth && !stmt && !/[.(\[]/.test(src[i])) return
        continue
      }
      if (!depth && (c === '\n' || c === ';' || !stmt && !/[\w.-]/.test(c) ||
        !stmt && c === '.' && !/\w/.test(src[i + 1]))) return
      i++
    }
  }
  const markup = block => { // to the ] that closes a [content] block, or the end
    let sol = true, heading = false
    while (i < src.length) {
      const c = src[i]
      if (sol) { const m = stick(LINE); i += m.length; heading = m.includes('='); sol = false; continue }
      if (block && c === ']') { i++; return }
      if (c === '\n') { sep(heading || stick(PARA) ? '\n' : ' ', i); i++; sol = true; continue }
      const skip = '/`$<@'.includes(c) && !(c === '/' && src[i - 1] === ':') && stick(SKIP) // (https:// is a link)
      if (skip) { sep(' ', i); i += skip.length; continue }
      if (c === '#') { const n = out.length; i++; code(); if (out.length === n) sep(' ', i); continue }
      if (c === '\\') { /\s/.test(src[i + 1] ?? ' ') ? sep(' ', i) : put(src[i + 1], i + 1); i += 2; continue }
      if (' \t~'.includes(c)) sep(' ', i)
      else if (!'*_[]'.includes(c)) put(c, i)
      i++
    }
  }
  markup(false)
  return { text: out.join(''), at }
}

// what the text can be highlighted by: [name, what it shows]
export const MODES = {
  bits: ['surprise', 'how unexpected each word was to the model'],
  ent: ['flatness', 'how unsure the model was before each word: flat means many words could have come next'],
  ai: ['AI-likeness', 'how AI-like each sentence reads, by its phrases: tinted from 10%, blocked out from 70%; a bar beside a paragraph; AI-isms underlined'],
}
const ramp = R => x => {
  const t = Math.min(1, x), u = Math.min(1.999, t * 2), i = u | 0, f = u - i
  const rgb = R[i].map((v, j) => Math.round(v + (R[i + 1][j] - v) * f))
  return t < 0.12 ? '' : `rgba(${rgb},${(0.72 * t ** 1.6).toFixed(2)})`
}
const hot = ramp([[242, 193, 78], [233, 128, 58], [194, 45, 86]])
const cold = ramp([[198, 219, 239], [107, 174, 214], [33, 113, 181]])
const tint = { bits: b => hot(b / 16), ent: b => cold(b / 12) }
// The engine's reading: a sentence's (a paragraph's, the text's) evidence in
// bits, each doubling the odds that AI wrote it, summed from its phrases; its
// tail, the share of human runs of as many sentences with as much. ai is
// undefined while it reads, null from an engine that gives none
// AI-likeness, 0 to 1: 0 where half of human sentences read as AI-like (a
// typical one), 1 where 1 in 1,000 do; between, on the log of that share,
// so 20% is about 1 in 7 and 70% about 1 in 150.
export const aiPct = t => Math.max(0, Math.min(1, Math.log10(0.5 / t) / Math.log10(500)))
// a sentence's mark: tinted from 10% (a sentence with no telling phrase reads
// 9%), strengthening; from 40% white-lettered and underlined; from 70% blocked
// out. Colours: the theme's (.scope-ai in style.css)
const aiMark = a => {
  const p = a ? aiPct(a.tail) : 0
  return p < 0.1 ? null : { class: `scope-ai${p >= 0.7 ? ' ai-top' : p >= 0.4 ? ' ai-mid' : ''}`,
    style: `--ai:${Math.min(1, 0.22 + 0.85 * p).toFixed(2)}` }
}
const share = (t, of) => `AI-likeness ${Math.round(100 * aiPct(t))}%: ${t >= 0.5 ? 'typical of human ' + of
  : `${(100 * t).toFixed(t < 0.01 ? 1 : 0)}% of human ${of} read this AI-like or more`}`
const evidence = a => `${a.bits > 0 ? '+' : ''}${a.bits.toFixed(1)} bits of evidence from its phrases`
export const aiText = a => a === undefined ? 'AI …' : !a ? 'no AI reading' : `AI ${Math.round(100 * aiPct(a.tail))}%`
// whole: a detector's reading of the text as one (the AI check asks for it)
export const aiWhole = w => !w ? '' : w.tail == null ? `${w.detector} needs 150 words or more.`
  : `${w.detector}, a detector reading it whole: ${share(w.tail, 'documents')}.`
export const aiAbout = a => a === undefined ? 'Its phrases are still being read.' : !a ? 'This engine gives no AI reading.' :
  `${share(a.tail, 'texts as long')} (${evidence(a)}; each bit doubles the odds that AI wrote it)` +
  `${a.isms?.length ? `; ${a.isms.length} AI-isms, underlined` : ''}. ${aiWhole(a.whole)}`
// an AI-ism: how far it moves the odds that AI wrote its sentence, and the
// feature found (… for any words in a turn of phrase)
export const odds = x => (2 ** x).toFixed(x < 3.3 ? 1 : 0).replace('.0', '') + '×'
export const ismAbout = z => `${odds(z.x)} the odds that AI wrote this sentence (${z.x.toFixed(1)} bits): ` +
  `“${z.f.replace(/\*( \*)*/g, '…').replace(/ ([,.;:?!)])/g, '$1')}”`
const bits = x => `${x.toFixed(1)} bits`
const big = n => n < 1e6 ? Math.round(n).toLocaleString() : `10^${Math.round(Math.log10(n))}`
const el = (tag, props) => Object.assign(document.createElement(tag), props)
const row = (dl, k, v, on) =>
  dl.append(el('dt', { textContent: k, className: on ? 'on' : '' }), el('dd', { textContent: v, className: on ? 'on' : '' }))
const chance = b => b < 3.33 ? `a ${Math.round(100 * 2 ** -b)}% chance` : `a 1 in ${big(2 ** b)} chance`

const setScope = StateEffect.define()
const scopeField = StateField.define({
  create: () => Decoration.none,
  update: (d, tr) => tr.effects.find(e => e.is(setScope))?.value ?? d.map(tr.changes),
  provide: f => EditorView.decorations.from(f),
})

// opts: url () an engine's address on this machine, or null; hub () the hub's
// route, or null; by () 'bits' | 'ent' | 'ai'; typst () is this a .typ;
// report ({ ppl, ai } | { error }); marks ([[from, to, AI-likeness]] |
// null): each sentence's, for the preview; after, a promise to wait for first;
// busy (true | false): whether a reading is awaited; hold (): not now (vim's
// insert mode), poke () when that ends. A reading of text typed over since is
// shown anyway, mapped through the edits: only what changed waits
export function surprise(opts) {
  let ws, seq = 0, sent = null, view, last = null, pending = false
  const state = (p = pending) => { pending = p; opts.busy?.(pending || opts.by() === 'ai' && !!last && last.ai === undefined) }
  const report = r => { r.error && state(false); opts.report(r) }
  const ask = async () => {
    await opts.after
    const url = opts.url(), hub = opts.hub()
    if (!(url || hub) || !view) return state(false)
    if (opts.hold?.()) return
    state(true)
    const doc = view.state.doc, p = { ...prose(doc.toString(), opts.typst()), doc, ch: ChangeSet.empty(doc.length) }
    if (hub) { // the hub's own engine: the newest ask wins there too
      const n = ++seq; sent = p
      return fetch(hub, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: p.text }).then(r => r.json())
        .then(h => n === seq && (h.error ? report({ error: h.error }) : heat(h, hub, n)),
          e => report({ error: e.message }))
    }
    if (ws?.readyState !== 1) {
      if (ws?.readyState === 0) return
      ws = new WebSocket(url.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws')
      ws.onopen = ask
      ws.onerror = () => report({ error: `no Perplexiscope engine at ${url}: start it there (just, in its folder)` })
      ws.onmessage = e => { const m = JSON.parse(e.data)
        if (m.type === 'error') report({ error: m.message })
        else if (m.seq !== seq) return
        else if (m.type === 'heat') heat(m)
        else if (m.type === 'ai') addAi(m.sents ? m : null) }
      return
    }
    sent = p; ws.send(JSON.stringify({ seq: ++seq, text: p.text, cursor: null, whole: false, k: 3, depth: 3, m: 'none', a: 0, T: 1 }))
  }
  const show = h => {
    const p = h.p, src = (s, e) => [p.ch.mapPos(p.at[s], 1), p.ch.mapPos(p.at[e - 1] + 1, -1)], marks = []
    const by = MODES[opts.by()] ? opts.by() : 'bits', ai = by === 'ai'
    let i = 0
    for (const z of h.sents) { // a sentence is its z.w words, in order
      z.ent = h.words.slice(i, i += z.w).reduce((t, w) => t + w.ent, 0) / z.w
      const [a, b] = src(z.s, z.e), m = ai ? aiMark(z.ai) : null, c = !ai && tint[by](by === 'ent' ? z.ent : z.bits / z.w)
      const spec = ai ? m && { class: m.class, attributes: { style: m.style } }
        : { class: 'scope-sent', attributes: c ? { style: `text-decoration-color:${c}` } : {} }
      if (a < b && spec) marks.push(Decoration.mark({ ...spec, sent: z }).range(a, b))
    }
    if (ai) for (const z of h.ai?.isms || []) { // underlined, heavier with its evidence
      const [a, b] = src(z.s, z.e)
      if (a < b) marks.push(Decoration.mark({ class: 'scope-ism', ism: z,
        attributes: { style: `text-decoration-thickness:${Math.min(3, 0.5 + z.x / 2).toFixed(1)}px` } }).range(a, b))
    }
    if (ai) for (const g of h.ai?.paras || []) { // a paragraph of two sentences or more: a bar beside its lines
      const m = g.n > 1 && aiMark(g), [a, b] = src(g.s, g.e), doc = view.state.doc
      for (let l = doc.lineAt(a); m && a < b; l = doc.line(l.number + 1)) {
        marks.push(Decoration.line({ class: 'scope-para', attributes: { style: m.style } }).range(l.from))
        if (l.to >= b || l.number === doc.lines) break
      }
    }
    if (!ai) for (const w of h.words) {
      const [a, b] = src(w.s, w.e), c = tint[by](w[by])
      if (a < b) marks.push(Decoration.mark({ class: 'scope-w', attributes: c ? { style: `background:${c}` } : {}, word: w }).range(a, b))
    }
    last = h
    opts.marks?.(ai && h.sents.filter(z => z.ai).map(z => [...src(z.s, z.e), aiPct(z.ai.tail)]))
    view.dispatch({ effects: setScope.of(Decoration.set(marks, true)) })
    opts.report({ ppl: h.ppl, bpt: h.bpt, ai: h.ai }); state(false)
  }
  // the reading of the text just shown, laid onto its sentences, each with its paragraph's
  const addAi = a => {
    if (!last) return
    last.ai = a
    a?.sents?.forEach((x, i) => last.sents[i] && (last.sents[i].ai = x))
    for (const p of a?.paras || []) for (const z of last.sents) if (p.n > 1 && p.s <= z.s && z.e <= p.e) z.para = p
    show(last)
  }
  const heat = (h, hub, n) => { // fresh scores; then ask the hub for the reading (an engine here sends it unasked)
    h.ai = undefined; h.p = sent; show(h)
    if (hub && last === h) fetch(hub + '?ai', { method: 'POST', headers: { 'content-type': 'text/plain' },
      body: h.p.text }).then(r => r.json())
      .then(r => n === seq && last === h && (r.error ? (addAi(null), opts.report({ error: r.error })) : addAi(r.ai)),
        () => n === seq && last === h && addAi(null))
  }
  let t
  const plugin = ViewPlugin.define(v => (view = v, last = sent = null, seq++, setTimeout(ask), {
    update: u => {
      if (!u.docChanged) return
      for (const x of new Set([sent, last?.p])) x && (x.ch = x.ch.compose(u.changes))
      if (opts.url() || opts.hub()) { clearTimeout(t); t = setTimeout(ask, 700) }
    },
  }))
  const poke = () => view && view.state.doc !== sent?.doc && (clearTimeout(t), ask())
  const hover = hoverTooltip((v, pos) => {
    let w, z, m
    v.state.field(scopeField).between(pos, pos, (a, b, d) => {
      d.spec.word ? w = d.spec.word : d.spec.sent ? z = d.spec.sent : d.spec.ism && (m = d.spec.ism)
    })
    if (!w && !z && !m) return null
    return { pos, above: true, create: () => {
      const dl = el('dl'), dom = el('div', { className: 'cm-scope-tip' })
      dom.append(dl)
      const by = opts.by()
      if (w) {
        row(dl, 'Surprise', `${bits(w.bits)}: the model gave this word ${chance(w.bits)}`, by === 'bits')
        row(dl, 'Rank', w.rank === 1 ? "the model's first guess" : `#${big(w.rank)} among the model's guesses`)
        row(dl, 'Flatness', `${bits(w.ent)}: ` + (w.ent < 0.5 ? 'the model was all but sure what came next' :
          `before it, the model was as unsure as if picking from ${big(2 ** w.ent)} equally likely words`), by === 'ent')
        if (w.toks.length > 1)
          row(dl, 'Pieces', w.toks.map(([t, b]) => `${t.trim()} ${b.toFixed(1)}`).join(' + ') + ' bits')
      }
      if (z) {
        row(dl, 'Sentence', `${z.w} words; a word averages ${bits(z.bits / z.w)} of surprise, ` +
          `${bits(z.ent)} of flatness`)
        row(dl, 'AI-likeness', z.ai ? z.ai.n === 0 ? 'under five words: not judged' : `${share(z.ai.tail, 'sentences')} (${evidence(z.ai)})`
          : last?.ai === undefined ? 'still reading' : 'this engine gives no AI reading', by === 'ai')
        if (z.ai && z.para) row(dl, 'Paragraph', `${z.para.n} sentences. ${share(z.para.tail, 'runs as long')} (${evidence(z.para)})`)
      }
      if (m) row(dl, 'AI-ism', ismAbout(m), true)
      return { dom }
    } }
  })
  // off: clear; a new mode: the same scores, highlighted again
  const refresh = () => {
    if (opts.url() || opts.hub()) return last ? (show(last), state()) : ask()
    last = null; seq++; ws?.close(); ws = null; state(false) // what is in flight is no longer wanted
    opts.marks?.(null)
    view?.dispatch({ effects: setScope.of(Decoration.none) })
  }
  return { extension: [scopeField, plugin, hover], refresh, poke }
}

// The reading of a whole text, apart from the overlay (the AI check):
// { tail, bits, isms, paras, sents: [{ tail, bits, s, e }], whole } (s, e:
// characters of the text; whole: a detector's reading, where one runs), or null
// from an engine that gives none. From the hub's engine, or one on this machine.
export async function readAi({ hub, url }, text) {
  if (hub) {
    const r = await (await fetch(hub + '?ai&report', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: text })).json()
    if (r.error) throw new Error(r.error)
    return r.ai
  }
  return new Promise((ok, no) => {
    const ws = new WebSocket(url.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws')
    let at, a, detector
    const done = whole => { ws.close(); ok(a && { ...a, whole }) }
    ws.onopen = () => ws.send(JSON.stringify({ seq: 1, text, cursor: null, k: 3, depth: 3, m: 'none', a: 0, T: 1 }))
    ws.onerror = () => no(new Error(`no Perplexiscope engine at ${url}`))
    ws.onmessage = e => { const m = JSON.parse(e.data)
      if (m.type === 'error') no(new Error(m.message))
      else if (m.type === 'hello') detector = m.detector
      else if (m.type === 'heat') at = m.sents
      else if (m.type === 'whole') done(m)
      else if (m.type === 'ai') { a = m.sents ? { ...m, sents: m.sents.map((x, i) => ({ ...x, s: at?.[i]?.s, e: at?.[i]?.e })) } : null
        if (!a || !detector) done() } }
  })
}
