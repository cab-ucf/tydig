// The side panel, and its panes but comments and the Discussion (comments.js),
// citations (cite.js) and spelling (spell.js): history and checkpoints, builds (and watch), the
// grant checklist, the template switch, and changes made while you were away.
import * as Y from 'yjs'
import { diffArrays, diffWordsWithSpace } from 'diff'
import { renderCite, citeAt, bibOf } from './cite.js'
import { parseBib } from '../../server/refs.mjs'
import { prose, readAi, aiPct, aiWhole, ismAbout, odds } from './surprise.js'
import { renderSpelling } from './spell.js'
import { $, el, esc, api, post, toast, settings, phone, me, projName, P, rawUrl, choose, icon, assist, focusOn }
  from './util.js'
import { files, meta, provider, local, editable, setText, AWAY } from './doc.js'
import { view, path, open, openFile, reveal } from './editor.js'
import { typeset, aiMarks } from './preview.js'
import { renderComments, renderChat, unseen } from './comments.js'
import { disk, refreshDisk } from './tree.js'
import { applyLayout } from './menu.js'

export let mode = null
let citeCtx = {}
const panes = () => ({ comments: renderComments, chat: renderChat, cite: b => renderCite(b, citeCtx),
  history: renderHistory, build: renderBuild, checklist: renderChecklist, template: renderTemplate,
  review: renderReview, spelling: b => renderSpelling(b, { files, open: reveal }), aicheck: renderAiCheck })
export function openSidebar(m) {
  mode = m; settings.sideOpen = true
  if (phone()) settings.m = 'side'
  applyLayout(); tabs()
  redraw(m)
}
// the rail: a pane's button opens it, or closes it if open; comments and
// the Discussion count what is new. The panel is titled by its pane.
const TITLES = { comments: 'Comments', chat: 'Discussion', history: 'History', build: 'Build', checklist: 'Checklist',
  aicheck: 'AI check', cite: 'Cite', review: 'Changes while away', spelling: 'Spelling and grammar', template: 'Template' }
export function tabs() {
  const n = unseen()
  for (const b of $('rail').querySelectorAll('[data-pane]')) {
    const m = b.dataset.pane, badge = b.querySelector('.badge')
    b.classList.toggle('on', settings.sideOpen && m === mode)
    if (m in n) { badge.hidden = !n[m]; badge.textContent = n[m] }
  }
  $('side-title').textContent = TITLES[mode] ?? ''
}
$('rail').addEventListener('click', e => {
  const m = e.target.closest('[data-pane]')?.dataset.pane
  if (m) settings.sideOpen && mode === m && !phone() ? toggleSide() : openSidebar(m)
})
// the pane again, if it is the one open; a slow one checks body.dataset.pane before it fills in.
// A composer being typed in keeps the focus and the caret.
export function redraw(m) {
  if (mode !== m) return
  const b = $('side-body'), f = document.activeElement, k = b.contains(f) ? f.dataset.re : null, at = f?.selectionStart
  const n = [...b.querySelectorAll(ENTRIES)].indexOf(f)
  b.dataset.pane = m; panes()[m](b)
  const t = k != null && b.querySelector(`textarea[data-re="${CSS.escape(k)}"]`)
  if (t) { t.focus(); t.setSelectionRange(at, at) }
  else if (n >= 0) focusOn(b.querySelectorAll(ENTRIES)[n]) // gone through by keys (keys.js)
}
// a pane's entries, which keys go through
export const ENTRIES = '.comment, .commit, .autos > summary, .recipe, .check, .ai-row, .review-file, .paper, .ref'
export function toggleSide() {
  if (!settings.sideOpen) return openSidebar(mode || 'comments')
  settings.sideOpen = false; applyLayout(); tabs()
}
$('side-close').onclick = () => { settings.sideOpen = false; mode = null; if (settings.m === 'side') settings.m = 'edit'; applyLayout(); tabs() }

