# Installing IntelliCite in Firefox

> Firefox install guide for the IntelliCite prototype (v0.3.0).
> Requires **Firefox 121+** (for unified Manifest V3 `background.scripts`
> support alongside Chrome's `service_worker`).

The same `manifest.json` that loads in Chrome also loads in Firefox —
no manifest swapping or file renaming needed. Firefox uses the
`background.scripts` field (event-page style) and ignores Chrome's
`background.service_worker`. The `browser_specific_settings.gecko`
block tells Firefox to accept it as a temporary add-on (min version
121.0).

The extension is **not signed**, so it must be loaded as a **temporary
add-on**. Temporary add-ons persist until you restart Firefox — you'll
need to reload them after each browser restart. This is normal for
prototype development.

---

## Option A — Load from unpacked folder (recommended)

1. **Download or unzip** the `intellicite-extension/` folder to somewhere
   stable on your machine (e.g. `~/projects/intellicite-extension/`).
   You will point Firefox at this folder, so don't delete or move it.

2. **Open Firefox** and navigate to:

   ```
   about:debugging#/runtime/this-firefox
   ```

   (Paste that into the URL bar and press Enter. If Firefox warns you
   about the URL, accept it — `about:debugging` is a built-in developer
   page, not a third-party site.)

3. Click **"Load Temporary Add-on…"**.

4. In the file picker, navigate into the `intellicite-extension/` folder
   and select **`manifest.json`** (any file inside the folder works, but
   `manifest.json` is the canonical entry point).

5. You should see **"IntelliCite — AI Source Finder &amp; Citer 0.2.1"**
   appear in the list of temporary extensions, with a green **Loaded**
   badge. The IntelliCite icon (orange-and-cream "IC" badge) appears in
   your Firefox toolbar.

6. **Pin the icon** for easy access:
   - Click the puzzle-piece icon in the Firefox toolbar (Extensions).
   - Find "IntelliCite" in the list.
   - Click the gear / pin icon next to it → **Pin to Toolbar**.

7. **Done.** Open any Google Doc to test:
   - `https://docs.google.com/document/u/0/`
   - Open or create a doc.
   - Within ~1 second the IntelliCite sidebar slides in from the right.

---

## Option B — Install from ZIP

If you received the extension as a `.zip` file:

1. **Unzip** it to a stable location (e.g. `~/projects/`).
   ```bash
   unzip intellicite-extension.zip -d ~/projects/
   ```
   On macOS: double-click the ZIP, then move the extracted folder to
   e.g. `~/projects/`.

2. Follow **Option A** starting from step 2, pointing Firefox at the
   unzipped `intellicite-extension/manifest.json`.

> **Do not load the extension directly from inside the ZIP.** Firefox
> can't read manifest files inside archives — you must extract first.

---

## Using the extension

### Find a source for a claim

1. Open a Google Doc with some content. If you don't have one handy,
   the toolbar popup's **Open Google Docs** button takes you straight
   to your docs list.
2. Within ~1 second the IntelliCite sidebar slides in from the right.
   If you collapse it (via the panel-toggle icon in the sidebar
   header), an orange circular reopen button appears at the right edge
   of the screen — click it to bring the sidebar back.
3. **Highlight a sentence** in your doc that needs a source.
4. Within ~200ms the **"Currently Selected"** panel populates with the
   captured text. The sidebar uses a 4-layer bridge:
   - **Layer 1**: `window.getSelection()` — works for non-docs HTML.
   - **Layer 2**: `iframe.docs-texteventtarget-iframe.contentDocument.getSelection()` — Google Docs' hidden editing iframe (same-origin, accessible).
   - **Layer 3**: ARIA accessibility regions (`.kix-accessibility-region`, `[role="textbox"]`, `.docs-aria-live-region`) — Google Docs exposes document text to screen readers here.
   - **Layer 4**: clipboard sync — if a `.kix-selection-overlay` is visible (canvas highlight exists), the sidebar focuses the docs iframe and calls `execCommand('copy')` + `navigator.clipboard.readText()`.
5. If auto-capture fails, **click the sync icon** (circular arrows) in
   the sidebar header — the click counts as a user gesture, satisfying
   clipboard permissions. Or just press `Ctrl+C` (`Cmd+C` on Mac) in
   the doc — the sidebar's `copy` event listener captures the
   `clipboardData.getData('text/plain')` automatically.
6. Pick a citation style: **APA (7th ed.)**, **MLA (9th ed.)**, or
   **Chicago (17th bibliography)**.
7. Click **Find Source**. The sidebar shows a spinner, then up to 6 result
   cards.

### Read a result card

Each card shows:
- **Title** of the paper.
- **Authors, year, venue**.
- A **Match N%** chip — how well the paper matches your claim (claim-concept
  coverage; with BYOK enabled this becomes an AI support score).
- A **"Why it matches"** line — which claim concepts the paper covers, or the
  AI's one-sentence relevance reason.
- A **quote**, labelled by origin: *AI-Selected Quote · your key* (BYOK,
  validated verbatim against the abstract), *Best-Matching Abstract Sentence*
  (the abstract sentence closest to your claim), or *Notebook Excerpt*
  (passage from one of your uploaded files).
- **Verified** (green checkmark) or **Unverified** (orange warning)
  badge — whether the DOI resolved through Crossref.
- Buttons: **Insert citation**, **Copy citation**, and (if a DOI exists)
  **Open DOI ↗**.
  pulled from the source's abstract.
- **Verified** (green checkmark) or **Unverified** (orange warning)
  badge — whether the DOI resolved through Crossref.
- The source origin: **Crossref**, **Semantic Scholar**, or **Notebook**
  (one of your uploaded files).
- Buttons: **Insert citation**, **Copy citation**, and (if a DOI exists)
  **Open DOI ↗**.

### Insert a citation

Click **Insert citation** on a card. The sidebar:
1. Copies the formatted citation to the clipboard (safety net).
2. Focuses `iframe.docs-texteventtarget-iframe.contentDocument`.
3. Builds a `DataTransfer` with the citation text.
4. Dispatches a synthetic `paste` event on the contenteditable target.

If the synthetic paste succeeds, the citation appears in your doc and a
toast confirms: *"Inserted verified citation…"*. If it fails (rare), the
citation is on your clipboard — press `Ctrl+V` to paste manually.

### Upload your own source articles

The **"My Sources"** card lets you upload PDFs, text files, and notes
that the AI uses as a notebook:

1. Click **"+ Upload Source"** or drag-and-drop files onto the sources
   list.
2. Accepted formats: `.txt`, `.md`, `.html`, `.pdf`, `.docx`. Multiple
   files at once are supported.
3. 10 MB cap per file (larger files are skipped with a toast warning).
4. Text-like formats (`.txt`, `.md`, `.html`) get their first ~4KB
   stored as a snippet — sent to the AI backend as `notebookSources`
   for RAG matching, and used by the standalone fallback for
   keyword-overlap matching.
5. Binary formats (`.pdf`, `.docx`) store metadata only — the final
   version would parse them with a proper library.
6. Each uploaded source shows filename, type, size, date, and a
   **Remove** button.

### Configure BYOK (Bring Your Own Key)

The BYOK adapter is fully functional. Open the BYOK Settings modal
(gear icon in the sidebar header, or "BYOK Settings" button in the
toolbar popup):

1. Check **"Route reasoning through BYOK endpoint"**.
2. Enter your **Base URL** — an OpenAI-compatible endpoint, e.g.
   `https://api.openai.com/v1`, `https://api.anthropic.com/v1`, or
   `http://localhost:11434/v1` for a local Ollama server.
3. Enter your **Model** ID, e.g. `gpt-4o-mini`, `claude-3-5-sonnet-20241022`.
4. Enter your **API Key**.
5. Click **Test connection** — probes `/models` first; if that fails,
   tries `/chat/completions` with a tiny `OK` prompt. Reports success
   or the HTTP status / error message.
6. Click **Save**. The footer label updates from
   "Default AI / Scholarly" to "BYOK: gpt-4o-mini" (or your model name).

When BYOK is enabled, `planQueriesWithByok()` calls your LLM with
`response_format: { type: 'json_object' }` asking for 2 concise academic
search queries capturing the core scholarly concepts of your claim.
These queries are then sent to Semantic Scholar + Crossref.

### Right-click context menu

Right-click a highlighted selection in Google Docs and pick **"Find
Source with IntelliCite"**. Firefox populates `info.selectionText` from
the browser-level selection — if it bridges the Google Docs canvas
correctly, the claim drops into the paste box and the search runs
immediately. If it doesn't fire (Google Docs may swallow the right-click
for its own menu), fall back to highlighting + `Ctrl+C` + the sync
icon.

