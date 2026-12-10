// An .xlsx, in IronCalc: edited here, saved back as xlsx a moment after each
// edit, and each edit sent live to whoever else has it open (the hub relays).
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { init, IronCalc, Model, darkThemeVariables } from '@ironcalc/workbook'
import '@ironcalc/workbook/style.css'
import { unzipSync, zipSync } from 'fflate'
import { provider } from './doc.js'
import { el, esc, rawUrl, theme, toast } from './util.js'

const ready = init()
// read as Excel reads it: openpyxl's empty styled cell, <c t="n"></c>, is
// blank (IronCalc: 0); a format's " ""$" is " " then "$" (IronCalc: a quote)
const fix = { 'xl/styles.xml': x => x.replace(/formatCode="[^"]*"/g, f => f.replaceAll('&quot;&quot;', '')) }
const excel = b => {
  const z = unzipSync(b), d = new TextDecoder(), e = new TextEncoder()
  for (const k in z) {
    const f = fix[k] ?? (/^xl\/worksheets\/[^/]+\.xml$/.test(k) &&
      (x => x.replace(/(<c [^>]*?) t="n"([^>]*)><\/c>/g, '$1$2/>')))
    if (f) z[k] = e.encode(f(d.decode(z[k])))
  }
  return zipSync(z)
}
const b64 = u => btoa(Array.from(u, c => String.fromCharCode(c)).join(''))
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export async function sheet(p, bytes) {
  await ready
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const m = Model.fromXlsx(excel(new Uint8Array(bytes)), p, 'en', tz, 'en')
  m.evaluate() // a workbook openpyxl wrote holds no values
  const dom = el('div', { className: 'sheet' }), root = createRoot(dom)
  root.render(createElement(IronCalc, { model: m, rootContainer: dom,
    themeVariables: theme() === 'light' ? undefined : darkThemeVariables }))
  const save = async () => {
    t = null
    const r = await fetch(rawUrl(p), { method: 'PUT', body: m.toXlsx() }).catch(() => null)
    if (!r?.ok) toast(`${esc(p)} not saved: ${r ? r.status : 'the hub did not answer'}`, false)
  }
  const got = ({ payload }) => {
    try { var x = JSON.parse(payload) } catch { return }
    if (x.sheet !== p) return
    m.applyExternalDiffs(unb64(x.d))
    dispatchEvent(new Event('resize')) // IronCalc redraws on that, and on nothing from outside
  }
  provider.on('stateless', got)
  let t = null
  const flush = () => { // an empty queue is one byte
    const d = m.flushSendQueue()
    if (d.length < 2) return
    provider.sendStateless(JSON.stringify({ sheet: p, d: b64(d) }))
    clearTimeout(t); t = setTimeout(save, 1500)
  }, tick = setInterval(flush, 250)
  return { dom, close: () => {
    clearInterval(tick); flush(); provider.off('stateless', got)
    if (t) { clearTimeout(t); save() }
    root.unmount()
  } }
}