// ---- AI check ----
// The document as typeset, what a reviewer reads (the computed numbers, the
// template's words, an #if's branch taken): its AI-isms, the words and turns
// of phrase that tell AI text from human writing; by them, its AI-likeness,
// how many sentences fall in each band, and the most AI-like; and a detector's
// reading of it as one and passage by passage, where the engine runs one. Each a click from where it
// was written.
let aiReport = null
const sp = t => t.replace(/\s+/g, ' '), flat = t => sp(t).trim()
const BANDS = [[0.7, 'blocked out (70% and up)'], [0.4, 'strong (40 to 70%)'], [0.1, 'tinted (10 to 40%)'], [0, 'typical']]
const chip = p => el('span', { className: `ai-chip${p >= 0.7 ? ' ai-top' : p >= 0.4 ? ' ai-mid' : ''}`,
  style: `--ai:${Math.min(1, 0.22 + 0.85 * p).toFixed(2)}`, textContent: `${Math.round(100 * p)}%` })
// where a typeset sentence was written: its words in order in a file's prose;
// else its first or last five (a computed number, a footnote's mark between)
const source = (text, prs) => {
  const w = text.match(/[\p{L}\p{N}]+/gu) || []
  for (const q of [w, w.slice(0, 5), w.slice(-5)]) {
    const re = q.length > 2 && new RegExp(`(?<![\\p{L}\\p{N}])${q.join('[^\\p{L}\\p{N}]+')}`, 'u')
    for (const [file, pr] of re ? prs : []) {
      const m = re.exec(pr.text)
      if (m) return [file, pr.at[m.index], pr.at[m.index + m[0].length - 1] + 1]
    }
  }
}
async function renderAiCheck(body) {
  const engine = settings.scope?.url ? { url: settings.scope.url } : (await assist).surprise ? { hub: `/api${P('/surprise')}` } : null
  if (!engine) return body.replaceChildren(el('p', { className: 'empty', textContent: 'No AI reading here: ' +
    'Settings › Surprise overlay, with a Perplexiscope engine on this machine, or a hub that runs one.' }))
  const status = el('p', { className: 'hint' }), main = $('main-sel').value
  const go = el('button', { className: 'go', textContent: aiReport ? 'Check again' : `Check ${main} as typeset`, onclick: async () => {
    go.disabled = true; status.textContent = `typesetting ${main}, then reading it…`
    try {
      const { text, error } = await typeset(main)
      if (error) throw new Error(error)
      const a = await readAi(engine, text)
      if (!a) throw new Error('this engine gives no AI reading: update its Perplexiscope')
      aiReport = { file: main, a, text, sents: a.sents.filter(x => x.s != null).map(x => ({ ...x, p: aiPct(x.tail), text: flat(text.slice(x.s, x.e)) })) }
    } catch (e) { aiReport = { file: main, error: e.message } }
    redraw('aicheck')
    // on the preview too: each sentence where it was written
    const prs = [...files].filter(([p]) => p.endsWith('.typ')).map(([p, t]) => [p, prose(t.toString())]), by = new Map()
    for (const x of aiReport.sents || []) {
      const at = source(x.text, prs)
      if (at) (by.get(at[0]) ?? by.set(at[0], []).get(at[0])).push([at[1], at[2], x.p])
    }
    by.forEach((l, f) => aiMarks(f, l))
  } })
  const r = aiReport, all = r?.sents || [], isms = r?.a?.isms || []
  const prs = r ? [...files].filter(([p]) => p.endsWith('.typ')).map(([p, t]) => [p, prose(t.toString())]) : []
  const row = (s, head, body, n = '') => { const at = s && source(s.text, prs)
    return el('div', { className: 'ai-row', onclick: () => at ? reveal(...at) : toast('typeset by code: no file spells it out') },
      head, el('span', {}, ...body, el('small', { textContent: n + (at?.[0] ?? 'typeset by code') }))) }
  const phrases = Object.values(Object.groupBy(isms, z => flat(r.text.slice(z.s, z.e)).toLowerCase()))
    .map(g => ({ g, x: Math.max(...g.map(z => z.x)), s: all.find(s => s.s <= g[0].s && g[0].e <= s.e) }))
  const marked = s => { // the sentence, its AI-isms marked
    const out = []; let at = s.s
    for (const z of isms.filter(z => s.s <= z.s && z.e <= s.e))
      out.push(sp(r.text.slice(at, z.s)), el('mark', { className: 'ism', title: ismAbout(z), textContent: sp(r.text.slice(z.s, z.e)) })), at = z.e
    return [...out, sp(r.text.slice(at, s.e))]
  }
  body.replaceChildren(el('p', { className: 'hint', textContent: 'The PDF\'s AI-isms (×: how far each moves the odds that AI wrote ' +
    'its sentence), and how AI-like each sentence reads by them, measured against human writing: what a reviewer might flag. ' +
    'The overlay (Settings) shows both as you write.' }),
  go, status, ...!r ? [] : [
    el('div', { className: 'ai-bands' }, ...BANDS.map(([lo, name], i) => {
      const n = all.filter(s => s.p >= lo && (i === 0 || s.p < BANDS[i - 1][0])).length
      return el('div', {}, lo ? chip(lo + 0.01) : el('span', { className: 'ai-chip', textContent: '·' }), ` ${n} ${name}`)
    })),
    el('p', { className: 'cfile', textContent: r.error ? `${r.file}: ${r.error}`
      : `${r.file}: AI-likeness ${Math.round(100 * aiPct(r.a.tail))}% as a whole; ${isms.length} AI-ism${isms.length === 1 ? '' : 's'}. ` +
        aiWhole(r.a.whole) }),
    ...(r.a?.whole?.parts?.length > 1 ? r.a.whole.parts : []).map((w, i, P) => { // the detector's reading, passage by passage
      const s = all.find(x => x.s >= w.s)
      return row(s, chip(aiPct(w.tail)), [`${r.a.whole.detector}, passage ${i + 1} of ${P.length}: ${s?.text.slice(0, 60) ?? ''}…`]) }),
    ...phrases.sort((a, b) => b.x - a.x || b.g.length - a.g.length).slice(0, 30).map(({ g, x, s }) =>
      row(s, el('span', { className: 'ai-chip ism', title: ismAbout(g[0]), textContent: odds(x) }),
        [flat(r.text.slice(g[0].s, g[0].e))], g.length > 1 ? `${g.length} times · ` : '')),
    ...all.filter(s => s.p >= 0.1).sort((a, b) => b.p - a.p).slice(0, 30).map(s => row(s, chip(s.p), marked(s))),
    all.length && !all.some(s => s.p >= 0.1) ? el('p', { className: 'empty', textContent: 'Every sentence reads as typical of human writing.' }) : '',
  ])
}