---

## How the unified manifest works in Firefox

The same `manifest.json` loads in both Chrome and Firefox. Firefox uses
these fields:

```json
{
  "manifest_version": 3,
  "background": {
    "scripts": ["background/service-worker.js"]   ← Firefox uses this
  },
  "browser_specific_settings": {
    "gecko": {
      "id": "intellicite@prv201-team.local",
      "strict_min_version": "121.0"
    }
  },
  "action": { ... },          ← Firefox also accepts action (alias of browser_action)
  "permissions": ["activeTab", "storage", "clipboardRead", "clipboardWrite", "contextMenus", "scripting"],
  "host_permissions": ["https://docs.google.com/*", "https://api.crossref.org/*", ...]
}
```

Firefox ignores Chrome's `background.service_worker` field (which
appears alongside `scripts` in the same manifest) and uses
`background.scripts` as an event page instead. This is the official
Mozilla-recommended pattern for cross-browser MV3 extensions.

---

## Troubleshooting

### The extension didn't load — "background.service_worker is currently disabled"

You're on Firefox 121-127 where `service_worker` is disabled by default
(it only became enabled-by-default in Firefox 128+). **This shouldn't
happen with v0.3.0** — the manifest includes `background.scripts`
alongside `service_worker`, and Firefox uses `scripts`. If you still
see this error, make sure you're loading the v0.3.0 `manifest.json`
(not an older version), and that it contains the `scripts` array.

