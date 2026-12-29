---
description: ran the local server (token, events, reconnect) and React + Tailwind panels bundled by rolldown sharing the page's React, in Chromium and WebKit — read before building `ista dev`'s server, the page's transport or the panel loader
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, spike]
---

# Spike 2: the local server and panels

Scratch: `/private/tmp/claude-501/s/135030569812/scratchpad/spike-2/` (`app/` the server, page and
tests; `project/` a user's project with no React installed; `size/`; `opt/`). The session is fake.
Ran in Chromium 148 and WebKit 26.4. **Firefox was not checked:** the browser hung at launch.

## 1. Verdict per question

1. **Server and token: held, scheme chosen.** Put the token in the **path**:
   `http://127.0.0.1:<port>/<token>/`, every page URL relative. A cookie works too, but the browser
   sends it to every other server on 127.0.0.1 (seen in Chromium). No token: 401. Another origin,
   another `Host`: 403.
2. **Reconnecting: must change.** The browser's own `EventSource` is enough: same session resumes
   with no gap or repeat, a new one starts over. But §8's "token made for that run" contradicts
   §3's "the page starts over": with a new token the old page gets 401 and never learns the new
   session id. Either keep the token across restarts, or the page says "restarted, open the new
   address". Also, a sixth open tab hangs.
3. **Panels sharing React: held.** Import map with externals: simplest and robust. Tailwind must be
   **one stylesheet for the page and all panels**; a sheet per panel breaks the page. A panel takes
   about 60 ms cold (bundler load included), 6–7 ms warm.
4. **Ahead of time: held.** The same file, unchanged, works two ways. For the web, prefer one build
   graph, where React is shared with no import map.
5. **Cost: +18.2 MB and 5 packages** on 36.3 MB and 21 packages (macOS arm64). Optional is workable,
   as an optional peer dependency.
6. **A throwing panel: held.** The page stays alive; "load it again" imports a new URL.
7. **Reuse:** nothing in `src/` serves HTTP. Details in section 7.

## 2. What was run

| Script in `app/` | Shows |
| --- | --- |
| `server/test-token.ts` | cookie scheme, request by request |
| `test-path.sh` | path scheme, by curl |
| `SCHEME=path\|cookie node browser.ts [webkit]` | everything in a browser; output in `out-<scheme>-<browser>.txt` |
| `try-bundle.ts` | what each way of sharing emits |
| `time.ts`, `scan-compare.ts` | times; the scanner against Tailwind's own |
| `build-web.ts` | web mode, both ways |
| `../size/measure.sh`, `../opt/` | install sizes; the optional dependency |

**Token** (`test-path.sh`):

```
no token /: 401      no token /events: 401      no token POST: 401      wrong token: 401
token: 200           token, Host evil.com: 403  token, Host localhost: 403
token, foreign Origin: 403                      token, old session: 409
```

- The `Host` check was shown by a forged header, not by a real rebinding in a browser.
- From a page on another port of 127.0.0.1, which was even given the token: `fetch`, a no-cors POST,
  `import()`, `<script src>`, `EventSource` and an iframe all failed.
- That page's server logged, under the cookie scheme in Chromium, `cookie: ista-dev-65487=<token>`;
  under the path scheme, nothing.

**Reconnecting** (`browser.ts`, Chromium; WebKit alike):

```
(a) connection and address lost for 1 s, process alive
before last 17 → {"session":"09059905","resumed":true},18,19,20 → last 42   no gap, no repeat: true
(b) SIGKILL, restarted on the same port with the same token
before last 42 → {"session":"09ffb8d6","resumed":false},1,2,3 → events 14, last 14
(c) restarted with another token
"error, readyState 0","error, readyState 2"     closed for good; the page still shows the old run
tabs 2–5 work, 6 and 7 HANG                     six connections per origin on HTTP/1.1
```

**A panel** (`project/hosts/database.panel.tsx`: `useState`, the page's context, and a CommonJS
library that calls `require('react')` and uses a hook):

```
importmap | paths | global, each: Database 2 | context from the page | clicks 1 on | bg oklch(0.586 …)
```

| Way | Found |
| --- | --- |
| **Import map**, shared names external | the panel stays a standard module with bare imports, so a library could ship one already bundled. Needs the map in the page's HTML |
| External, rewritten to the page's URLs (`output.paths`) | works with no map, but the bundle is tied to where the page's files are |
| A global | works, but every export name must be listed when bundling, the kit's too; largest output (8.7 KB against 4.7) |

**Tailwind:** with a second sheet made for a panel using only `hidden`, the page's own
`hidden sm:block` text disappeared: the later `.hidden` wins. With one sheet for both it stays.
The browser runtime was only measured for size (+296 KB), not run.

**A throwing panel:** `panel broke Load it again`, while the page went from event 4 to 8; after
"load it again", `clicks 0 off`. A file that does not parse shows its error in the same place;
fixed, edited and loaded again, it showed the new text and a class not used before (`mt-[13px]`).

**Web** (`build-web.ts`), both with hooks, context and styles working:

```
web-graph  (Vite, page and panels in one graph)      223,118 bytes of JS
web-static (prebuilt page, panel bundled ahead)      232,087 bytes of JS
```

## 3. What the contract must say

```ts
/** Down: GET <base>events, text/event-stream. */
// First on every connection. It has no `id:`, so the browser's last event id is unchanged.
interface Hello { readonly session: string; readonly resumed: boolean }   // event: hello
// Then each event, with `id: <session>:<n>`; n starts at 1 and has no gaps.
interface Numbered { readonly n: number; readonly kind: string }

/** Up: POST <base>commands, application/json. 204; 409 when `session` is not the running one. */
interface Sent { readonly session: string; readonly command: Command }
```

- **The session id is inside the event id.** The browser returns it as `Last-Event-ID`; the server
  resumes only if the session is its own.
- **`resumed: false` means: drop the projection and build it from what follows.** The page compares
  no ids. The same answer covers a server that no longer keeps the events asked for.
- **`?after=<session>:<n>`** means the same as `Last-Event-ID`, for a stream the page opens itself
  (a new `EventSource` cannot send the header). Ran.
- **A command names its session,** so one meant for the old run cannot reach the new one.
- **Every request, in order:** `Host` is exactly `127.0.0.1:<port>`; `Origin`, if sent, is ours;
  `Sec-Fetch-Site`, if sent, is `same-origin` or `none`, except when navigating to the page (else a
  link from another page is refused); then the token, compared in constant time.
- **Every response:** no CORS headers, `Cross-Origin-Resource-Policy: same-origin`,
  `frame-ancestors 'none'`, `Referrer-Policy: no-referrer` (the token is in the address),
  `Cache-Control: no-store`.
- **The port is fixed by default.** On another port the old page cannot reconnect.

```ts
/** What a panel shares with the page: external in its bundle, given by the page's import map. */
const shared = ['react', 'react/jsx-runtime', 'react-dom', '@istalang/playground-kit'];

interface PanelModule {
  readonly default: ComponentType<{ session: PanelSession; item?: unknown }>;
  readonly report?: (session: PanelSession) => PanelReport;
}
/** The page's one seam between modes: local imports a URL with `?v=<attempt>`, web a bundled chunk. */
type LoadPanel = (id: string, attempt: number) => Promise<PanelModule>;
```

- `page` is resolved against the host module's file.
- **Order of a load:** import the module, then load the new stylesheet, then swap, then show.
  Asking for the sheet first gave one without the panel's new classes (section 6).
- **A failed bundle is a module that throws its error,** so it reaches the panel's own place by the
  same way as any load error.
- **In the web, "load it again" only mounts again:** a bundled chunk has no new URL. Not run.

## 4. Changes the toolchain needs

No toolchain file was patched. Line counts are the spike's.

| What | Where | Lines |
| --- | --- | --- |
| Server: guard, events, commands, files | `ista dev` | ~85 |
| Panel bundling | beside it | ~35 |
| Stylesheet: `tailwindcss`'s `compile` and a split of the source | beside it, usable at build time too | ~15 |
| Page build: React's ES modules, import map, the page's class candidates | the UI workspace | ~30 |
| `rolldown` as an optional peer dependency, and its loader | `package.json`, `ista dev` | ~10 |

- **React is CommonJS, so the page's build must write out its export names** (`build-page.ts`,
  from `Object.keys(require('react'))`).