// Cite: papers for the selection, alone or steered by the file's topic; the
// citation goes after it
export function cite(alone) {
  const s = view?.state.selection.main, sel = s && !s.empty && view.state.sliceDoc(s.from, s.to)
  const typ = path?.endsWith('.typ'), text = t => typ ? prose(t).text : t
  citeCtx = { files, view: () => view, current: () => path, file: path, at: sel ? s.to : undefined,
    query: sel ? text(sel) : '', context: sel && !alone ? text(view.state.doc.toString()) : '' }
  openSidebar('cite')
}
// a reference already in the bibliography, found by any of its words
export function citeFromBib() {
  if (!view || !path?.endsWith('.typ')) return toast('open the .typ file to cite in, and select where')
  const s = view.state.selection.main, entries = parseBib(files.get(bibOf(files))?.toString() || '')
  if (!entries.length) return toast(`no references in ${esc(bibOf(files))} yet: find papers instead`)
  choose(entries.map(e => ({ label: `${e.fields.title || e.key} · ${(e.fields.author || '').split(/,| and /)[0]} ${
    e.fields.year || ''}`, hint: `@${e.key}`, run: () => { citeAt(view, e.key, s?.to); view.focus() } })),
  `cite from ${bibOf(files)}: a title, author, year or key`)
}
// the selection's bubble: comment, or cite, which asks how
export function citeBubble(dom) {
  const b = (i, text, small, onclick) => el('button', { onclick, onmousedown: e => e.preventDefault() },
    icon(i), el('span', {}, text, el('small', { textContent: small })))
  dom.replaceChildren(el('h4', { textContent: 'Cite the selection' }),
    b('book', 'From the bibliography…', `search ${bibOf(files)}: title, author, year, key`, citeFromBib),
    b('context', 'Find papers, in context', "the selection, steered by this file's topic", () => cite()),
    b('search', 'Find papers for this text alone', 'its words only', () => cite(true)))
  dom.classList.add('open')
}