### The sidebar doesn't appear in Google Docs

- Confirm you're on `https://docs.google.com/document/d/…` (the actual
  doc editor URL), not the docs list or Google Drive.
- Check that the extension is loaded: open
  `about:debugging#/runtime/this-firefox` and look for "IntelliCite"
  with a green Loaded badge.
- Reload the docs page (`Ctrl+R` / `Cmd+R`). Content scripts run on
  `document_idle`; a slow docs load can race the injection.
- Open the Firefox Developer Tools console (F12) on the docs tab and
  look for `[IntelliCite] sidebar injected into …`. If you don't see
  it, the content script didn't run — reload the extension.
- If Firefox prompts for permission to access `docs.google.com`,
  **accept it**. The `host_permissions` include
  `https://docs.google.com/*` which Firefox may gate behind a
  permission prompt on first run.

### The "Currently Selected" panel stays at "Ready to capture"

The 4-layer bridge didn't fire. Try in order:
1. **Click the sync icon** (circular arrows) in the sidebar header.
   The click is a user gesture — it triggers
   `tryDocsClipboardSync()` which focuses the docs iframe, calls
   `execCommand('copy')`, and reads `navigator.clipboard.readText()`.
2. **Press `Ctrl+C`** (`Cmd+C` on Mac) in the doc after highlighting.
   The `copy` event listener captures `clipboardData.getData('text/plain')`
   automatically — no Sync button needed.
3. **Paste manually**: click in the "Claim to Cite" textarea and press
   `Ctrl+V`. The Find Source button will use the pasted text.

### "Find Source" returns zero results

- Make sure you actually have text in the "Claim to Cite" box or the
  "Currently Selected" panel (not just a cursor click). The claim needs
  to be at least 3 characters.
- Try a more specific / more scholarly claim. Generic sentences like
  "the sky is blue" may not match anything in Crossref or Semantic
  Scholar.
