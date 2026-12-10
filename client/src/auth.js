// Accounts: better-auth's client, the sign-in screen that holds the app back
// until there is a session (a cookie, so fetch and websockets carry it), and
// the account's own actions.
import { link, plain } from './link.js'
import { createAuthClient } from 'better-auth/client'
import { organizationClient } from 'better-auth/client/plugins'

// the hub's name, from its brand.css
document.title = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().slice(1, -1)

export const authClient = createAuthClient({
  baseURL: location.origin,
  plugins: [organizationClient()],
})

export async function requireUser() {
  let early = self.tydigSession // asked by early.js, while the app downloaded
  if (verify) { // the link mailed to confirm an address, which signs in too
    const { error } = await authClient.verifyEmail({ query: { token: verify } })
    history.replaceState(null, '', location.href.replace(/[?&]verify=[^&#]*/, ''))
    if (error) alert(error.message || 'That link has expired: open the app for a new one.')
    early = null
  }
  for (;;) {
    const data = await early ?? (await authClient.getSession()).data
    early = null
    if (data?.user) return me = data.user, join ? joined(me) : invite ? accepted(me) : invited(me)
    await loginScreen()
  }
}

export let me // who is signed in, once requireUser knows
export const signOut = async () => { await authClient.signOut(); location.search = '' }
export async function changeName() {
  const name = prompt('Your name, as collaborators see it:', me.name)?.trim()
  if (!name || name === me.name) return
  const { error } = await authClient.updateUser({ name })
  error ? alert(error.message) : location.reload()
}
// your @mentions, told in a chatir space of yours (server/chatir.mjs)
export async function chatirNotify() {
  const r = await fetch('/api/chatir-notify').then(r => r.json()).catch(() => ({}))
  if (!r.on) return alert('This hub runs no chatir (TYDIG_CHATIR).')
  if (r.where) return confirm(`Your @mentions go to ${r.where} in chatir. Stop?`) &&
    fetch('/api/chatir-notify', { method: 'DELETE' }).then(() => alert('Stopped.'))
  const code = prompt('Your @mentions, on your phone through chatir: in chatir, make a space just for you ' +
    '(+ › Create), then Invite people, and paste its code here:')?.trim()
  if (!code) return
  const res = await fetch('/api/chatir-notify', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }) }).then(r => r.json())
  alert(res.error || `Done: your @mentions go to ${res.where}.`)
}
export async function changePassword() {
  const currentPassword = prompt('Current password:')
  const newPassword = currentPassword && prompt('New password (8+ characters):')
  if (!newPassword) return
  const { error } = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })
  alert(error ? error.message : 'Password changed; other sessions are signed out.')
}
export async function deleteAccount() {
  if (!confirm('Delete your account? Projects you own pass to an admin, else to the longest-standing member; ' +
    'a project nobody else is in is deleted with it. This cannot be undone.')) return
  const password = prompt('Your password, to confirm:')
  if (!password) return
  const { error } = await authClient.deleteUser({ password })
  error ? alert(error.message) : location.reload()
}

// The failures people hit, said as what to do. By code: a wrong password
// reads "Invalid email or password", which is not a malformed address.
function explain(error, email) {
  const msg = error.message || 'Sign-in failed.'
  if (error.code === 'INVALID_EMAIL_OR_PASSWORD')
    return 'Wrong email or password. No account with this address yet? Use Create account.'
  if (['INVALID_EMAIL', 'VALIDATION_ERROR'].includes(error.code) && /email/i.test(msg))
    return `"${email}" isn't a valid address. It needs a dot and a suffix -- bare hosts like name@localhost ` +
      'are rejected. Try you@example.com; nothing is ever sent to it.'
  if (error.code === 'INVALID_ORIGIN' || /invalid origin/i.test(msg))
    return `The server does not trust this address (${location.origin}). Open the app at the URL the server ` +
      `was configured with, or set TYDIG_URL and TYDIG_ORIGINS to ${location.origin} and restart.`
  return msg
}