// ---- history ----
// Ctrl-S: a commit, signed with this device's post-quantum key (unsigned if
// that fails), pushed to the git remote if there is one
export async function checkpoint(message = prompt('Checkpoint name:')) {
  if (message == null) return
  toast('saving&hellip;', true, 0)
  let signed = {}
  try {
    const { registerDeviceKey, signCheckpoint } = await import('./prov.js')
    await registerDeviceKey(api, me.id)
    const texts = [...files].filter(([p]) => editable(p)).map(([p, t]) => [p, t.toString()])
    signed = await signCheckpoint({ user: me.id, project: projName, message, files: texts })
  } catch (e) { console.warn('checkpoint will be unsigned:', e) }
  const r = await post(P('/checkpoint'), { message, ...signed }).catch(() => ({ error: 'the hub did not ' +
    'answer. Your edits are kept in this browser and reach the hub when it is back; save again then' }))
  const push = r.pushed
  toast(r.error ? `not saved: ${esc(r.error)}` : !push ? 'saved (committed; no git remote to push to)'
    : push.ok ? 'saved and pushed' : push.ok == null ? 'saved; the push is still running (slow remote)'
    : `saved, but the push failed: ${esc(push.error || '')}`, !r.error && push?.ok !== false)
  redraw('history')
}
// the hub could not commit (meta.commitError): said once, until it can again
let failed = null
meta.observe(() => {
  const e = meta.get('commitError')
  if (e && e !== failed) toast(`edits are kept, but not committed: ${esc(e)}`, false, 0)
  failed = e
})
const badge = v => !v ? '' : v.verified ? `<span class="prov ok" title="ML-DSA-65 signature by a key ` +
  `registered to ${esc(v.by ?? 'this account')}; file hashes match (key ${esc(v.keyId)})">signed by ` +
  `${esc(v.by ?? '?')} &#10003;</span>` : '<span class="prov warn" title="signature present but not verifiable">unverified</span>'
const sum = (fs, k) => fs.reduce((n, f) => n + f[k], 0)
const what = fs => !fs.length ? 'no changes' : `<span title="${esc(fs.map(f => `${f.path}  +${f.add} -${f.del}`)
  .join('\n'))}">${fs.length === 1 ? esc(fs[0].path) : fs.length + ' files'} <ins>+${sum(fs, 'add')}</ins> ` +
  `<del>&minus;${sum(fs, 'del')}</del></span>`
const commit = c => `<div class="commit${c.message.startsWith('checkpoint') ? ' checkpoint' : ''}">` +
  `<code>${esc(c.hash)}</code><span>${esc(c.message)} ${badge(c.provenance)}</span>` +
  `<div class="who">${esc([c.author, ...c.coauthors].join(', '))} &middot; ${what(c.files)}</div>` +
  `<time>${new Date(c.date).toLocaleString()}</time><span class="acts">${vs(c, c)}<button data-hash="${esc(c.hash)}">restore` +
  '</button></span></div>'
// what a commit, or a run of them, changed
const vs = (old, now) => `<button data-a="${esc(old.parent)}" data-b="${esc(now.hash)}">diff</button>`
// a run of autosaves, folded into one: who, what (each file's lines summed), when
const folded = cs => {
  const by = [...new Set(cs.flatMap(c => [c.author, ...c.coauthors]))], fs = new Map()
  for (const f of cs.flatMap(c => c.files)) { const g = fs.get(f.path) ?? { path: f.path, add: 0, del: 0 }; g.add += f.add; g.del += f.del; fs.set(f.path, g) }
  const t = d => new Date(d).toLocaleString()
  return `<details class="autos"><summary><span>${cs.length} autosaves</span><div class="who">${esc(by.join(', '))} &middot; ` +
    `${what([...fs.values()])}</div><time>${t(cs.at(-1).date)} &ndash; ${t(cs[0].date)}</time>${vs(cs.at(-1), cs[0])}</summary>${cs.map(commit).join('')}</details>`
}
let log = [], cmp = null // { a, b }: hashes, 'now', or '' (nothing)
async function renderHistory(body) {
  log = await api(P('/history'))
  if (mode !== 'history') return // another pane was opened meanwhile
  log.forEach((c, i) => c.parent = log[i + 1]?.hash ?? '')
  if (cmp) return renderCmp(body)
  const runs = [] // the log, each run of autosaves one entry
  for (const c of log) c.message.startsWith('autosave') && runs.at(-1)?.[0].message.startsWith('autosave') ? runs.at(-1).push(c) : runs.push([c])
  body.innerHTML = runs.map(r => r.length > 1 ? folded(r) : commit(r[0])).join('') ||
    '<p class="empty">No commits yet. Edits are kept at once, and committed when editing pauses.</p>'
  body.querySelectorAll('[data-hash]').forEach(b => b.onclick = () => confirm(`Restore ${b.dataset.hash}? ` +
    'Applies live for everyone; restore a later commit to go back.') && post(P('/restore/' + b.dataset.hash)))
  body.querySelectorAll('[data-b]').forEach(b => b.onclick = e => {
    e.preventDefault(); cmp = { ...b.dataset }; renderCmp(body)
  })
}
// any two versions side by side, a file at either restorable alone
const at = new Map() // hash -> its texts, which never change
const textsOf = v => v === 'now' ? snapshot() : !v ? {}
  : at.get(v) ?? at.set(v, api(P('/at/' + v))).get(v)