- Open the Firefox Developer Tools console (F12) → Network tab on the
  docs tab. Click Find Source. You should see requests to
  `api.crossref.org`, `api.semanticscholar.org`, `api.openalex.org`,
  and possibly the IntelliCite AI backend. If the requests are blocked
  by CORS or network policy, the extension can't bypass that.
- If the IntelliCite AI backend is unreachable, the sidebar
  transparently falls back to the standalone pipeline (Semantic
  Scholar + Crossref + OpenAlex + on-device alignment engine, or your
  BYOK model if configured). The pipeline trace line under the results
  header shows exactly which databases were searched and with which
  queries. Semantic Scholar and OpenAlex use free shared API pools —
  if one is rate-limited the others still return results.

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
  suffix if your provider requires it (e.g.
  `https://api.openai.com/v1`, not just `https://api.openai.com`).
- Check your API key — must be a valid key for the configured provider.
- Check your model ID — must be a model the provider exposes. For
  Ollama, use the model tag (e.g. `llama3.1:8b`).

### The extension disappeared after restarting Firefox

Temporary add-ons don't survive restarts. Re-open
`about:debugging#/runtime/this-firefox` and load the extension again.
The keyboard shortcut to that page is just typing the URL.

### Console errors about `browser is undefined`

You're trying to run a content script outside the extension context.
The `browser.*` APIs only exist when Firefox loads the script as part
of the extension. The sidebar.js file starts with a polyfill
(`if (typeof browser === 'undefined' && typeof chrome !== 'undefined')
self.browser = chrome;`) so it works in both Chrome and Firefox, but
neither works if you run the script outside an extension.

---

## Removing the extension

1. Open `about:debugging#/runtime/this-firefox`.
2. Find "IntelliCite" in the list.
3. Click **Remove**.
4. Done. The sidebar disappears from all open docs.google.com tabs on
   next page load.

You can also click the IntelliCite toolbar icon → Manage Extension →
Remove. Either path works.

---

## Verifying the extension is safe

If you (or a peer reviewer) want to audit the code before loading:

- **Total source**: ~2,800 lines of JavaScript + ~700 lines of CSS.
- **No external dependencies**: citation formatting is a tiny inline
  library in `lib/citation-formatter.js`. No bundling, no minification.
- **Network permissions** (in `manifest.json` `host_permissions`):
  - `https://docs.google.com/*` — content script injection target
  - `https://api.crossref.org/*` — DOI verification + scholarly search
  - `https://api.semanticscholar.org/*` — scholarly search + abstract backfill
  - `https://api.openalex.org/*` — scholarly search + abstract backfill
  - `https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app/*` —
    the IntelliCite AI backend (Gemini planning + PDF RAG)
  - Common BYOK endpoints (OpenAI, OpenRouter, Groq, DeepSeek, Together,
    Mistral, local Ollama / LM Studio) — only used when BYOK is enabled
- **No `eval`, no remote code, no `<script src="https://…">`** anywhere
  in the source. The Google Fonts `<link>` is injected for Material You
  typography but is non-executable CSS.
- **Shadow DOM isolation**: the sidebar's CSS lives inside a Shadow DOM
  root, so it cannot leak into or be overridden by Google Docs' own
  styles. This is why the Material You spacing/padding/radii stay
  pixel-perfect even on Docs' heavily-styled pages.

To verify the network calls the extension actually makes, open the
Firefox DevTools Network tab on a docs.google.com tab and watch what
happens when you click Find Source. You should see requests to the
Crossref, Semantic Scholar, and (if reachable) the IntelliCite AI
backend domains, plus your BYOK endpoint if BYOK is enabled. Nothing
else.

---

## Cross-browser compatibility

This extension works in **both Firefox 121+ and Chrome 121+** from the
exact same folder. To install in Chrome, see
**[INSTALL_CHROME.md](./INSTALL_CHROME.md)** — the process is nearly
identical (`chrome://extensions` instead of `about:debugging`, and
"Load unpacked" instead of "Load Temporary Add-on").
