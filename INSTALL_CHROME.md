# Installing IntelliCite in Google Chrome

> Chrome / Edge / Brave install guide for the IntelliCite prototype (v0.3.0).
> Tested on Chrome 121+ (Manifest V3 required, which Chrome enforces).

The same `manifest.json` that loads in Firefox also loads in Chrome —
**no manifest swapping or file renaming needed**. Chrome uses the
`background.service_worker` field and ignores Firefox's
`background.scripts` (and `browser_specific_settings.gecko`). The
`browser.*` API calls in the JS files are polyfilled at the top of each
file:

```js
if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  self.browser = chrome;
}
```

So the same source code runs in both browsers without modification.

---

## Option A — Load from unpacked folder (recommended)

1. **Download or unzip** the `intellicite-extension/` folder to somewhere
   stable on your machine (e.g. `~/projects/intellicite-extension/`).
   Chrome will point at this folder, so don't delete or move it.

2. **Open Chrome** and navigate to:

   ```
   chrome://extensions
   ```

   (Paste that into the URL bar and press Enter.)

3. In the top-right corner of the Extensions page, toggle **"Developer
   mode"** to ON. You'll see three new buttons appear in the top-left:
   "Load unpacked", "Pack extension", "Update".

4. Click **"Load unpacked"**.

5. In the folder picker, navigate to and select the entire
   `intellicite-extension/` folder (the one containing `manifest.json`).
   Click **Select Folder**.

6. You should see **"IntelliCite — AI Source Finder &amp; Citer 0.2.1"**
   appear in your extensions list. The IntelliCite icon (orange-and-cream
   "IC" badge) appears in your Chrome toolbar.

7. **Pin the icon** for easy access:
   - Click the puzzle-piece icon in the Chrome toolbar (Extensions).
   - Find "IntelliCite" in the list.
   - Click the pin icon next to it → the icon gets pinned to your
     toolbar.

8. **Done.** Open any Google Doc to test:
   - `https://docs.google.com/document/u/0/`
   - Open or create a doc.
   - Within ~1 second the IntelliCite sidebar slides in from the right.

---

## Option B — Install from ZIP

If you received the extension as a `.zip` file:

1. **Unzip** it to a stable location.
   - macOS: double-click the ZIP, then move the extracted folder to
     e.g. `~/projects/`.
   - Windows: right-click → Extract All → pick a folder.
   - Linux: `unzip intellicite-extension.zip -d ~/projects/`

2. Follow **Option A** starting from step 2, pointing Chrome at the
   unzipped `intellicite-extension/` folder.

> **Do not load the extension directly from inside the ZIP.** Chrome
> can't read manifest files inside archives — you must extract first.

---

## Using the extension

See **[INSTALL_FIREFOX.md](./INSTALL_FIREFOX.md)** for the full usage
walkthrough — the UI works identically in Chrome and Firefox.

**Short version:**

1. Open a Google Doc.
2. Highlight a sentence that needs a source. Within ~200ms the
   "Currently Selected" panel auto-populates via the 4-layer bridge
   (window selection → docs iframe → ARIA regions → clipboard sync).