const put = (p, t) => t == null ? files.delete(p)
  : files.has(p) ? setText(files.get(p), t) : files.set(p, new Y.Text(t))
async function renderCmp(body) {
  const { a, b } = cmp, [A, B] = await Promise.all([a, b].map(textsOf))
  if (mode !== 'history' || cmp?.a !== a || cmp?.b !== b) return
  const name = v => v || 'nothing', ps = [...new Set([...Object.keys(A), ...Object.keys(B)])]
  const pick = (k, v) => `<select data-k="${k}">${[['now', 'now'], ...log.map(c => [c.hash,
    `${c.hash} ${c.message}`]), ['', 'nothing']].map(([h, t]) =>
    `<option value="${esc(h)}"${h === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`
  const bar = el('div', { className: 'cmp', innerHTML: '<button title="back">&larr;</button>' +
    `${pick('a', a)}<button title="swap">&rlarr;</button>${pick('b', b)}` })
  const [back, swap] = bar.querySelectorAll('button'), go = c => { cmp = c; renderCmp(body) }
  back.onclick = () => { cmp = null; redraw('history') }
  swap.onclick = () => go({ a: b, b: a })
  bar.querySelectorAll('select').forEach(s => s.onchange = () => go({ ...cmp, [s.dataset.k]: s.value }))
  const file = p => { const r = rows(A[p] ?? '', B[p] ?? ''), n = k => r.filter(x => x[2] && x[k] != null).length
    const e = el('div', { className: 'review-file', innerHTML: `<div class="review-file-head"><b>${esc(p)}</b>` +
      `<span><ins>+${n(1)}</ins> <del>&minus;${n(0)}</del>${[[a, A], [b, B]].filter(([v]) => v !== 'now')
        .map(([v, T]) => `<button data-v="${esc(v)}">${T[p] == null ? 'delete' : 'restore ' + esc(v)}</button>`)
        .join('')}</span></div><div class="review-diff">${sbs(r, 3, name(a), name(b))}</div>` +
      `<details><summary>whole file</summary><div class="review-diff">${sbs(r, null, name(a), name(b))}</div></details>` })
    e.querySelectorAll('[data-v]').forEach(x => x.onclick = () => {
      const t = (x.dataset.v === a ? A : B)[p]
      if (!confirm(`${x.textContent} ${p}? Applies live for everyone.`)) return
      put(p, t); toast(`${esc(p)} ${t == null ? 'deleted' : 'restored'}`, true)
      if (b === 'now') renderCmp(body)
    })
    return e }
  body.replaceChildren(bar, ...ps.sort().filter(p => A[p] !== B[p]).map(file))
  if (body.children.length < 2) body.append(el('p', { className: 'empty', textContent: 'No differences.' }))
}

// ---- build ----
// Recipes run in the hub's sandbox; watch reruns one when data/ or scripts/ change.
let watch = null, watching = false, watchT
const touched = (evs, re) => evs.some(e => (e.target === files ? [...e.keysChanged] : e.path.slice(0, 1))
  .some(p => re.test(p)))
files.observeDeep(evs => {
  if (!watch || !touched(evs, /^(data|scripts)\//)) return
  clearTimeout(watchT)
  watchT = setTimeout(async () => {
    if (watching) return
    watching = true; await post(P('/build/' + watch)); watching = false
    refreshDisk()
  }, 800)
})
async function renderBuild(body) {
  const [recipes, info] = await Promise.all([api(P('/recipes')), api(P('/info')).catch(() => ({}))])
  if (mode !== 'build') return
  if (recipes.error) return body.innerHTML = `<p class="empty">${esc(recipes.error)}</p><p class="empty">` +
    'The live preview does not need builds; recipes are for figures, scripts, and final PDFs.</p>'
  const tool = esc(info.tool || 'make'), pick = watch || (recipes.includes('analysis') ? 'analysis' : 'figures')
  body.innerHTML = '<div class="recipe"><label title="rerun when data/ or scripts/ change">' +
    `<input type="checkbox" id="watch-ck"${watch ? ' checked' : ''}> watch</label><select id="watch-sel">` +
    recipes.map(r => `<option${r === pick ? ' selected' : ''}>${esc(r)}</option>`).join('') + '</select></div>' +
    recipes.map(r => `<div class="recipe"><code>${tool} ${esc(r)}</code>` +
      `<button data-r="${esc(r)}">run</button></div>`).join('') + '<pre class="buildlog"></pre>'
  const log = body.querySelector('.buildlog'), ck = $('watch-ck'), sel = $('watch-sel')
  ck.onchange = sel.onchange = () => watch = ck.checked ? sel.value : null
  body.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => {
    b.disabled = true; log.textContent = `running ${b.dataset.r}...`
    const r = await post(P('/build/' + b.dataset.r))
    log.textContent = (r.ok ? '' : 'FAILED\n') + r.output
    b.disabled = false; refreshDisk()
  })
}

// ---- checklist ----
// A project with a package.yaml (the grant templates) lists every component
// its application needs: each is here or not, live, and a missing upload goes
// straight to where it belongs. (lib/package.typ expands `each:` alike.)
let parseYaml = null // yaml, loaded once a project has a package.yaml
function checklist() {
  const pkg = files.get('package.yaml')
  if (!pkg) return null
  if (!parseYaml) return import('yaml').then(m => { parseYaml = m.parse; checklistBadge() }), null
  try {
    const G = parseYaml(files.get('grant.yaml')?.toString() || '') || {}
    const key = p => p.name.split(' ').pop().toLowerCase(), here = [...files.keys(), ...disk.map(f => f.path)]
    const glob = g => new RegExp('^' + g.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$')
    return (parseYaml(pkg.toString())?.items || []).flatMap(i => i.each !== 'investigators' ? [i]
      : (G.investigators || []).map(p => ({ ...i, id: `${i.id}-${key(p)}`, name: `${i.name}: ${p.name}`,
        file: i.file.replace('{key}', key(p)) })))
      .map(i => ({ ...i, when: i.when || 'always', have: i.file && here.filter(f => glob(i.file).test(f)) }))
  } catch (e) {
    return [{ name: `package.yaml or grant.yaml does not parse: ${e.message}`, when: 'always', have: [] }]
  }
}
const NEEDED = { always: 'required', applicable: 'if applicable', jit: 'just-in-time',
  resubmission: 'resubmissions', revision: 'revisions', renewal: 'renewals' }
const upload = file => el('input', { type: 'file', accept: /\.\w+$/.exec(file)?.[0] || '', onchange: async e => {
  const r = await fetch(rawUrl(file.replace('*', 'upload')), { method: 'PUT', body: e.target.files[0] })
  r.ok ? refreshDisk() : alert(`upload failed: ${(await r.json().catch(() => ({}))).error || r.status}`)
} }).click()
const item = i => {
  const built = i.file?.startsWith('out/'), ok = i.have?.length, need = i.when === 'always'
  const acts = ok ? [el('button', { textContent: 'open', onclick: () => open(i.have[0]) })]
    : !i.file || built ? [] : [/^https?:/.test(i.from || '')
      ? el('a', { href: i.from, target: '_blank', rel: 'noopener', textContent: 'get it' }) : '',
    el('button', { textContent: 'upload', onclick: () => upload(i.file) })]
  return el('div', { className: 'check' + (ok ? ' ok' : need && i.file ? ' missing' : '') },
    el('span', { className: 'mark', textContent: !i.file ? 'form' : ok ? '✓' : need ? '✗' : '–' }),
    el('span', {}, el('b', { textContent: i.name + (i.limit ? ` (${i.limit})` : '') }),
      el('small', { textContent: `${NEEDED[i.when] || i.when} · ` +
        (!i.file ? i.from || 'an online form' : built && !ok ? 'build it: make' : i.file) })),
    el('span', { className: 'act' }, ...acts))
}
function renderChecklist(body) {
  body.replaceChildren(el('p', { className: 'hint', textContent: 'Everything the application needs ' +
    '(package.yaml). Build "all" for what is made here, "full" for the whole application in one PDF.' }),
  ...(checklist() || []).map(item))
}
// the rail's count: required components that are here, of all required
export function checklistBadge() {
  const items = checklist(), b = $('rail').querySelector('[data-pane=checklist]')
  if (b.hidden = !items) return
  const need = items.filter(i => i.when === 'always' && i.file), have = need.filter(i => i.have?.length).length
  b.querySelector('.badge').textContent = `${have}/${need.length}`
  b.title = `Checklist: ${have} of the ${need.length} required parts are here`
  redraw('checklist')
}

// ---- template ----
// Switching (R21 to R03, a report to a grant) merges the new template in.
async function renderTemplate(body) {
  const t = await api(P('/template'))
  if (mode !== 'template') return
  const pick = (id, opts, v, none) => `<select id="${id}">${none ? `<option value="">${none}</option>` : ''}` +
    opts.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('') + '</select>'
  const now = !t.template ? 'has no template' : `${t.recorded ? 'uses' : 'looks like it came from'} ` +
    `<b>${esc(t.template)}</b>${t.brand ? ` with <b>${esc(t.brand)}</b> branding` : ''}`
  body.innerHTML = `<p class="hint">This project ${now}. Switching merges the new template into it: what the
    template changes lands, what you wrote stays; where both changed a file, yours stays and the template's
    is put beside it.</p><div class="cite-bar">${pick('tpl-to', t.templates, t.template)}
    ${pick('tpl-brand', t.brands, t.brand, 'no branding')}<button id="tpl-go">switch</button></div>
    <div id="tpl-out"></div>`
  $('tpl-go').onclick = async e => {
    const to = $('tpl-to').value, brand = $('tpl-brand').value || null
    if (!confirm(`Switch this project to ${to}${brand ? ' + ' + brand : ''}? It is committed as a checkpoint, ` +
      'so it can be undone from History.')) return
    e.target.disabled = true
    const r = await post(P('/template'), { template: to, brand })
    if (r.error) { e.target.disabled = false; return alert(r.error) }
    const list = (title, xs) => !xs.length ? '' : `<p><b>${title}</b> ` + xs.map(x => Array.isArray(x)
      ? `${esc(x[0])} (the template's: ${esc(x[1])})` : esc(x)).join(', ') + '</p>'
    $('tpl-out').innerHTML = list('Added:', r.added) + list('Updated (you had not changed them):', r.updated) +
      list('Merged with your changes:', r.merged) +
      list('Where you and the template both changed the same lines, yours was kept:',
        r.kept.map(([f, n]) => `${f} (${n} place${n > 1 ? 's' : ''}; check it)`)) +
      list('Kept yours, the template\'s beside it:', r.beside) +
      list('Removed (old template files you had not changed):', r.removed) +
      (r.beside.length ? `<p class="hint">To move your writing into the new structure, ask an agent member in
        the Discussion, e.g. "@claude move the text of ${esc(r.beside[0][0])} into the sections of
        ${esc(r.beside[0][1])}".</p>` : '')
    refreshDisk()
  }
}

// ---- while you were away ----
// Back online after others edited, each file they changed, to keep or revert.
// (The CRDT has merged it all already: this is awareness, and one-click undo.)
let away = false, review = null
const snapshot = () => Object.fromEntries([...files].map(([p, t]) => [p, t.toString()]))
const toReview = before => setTimeout(() => { // once the remote updates have settled
  const now = snapshot(), changed = [...new Set([...Object.keys(before), ...Object.keys(now)])]
    .map(p => ({ path: p, before: before[p] ?? '', after: now[p] ?? '' })).filter(c => c.before !== c.after)
  if (!changed.length) return
  review = changed; $('status').dataset.review = '1'
  openSidebar('review')
}, 1200)
local.whenSynced.then(() => provider.on('status', ({ status }) => {
  if (status === 'disconnected') away = true
  // 'connected' comes before the sync applies: this is my offline version, my edits in it
  if (status !== 'connected' || !away) return
  away = false; toReview(snapshot())
}))
// an offline copy the hub refused (doc.js): its text against the hub's
const kept = sessionStorage[AWAY] && JSON.parse(sessionStorage[AWAY])
if (kept) provider.on('synced', function was() { provider.off('synced', was); delete sessionStorage[AWAY]; toReview(kept) })
// side by side: [mine, now, changed, line numbers]; a blank side is a gap
const rows = (a, b) => {
  const A = a.split('\n'), B = b.split('\n'), r = [], n = [0, 0] // past 1000 edits, as a whole
  const cs = diffArrays(A, B, { maxEditLength: 1000 }) ?? [{ removed: true, value: A }, { added: true, value: B }]
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i]
    if (!c.added && !c.removed) { c.value.forEach(l => r.push([l, l, 0, ++n[0], ++n[1]])); continue }
    const o = c.removed ? c.value : [], m = c.added ? c.value : cs[i + 1]?.added ? cs[++i].value : []
    for (let j = 0; j < Math.max(o.length, m.length); j++)
      r.push([o[j], m[j], 1, o[j] != null && ++n[0], m[j] != null && ++n[1]])
  }
  return r
}
const row = ([o, n, ch, i, j]) => { // the words that changed, marked within the line
  const w = ch && o != null && n != null ? diffWordsWithSpace(o, n) : [{ value: o ?? n }]
  const half = (t, k, skip, mark, tag) => t == null ? '<div class="dl gap"></div>' :
    `<div class="dl ${ch ? tag : 'same'}" data-n="${k}">${w.filter(p => !p[skip]).map(p =>
      p[mark] ? `<${tag}>${esc(p.value)}</${tag}>` : esc(p.value)).join('') || '&nbsp;'}</div>`
  return half(o, i, 'added', 'removed', 'del') + half(n, j, 'removed', 'added', 'ins')
}
// the changes, k lines around each (all of it without k)
const sbs = (r, k, a = 'yours, offline', b = 'now') => { let last = -1
  return `<div class="sbs"><div class="dh">${esc(a)}</div><div class="dh">${esc(b)}</div>` + r.map((x, i) => {
    if (k != null && !r.slice(Math.max(0, i - k), i + k + 1).some(y => y[2])) return ''
    const s = i > last + 1 ? '<div class="dsep">\u22EF</div>' : ''; last = i
    return s + row(x)
  }).join('') + '</div>' }