// An invite link (?invite=<id>) opens on Create account and carries its key;
// a join link (?join=<code>) carries a code, which works signed in or not.
const q = new URLSearchParams(location.search), invite = q.get('invite'), verify = q.get('verify')
let join = q.get('join')
async function joined(user) {
  // a code typed is meant; one that came inside a link is asked about first
  if (join === q.get('join') && !confirm(`Join the project this link is for, as ${user.email}? ` +
    'Its members will see your name and address.'))
    return history.replaceState(null, '', location.pathname), user
  const r = await fetch('/api/join', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: join }) }).then(r => r.json(), () => ({ error: 'the hub did not answer' }))
  if (r.error) { alert(r.error); history.replaceState(null, '', location.pathname); return user }
  location.replace(`${location.pathname}?proj=${encodeURIComponent(r.project)}${location.hash}`)
  return new Promise(() => {})
}
// an invite link opened signed in: its address's account takes it
async function accepted(user) {
  const { data, error } = await authClient.organization.acceptInvitation({ invitationId: invite })
  history.replaceState(null, '', location.href.replace(/[?&]invite=[^&#]*/, ''))
  if (error) return alert(error.message || 'This invite link is for another address, or has expired.'), user
  const slug = data?.invitation?.organizationId && (await authClient.organization.list()).data
    ?.find(o => o.id === data.invitation.organizationId)?.slug
  if (slug) location.replace(`${location.pathname}?proj=${encodeURIComponent(slug)}${location.hash}`)
  return slug ? new Promise(() => {}) : user
}
// invitations to this address, each asked about: join, decline, or later
async function invited(user) {
  let to
  const r = await fetch('/api/invites').then(r => r.json()).catch(() => ({}))
  if (r.confirm) alert(`You were invited to a project. To see it, confirm ${user.email}: ` +
    'open the link mailed to it.')
  for (const i of r.invites || []) {
    const d = document.body.appendChild(document.createElement('dialog'))
    d.innerHTML = `<h3>Invited to ${esc(i.project)}</h3><p>${esc(i.inviter || 'Its owner')}
      invited you (${esc(user.email)}); its members will see your name and address.</p>
      <form method="dialog"><button value="join" class="go">Join</button>
      <button value="no">Decline</button> <button value="">Later</button></form>`
    const a = await new Promise(ok => { d.onclose = () => ok(d.returnValue); d.showModal() })
    d.remove()
    const { error } = a && await authClient.organization[a === 'join' ? 'acceptInvitation'
      : 'rejectInvitation']({ invitationId: i.id })
    if (error) alert(error.message)
    else if (a === 'join') to ??= i.project
  }
  if (!to || q.get('proj')) return user
  location.replace(`${location.pathname}?proj=${encodeURIComponent(to)}${location.hash}`)
  return new Promise(() => {})
}
export const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const DOCS = 'docs/'
// the static site: open any hub by its link or code
const hubBox = `<form class="auth-hub"><input name="hub" required
  placeholder="a hub's link or code"><button class="go">open</button></form>`
const foot = `<p class="auth-foot"><a href="${DOCS}" target="_blank" rel="noopener">What is tydig?</a></p>`
const wire = root => { // (no inline handlers: the CSP runs none)
  root.querySelector('.auth-retry')?.addEventListener('click', () => location.reload())
  const f = root.querySelector('.auth-hub')
  if (f) f.onsubmit = e => {
    e.preventDefault()
    const v = f.hub.value.trim()
    location.hash = v.includes('#') ? v.slice(v.indexOf('#')) : '#' + v
    location.reload()
  }
}

async function loginScreen() {
  const cfg = await fetch('/api/auth-config').then(r => r.json()).catch(() => null)
  if (!cfg) { // the static site with no hub, or one that did not answer (link.js says why)
    const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'auth-gate' }))
    root.innerHTML = `<div class="auth-card"><div class="auth-brand"></div>
      <p><b>Ty</b>pst, <b>d</b>ecentralized collaboration with <b>i</b>roh, saved in <b>g</b>it:
      papers written together in the browser, computed by a hub you run.</p>
      ${plain && !link ? `<p>This site holds its hub's link in an older form: on the hub,
      <code>just publish</code> renews it.</p>` : plain ? `<p>The hub is not answering: it may
      be off or restarting. Try again in a minute.</p>
      <button class="go auth-retry">try again</button>` : `
      <p>${link ? 'That hub did not answer. Another one:' : "Open a hub with the link its owner sent you:"}</p>
      ${hubBox}`}<p class="auth-foot"><a href="${DOCS}" target="_blank" rel="noopener">Docs</a> ·
      <a href="https://github.com/cab-ucf/tydig" target="_blank" rel="noopener">run your own hub</a></p></div>`
    wire(root)
    return new Promise(() => {})
  }
  // SSO returns to the hub's own address, which a link visitor cannot hold a session for
  if (link) delete cfg.sso
  const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'auth-gate' }))
  // an origin the server does not trust can never sign in: say so first
  root.innerHTML = `<div class="auth-card"><div class="auth-brand"></div>
    ${cfg.originOk === false ? `<p class="auth-warn">This server does not trust <b>${location.origin}</b>.<br>
      Open the app at the address it was set up with, or set
      <code>TYDIG_URL</code> and <code>TYDIG_ORIGINS</code> to <b>${location.origin}</b> and restart
      (<code>just up</code>).</p>` : ''}
    ${cfg.sso ? `<button type="button" class="go auth-sso">Sign in with ${esc(cfg.sso.label)}</button>
      ${cfg.sso.only ? '' : '<div class="auth-or">or use email</div>'}` : ''}
    <div class="auth-tabs">
      <button data-tab="in" class="on">Sign in</button><button data-tab="up">Create account</button></div>
    <form id="auth-form">
      <label class="up-only" hidden>Name (shown on your comments)<input name="name" autocomplete="name"></label>
      <label>Email<input name="email" type="email" autocomplete="email" required
        placeholder="you@example.com"></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required
        minlength="8"></label>
      <label>Code, if you were given one<input name="code"
        autocomplete="off" placeholder="tidy ruby otter" value="${esc(join || '')}"></label>
      <p class="auth-err" hidden></p>
      <button type="submit" class="go auth-submit">Sign in</button>
    </form>${link && !plain ? `<div class="auth-or">or another hub</div>${hubBox}` : ''}${foot}</div>`
  wire(root)
  const form = root.querySelector('#auth-form'), err = root.querySelector('.auth-err')
  const submit = root.querySelector('.auth-submit'), tabs = root.querySelectorAll('.auth-tabs button')
  if (cfg.sso) {
    root.querySelector('.auth-sso').onclick = () =>
      authClient.signIn.social({ provider: cfg.sso.providerId, callbackURL: location.href })
    if (cfg.sso.only) form.hidden = root.querySelector('.auth-tabs').hidden = true
  }
  let up = false
  tabs.forEach(b => b.onclick = () => {
    up = b.dataset.tab === 'up'
    tabs.forEach(x => x.classList.toggle('on', x === b))
    root.querySelectorAll('.up-only').forEach(l => l.hidden = !up)
    form.name.required = up // shown on comments, so never made from the address
    submit.textContent = up ? 'Create account' : 'Sign in'
    form.password.autocomplete = up ? 'new-password' : 'current-password'
    err.hidden = true
  })
  if (invite || join) tabs[1].click()
  return new Promise(resolve => form.onsubmit = async e => {
    e.preventDefault()
    err.hidden = true; submit.disabled = true
    const body = { email: form.email.value, password: form.password.value }
    const res = !up ? await authClient.signIn.email(body) : await authClient.signUp.email({ ...body,
      name: form.name.value.trim(), fetchOptions: { headers: { ...invite && { 'x-tydig-invite': invite },
        ...form.code.value.trim() && { 'x-tydig-join': form.code.value.trim() } } } })
    submit.disabled = false
    if (res.error) { err.textContent = explain(res.error, form.email.value); err.hidden = false; return }
    if (invite) history.replaceState(null, '', location.href.replace(/[?&]invite=[^&#]*/, ''))
    if (form.code.value.trim()) join = form.code.value.trim()
    root.remove(); resolve()
  })
}