3. If auto-capture doesn't fire, click the **sync icon** (circular
   arrows) in the sidebar header, or press `Ctrl+C` in the doc (the
   sidebar's `copy` event listener captures it automatically).
4. Pick a citation style (APA / MLA / Chicago).
5. Click **Find Source**. The sidebar queries the IntelliCite AI
   backend first (Gemini planning + PDF RAG); if unreachable, it runs
   the three-database standalone pipeline (Semantic Scholar + Crossref
   + OpenAlex) with the on-device alignment engine — or your own BYOK
   model if configured.
6. Each result card has a **Match N%** chip, a "Why it matches" line,
   a quote labelled by origin (*AI-Selected Quote · your key* /
   *Best-Matching Abstract Sentence* / *Notebook Excerpt*), a
   **Verified** / **Unverified** badge (DOI resolved through Crossref
   or not), and three buttons: **Insert citation**, **Copy citation**,
   **Open DOI ↗**.
7. Click **Insert citation** — the sidebar dispatches a synthetic
   `paste` event into the Google Docs iframe, actually inserting the
   citation into your doc (not just copying to clipboard).

---

## Chrome-specific notes

### Manifest V3 service worker lifecycle

Chrome MV3 uses an ephemeral service worker for the background script.
If the worker has been idle for ~30 seconds, Chrome may shut it down
and restart it on the next event. You might see this in
`chrome://extensions` → "Inspect views: service worker". This is
normal and harmless — the worker is stateless except for in-flight
search requests, which complete before teardown.

To inspect the background script's console output:
1. Open `chrome://extensions`.
2. Find "IntelliCite".
3. Click "Inspect views: service worker".
4. A DevTools window opens for the background script.

### Unified manifest fields Chrome uses

```json
{
  "manifest_version": 3,
  "background": {
    "service_worker": "background/service-worker.js"   ← Chrome uses this
  },
  "action": { ... },                                    ← Chrome uses this (not browser_action)
  "permissions": ["activeTab", "storage", "clipboardRead", "clipboardWrite", "contextMenus", "scripting"],
  "host_permissions": ["https://docs.google.com/*", "https://api.crossref.org/*", ...]
}
```

Chrome ignores Firefox's `background.scripts` and
`browser_specific_settings.gecko` — they're harmless no-ops in Chrome.

### `clipboardRead` permission

Chrome requires the `clipboardRead` permission for
`navigator.clipboard.readText()` calls. The manifest includes it. The
first time the sidebar tries to sync a canvas highlight via the
clipboard bridge, Chrome may show a permission prompt — accept it.
This only fires when the user clicks the sync icon (a user gesture),
not on auto-detection.

### Host permissions

The manifest's `host_permissions` include:
- `https://docs.google.com/*` — content script injection target
- `https://api.crossref.org/*` — DOI verification + scholarly search
- `https://api.semanticscholar.org/*` — scholarly search + abstract backfill
- `https://api.openalex.org/*` — scholarly search + abstract backfill
- `https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app/*` —
  the IntelliCite AI backend (Gemini planning + PDF RAG). Used unless
  the backend is unreachable (then falls back to the standalone
  pipeline).
- Common BYOK endpoints (OpenAI, OpenRouter, Groq, DeepSeek, Together,
  Mistral, local Ollama / LM Studio) — only used when BYOK is enabled

Chrome may show a permission prompt the first time each domain is
accessed; accept them. The extension itself can't bypass that.

### Right-click context menu

The right-click **"Find Source with IntelliCite"** entry appears
whenever you have a text selection in a Google Doc. Chrome's
`info.selectionText` is usually populated correctly from the Google
Docs canvas — if it is, the claim drops into the paste box and the
search runs immediately. If it isn't, fall back to the
highlight + `Ctrl+C` + sync icon flow.

---

## Troubleshooting

### The extension didn't load — "Manifest is not valid JSON"

- Make sure you're loading the `intellicite-extension/` folder itself,
  not its parent folder.
- Open `manifest.json` in a text editor — it should start with `{` and
  end with `}`, with no extra characters. If you copied it from a chat
  or download, sometimes invisible characters get prepended.

### The extension didn't load — "Manifest version 2 is not supported"

You're loading an older version of the extension. Chrome dropped MV2
support in June 2024. The v0.3.0 manifest uses MV3 — make sure you have
the latest `manifest.json` from the v0.3.0 ZIP.

### The sidebar doesn't appear in Google Docs

- Confirm you're on `https://docs.google.com/document/d/…` (the actual
  doc editor URL), not the docs list or Google Drive.
- Check that the extension is enabled: open `chrome://extensions` and
  look for "IntelliCite" with the toggle in the ON position.
- Reload the docs page (`Ctrl+R` / `Cmd+R`). Content scripts run on
  `document_idle`; a slow docs load can race the injection.
- Open Chrome DevTools (`F12`) on the docs tab and look in the Console
  for `[IntelliCite] sidebar injected into …`. If you don't see it,
  the content script didn't run — try removing and re-loading the
  extension.

### The "Currently Selected" panel stays at "Ready to capture"