function renderReview(body) {
  if (!review?.length) return body.innerHTML = '<p class="empty">No changes to review. This appears after ' +
    'reconnecting if others edited while you were offline.</p>'
  const done = p => { review = review.filter(r => r.path !== p)
    if (!review.length) $('status').dataset.review = ''
    renderReview(body) }
  body.replaceChildren(el('p', { className: 'review-head', textContent: 'While you were away, ' +
    `${review.length} file(s) changed. Keep what others did, or revert to your offline version.` }),
  ...review.map(({ path: p, before, after }) => { let r
    const e = el('div', { className: 'review-file', innerHTML: `<div class="review-file-head"><b>${esc(p)}</b>` +
      '<span><button>keep theirs</button><button class="revert">revert to mine</button></span></div>' +
      `<div class="review-diff">${sbs(r = rows(before, after), 2)}</div>` +
      `<details><summary>whole file</summary><div class="review-diff">${sbs(r)}</div></details>` })
    const [keep, revert] = e.querySelectorAll('button')
    keep.onclick = () => { if (files.has(p)) openFile(p); done(p) }
    revert.onclick = () => {
      const t = files.get(p)
      t ? setText(t, before) : before && files.set(p, new Y.Text(before))
      done(p)
    }
    return e
  }), el('button', { className: 'go', textContent: 'keep all', onclick: () => {
    review = null; $('status').dataset.review = ''; openSidebar('comments')
  } }))
}