- **Use rolldown's `esmExternalRequirePlugin`** for the shared names. With plain `external`, a
  CommonJS library in a panel keeps a `__require("react")`, which a browser does not have.
- **Tailwind needs no native part.** Splitting sources on whitespace and quotes and giving every
  piece to `compile().build()` found the same 394 utilities as Tailwind's scanner, over the 141
  `.tsx` files in `examples/`. The page ships its own candidates as a list.

**Decisions for the design**

1. **Token across restarts.** I suggest keeping it, per project, in a file only the user can read;
   §8's wording then changes. The spike passed it by an environment variable; no file was built.
2. **The tab limit.** Suggested: close the stream while a tab is hidden and reopen with `?after=`.
   Only the reopening ran, not the closing on hide.

## 5. Costs measured

macOS arm64, `du` after `npm install --ignore-scripts` of the root's `dependencies` plus:

| Added | Size | Packages |
| --- | --- | --- |
| nothing | 37,120 KB | 21 |
| `rolldown` 1.2.15 | +17,816 KB | +4 |
| `tailwindcss` 4.3.5 | +860 KB | +1 |
| **both** | **+18,676 KB** | **+5** |
| both, `@tailwindcss/node` and `@tailwindcss/oxide` 4.3.5 | +41,508 KB | +29 |

