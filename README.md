<h1><picture><source media="(prefers-color-scheme: dark)" srcset="client/src/logo/lockup-dark.svg">
<img alt="tydig" src="client/src/logo/lockup-light.svg" height="72"></picture></h1>

**Ty**pst, **d**ecentralized collaboration with **i**roh, saved in **g**it.

```sh
just
```

Needs [podman](https://podman.io). Prints a link: collaborators open it in
any browser, nothing to install. After `just publish`, plain `cxn.pub` opens
this hub; Settings › Share › new code gives three words to say ("cxn.pub, code
tidy ruby otter") that let someone make an account and join the project.
[Docs](https://cxn.pub/docs/). On NixOS, instead: `inputs.tydig.url =
"github:cab-ucf/tydig";` and `tydig.nixosModules.default` among the modules.

```typst
#let R = json("build/results.json")
The water was #if R.T1 > R.T2 [cooling] else [heating].
```

- Papers as pre-registered reports: the build computes every number.
- Live preview, multi-cursor editing, comments, offline edits that merge.
- Every project a git repo; post-quantum signed checkpoints.
- Grant templates; journal and poster templates from Typst Universe.
- Citations checked at the source, Word export.
- Spreadsheets (.xlsx) edited in place with IronCalc, live for everyone;
  Typst reads their values (lib/xlsx.typ), so the PDF follows each edit.
- Agents over MCP, ghost text, a surprise overlay.
- [chatir](https://github.com/cablab-ucf/chatir), linked, never mirrored: a
  project names its channel, and your @mentions reach your phone there.

| where | what |
|---|---|
| `server/` | the hub, a module per feature; `index.mjs` wires them |
| `link/` | the hub's iroh end (Rust): what a link carries |
| `client/` | the editor |
| `templates/` | new projects: report, NIH, NSF, branding |
| `sandbox/` | the build image |
| `scope/` | the surprise engine (Perplexiscope) |
| `test/` | `just test` |
| `app/` | the app: a window for hubs, nothing more |

## App

Optional: a browser does the same. It asks for a hub (its address, its link,
or "cxn.pub, code tidy ruby otter"), remembers it, and opens exactly the page
a browser would; `tydig://<any of those>` links open it too. Links off the hub
open in the browser; downloads go to Downloads. Out of sight a while, the
page (here or in a browser) drops its connections; @mentions reach phones
through chatir. Builds: `app.yml`, or in `app/` (cargo install tauri-cli):

```sh
cargo run                                   # try it (Linux: libwebkit2gtk-4.1-dev)
cargo tauri build                           # this desktop's installers
cargo tauri android init && cargo tauri android build   # phones; ios alike
```

GPL-3.0-or-later.