The 4-layer bridge didn't fire. Try in order:
1. **Click the sync icon** (circular arrows) in the sidebar header.
   The click is a user gesture — it triggers
   `tryDocsClipboardSync()` which focuses the docs iframe, calls
   `execCommand('copy')`, and reads `navigator.clipboard.readText()`.
2. **Press `Ctrl+C`** (`Cmd+C` on Mac) in the doc after highlighting.
   The `copy` event listener captures `clipboardData.getData('text/plain')`
   automatically.
3. **Paste manually**: click in the "Claim to Cite" textarea and press
   `Ctrl+V`. The Find Source button will use the pasted text.

Chrome MV3's stricter content script isolation can occasionally block
the `selectionchange` event from reaching the sidebar. The mouseup /
keyup / copy event listeners are the fallback — they should fire
reliably in Chrome.

### "Find Source" doesn't do anything

- Open `chrome://extensions` → "IntelliCite" → "Inspect views: service
  worker". This opens DevTools for the background script. Check the
  Console for errors.
- Check the Network tab in the docs page's DevTools — you should see
  requests to `api.crossref.org`, `api.semanticscholar.org`, and
  possibly the IntelliCite AI backend when Find Source is clicked.
- If the requests are blocked by CORS or network policy, contact your
  network admin (the extension itself can't bypass that).
- If the IntelliCite AI backend is unreachable, the sidebar
  transparently falls back to standalone scholarly search. You'll see
  a small notice at the top of the results.

### "Insert citation" doesn't paste into the doc

- Make sure the docs editor (not the sidebar) has keyboard focus when
  you click Insert. Click somewhere in your doc text first, then
  highlight, then click Insert.
- If insertion fails, the citation is **always copied to your
  clipboard** as a safety net — just press `Ctrl+V` (`Cmd+V` on Mac) in
  the doc.

### "Test connection" in BYOK fails

- The BYOK adapter probes `/models` first. If that returns a non-200,
  it falls back to `/chat/completions` with a tiny `OK` prompt. Both
  must fail for the test to report failure.
- Check your Base URL — it must start with `https://` (or `http://`
  for local servers like Ollama). Make sure it includes the `/v1`
  suffix if your provider requires it.
- Check your API key and model ID.

### Removing the extension

1. Open `chrome://extensions`.
2. Find "IntelliCite" in the list.
3. Click **Remove**.
4. Confirm.
5. Done. The sidebar disappears from all open docs.google.com tabs on
   next page load.

---

## Verifying the extension is safe

If you (or a peer reviewer) want to audit the code before loading:

- **Total source**: ~2,800 lines of JavaScript + ~700 lines of CSS.
- **No external dependencies**: citation formatting is a tiny inline
  library in `lib/citation-formatter.js`. No bundling, no minification.
- **Network permissions** (in `manifest.json` `host_permissions`):
  - `https://docs.google.com/*` — content script injection target
  - `https://api.crossref.org/*` — DOI verification + scholarly search
  - `https://api.semanticscholar.org/*` — scholarly search
  - `https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app/*` —
    the IntelliCite AI backend (Gemini planning + PDF RAG)
  - Your configured BYOK endpoint (if BYOK is enabled)
- **No `eval`, no remote code, no `<script src="https://…">`** anywhere
  in the source. The Google Fonts `<link>` is injected for Material You
  typography but is non-executable CSS.
- **Shadow DOM isolation**: the sidebar's CSS lives inside a Shadow DOM
  root, so it cannot leak into or be overridden by Google Docs' own
  styles. This is why the Material You spacing/padding/radii stay
  pixel-perfect even on Docs' heavily-styled pages.

To verify the network calls the extension actually makes, open the
Chrome DevTools Network tab on a docs.google.com tab and watch what
happens when you click Find Source. You should see requests to the
Crossref, Semantic Scholar, and (if reachable) the IntelliCite AI
backend domains, plus your BYOK endpoint if BYOK is enabled. Nothing
else.

---

## Cross-browser compatibility

This extension works in **both Chrome 121+ and Firefox 121+** from the
exact same folder. To install in Firefox, see
**[INSTALL_FIREFOX.md](./INSTALL_FIREFOX.md)** — the process is nearly
identical (`about:debugging` instead of `chrome://extensions`, and
"Load Temporary Add-on…" instead of "Load unpacked").