- Rolldown's binary, unpacked, from the registry: macOS arm64 17.1 MB, Linux arm64 17.9, Linux x64
  19.9, Windows x64 21.7.
- React need not be installed: the page is prebuilt. A panel's author wants its types.

| Time (`time.ts`) | ms |
| --- | --- |
| Loading rolldown and tailwindcss | 48 |
| First bundle; first stylesheet | 5; 13 |
| **Cold, all of it** (three processes) | **55–66** |
| **Warm:** bundle; stylesheet | **2–4; 4–5** |

The panel is small. One with large libraries was not measured.

**Optional** (`opt/`, a fake package): npm does not install an optional peer; `optionalDependencies`
would be installed by default. The loader looks in the project first, then beside `ista`, so a
global `ista` finds the project's copy. Absent: `Panels need rolldown, which is not installed: npm
install --save-dev rolldown.` A missing platform binary is a different error (`Cannot find native
binding`) and must be shown as it is. `tailwindcss` is small enough to be a plain dependency.

## 6. Failed attempts

- **Token in the query, then a redirect that sets a `SameSite=Strict` cookie:** replaced before a
  browser test, as `Sec-Fetch-Site` and `Strict` would refuse a link from another page. The cookie
  variant that ran serves the page directly, with `Lax`.
- **Stylesheet asked for before the panel's module:** a new class had no style (`mt-[13px]` gave 0px).
- **Splitting sources on `<`, `>`, `{`, `}` and `;` too:** missed 4 utilities such as `[&>*]:flex-1`.
- **Absolute URLs in `output.paths`:** broke under the path token; relative ones work.
- **Firefox 150:** its process used a full core and never opened a page. One attempt, then stopped.

## 7. Reuse and quality notes

- **HTTP and server-sent events exist only outside `src/`:**
  `examples/hosted-app/host/server/server.ts` (hono), `website/programs/expense/host.mjs` and
  `website/programs/shop/server.mjs` (`node:http`). None numbers events or resumes. The toolchain
  does not depend on hono, and the spike did not need it.
- **`examples/hosted-app/host/browser/browser.ts` (`readEvents`) reopens a stream by hand,** because
  it reads by `fetch`. The page does not need that: `EventSource` reconnects by itself.
- **`examples/vite.config.ts`** builds React with `@vitejs/plugin-react` and `@tailwindcss/vite`: the
  model for the web build. Its `browserConfig` is what P1a already plans to share.
- **The root depends on neither** React, Tailwind nor rolldown; rolldown 1.2.15 is there only through
  `tsdown` and Vite.
- **`src/cli/hosts/host-module.ts` (`loadHostModule`)** already gives each load its own URL
  (`?instance=`), the same idea as a panel's `?v=`.
- **Not covered:** a panel importing a `.css` file, and several panels sharing one library (each
  bundle has its own copy, so a context made by that library is not shared between panels).
