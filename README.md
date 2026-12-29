# AI Connect Release Smoke Kit

A release checklist catalog with an AI Connect chat on top, plus the
Playwright suite that keeps both honest.

- Demo: https://thalesinacioo.github.io/aiconnect-release-smoke-kit/
- Repository: https://github.com/thalesinacioo/aiconnect-release-smoke-kit
- CI: https://github.com/thalesinacioo/aiconnect-release-smoke-kit/actions

![Release Readiness page with the checklist catalog and the chat](docs/demo.png)

## What it is

Release Readiness is a static page that lists 14 release checks across six
areas: smoke, regression, mobile, accessibility, failures, and i18n. Each
check states the risk it covers, when to run it, the steps, and the evidence
to keep.

Next to the catalog sits a chat built with
[AI Connect](https://github.com/tensorpass/aiconnect) Web Components. The
chat does not answer from thin air: it calls a local tool,
`search_release_checks`, which searches the same catalog the page renders,
and the system prompt limits recommendations to checks the tool returned,
each named with its risk.

Answers run on the visitor's own AI account through AI Connect. The site
holds no provider key and pays nothing per answer. The catalog search runs
locally in the page, so there is no backend and no MCP server to host.

## Run it locally

Requirements: Node.js 22 or newer.

```bash
npm install
npm run serve
```

Then open http://127.0.0.1:4173/ . The site key in `config.js` also works
on `http://localhost` and `http://127.0.0.1`, so the local page behaves
like the published demo.

## Site key

`config.js` carries the TensorPass site key created for the domain
`thalesinacioo.github.io`:

```js
window.SITE_KEY = 'tpk_...';
```

The key is public by design: it belongs in the page code and grants no
access by itself. With a key, visitors without a wallet get free answers
and the sign-in with TensorPass option. The key also works on
`http://localhost` and `http://127.0.0.1` for development.

## Tests

```bash
npx playwright install chromium
npm test
```

The suite runs the real AI Connect element. The page loads it from the CDN;
in tests, route interception serves the same published bundle from the
pinned `@tensorpass/aiconnect-elements` devDependency, so runs stay
deterministic and do not depend on CDN reachability. Only the wallet is
a stand-in: `tests/helpers/wallet.ts` implements the documented
`window.aiwallet` protocol (`status`, `connect`, `chat`, `start` and `text`
stream events, `ChatResponse` results, failure codes), so tests are
deterministic, need no provider account, and cost nothing.

| Area | What is covered |
| --- | --- |
| Catalog | Page loads, 14 cards render, chat element upgrades, no page errors, no unexpected console errors |
| Filter | Area filter narrows the catalog, count updates, reset restores all |
| Tool contract | `listTools` schema, filtered `callTool` results, unknown tool rejects with a clear error |
| Chat flow | Question sends, tool call runs against the real catalog, streamed answer names real checks |
| Stop | Stop interrupts a held stream and the question box is usable again |
| Failure | A `wallet_locked` failure shows a readable message, never the raw error or code |
| Keyboard | Enter sends, typing after the answer lands in the question box |
| Mobile | 375px viewport has no horizontal overflow and the chat still answers |

CI runs the same suite in Chromium on every push and pull request, and
uploads the HTML report and traces when a run fails.

## Architecture decisions

- **No build step.** Plain HTML, CSS, and JavaScript. The page a visitor
  loads is the page in this repository, which keeps review and hosting
  trivial.
- **Web Components over React.** One script tag and one element. The
  catalog does not need a framework, and the module brings its own styles
  inside a shadow root, themed through the `--aic-*` tokens in
  `styles.css`.
- **Local tool instead of an MCP server.** The catalog is small and static,
  so the `tools` property serves it directly. No server to deploy, secure,
  or pay for. If the catalog ever needs live data, the same tool shape
  moves behind an MCP endpoint without changing the chat.
- **One source of truth.** `checks.js` holds the catalog, the search, and
  the tool. The page renders from it, the chat searches it, and the tests
  assert against it, so the three cannot drift apart.
- **Stand-in wallet in tests.** The element under test is real; only the
  account side is scripted. That keeps the failure, stop, and tool-loop
  paths testable on every commit.

## Known limitations

- The stand-in wallet scripts one tool call and one answer. It proves the
  protocol loop and the rendering, not model judgment. Live answer quality
  depends on the visitor's account and model.
- The elements script loads from jsDelivr on the `0.1` range, so patch
  releases arrive without a commit here. That is convenient for a demo and
  worth pinning before any production use.
- The catalog is hand-written sample content for release work, not a
  standard. Treat it as a starting point and adapt the checks to your
  product and risk profile.
- Tests run in Chromium only. The page uses standard HTML, CSS, and custom
  elements, but Firefox and WebKit runs are not part of CI yet.

## Publish the demo

The repository ships a GitHub Pages workflow
(`.github/workflows/pages.yml`). To publish:

1. Push to `main`.
2. In the repository settings, set Pages to build from GitHub Actions.
3. The site key in `config.js` is already set for this domain.

The demo then serves at
https://thalesinacioo.github.io/aiconnect-release-smoke-kit/ and CI keeps
running on standard runners, free for a public repository.

## Project layout

```text
index.html                 Page structure and chat element
styles.css                 Layout, cards, focus states, module tokens
config.js                  TensorPass site key for the published domain
checks.js                  Catalog data, search, and the local tool
app.js                     Rendering, filter wiring, script loading
scripts/serve.mjs          Dependency-free static server
tests/                     Playwright suite
tests/helpers/wallet.ts    Stand-in wallet speaking the real protocol
.github/workflows/ci.yml   Test suite on push and pull request
.github/workflows/pages.yml  Demo deploy to GitHub Pages
```
