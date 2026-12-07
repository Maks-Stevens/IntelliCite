# IntelliCite — AI Source Finder &amp; Citer

> **Track A — Build · PRV201 · M5 build (v0.3.1)**
> Team: Maksimilian, Yousf, Viraj, Malhar, Isha

IntelliCite is a cross-browser WebExtension that injects a Material You
sidebar into Google Docs. Highlight any claim in your document and the
sidebar captures it automatically via a 4-layer Google Docs canvas
bridge, then finds sources through a **three-tier AI pipeline**: the
IntelliCite AI backend (Gemini planning + PDF RAG) when reachable → your
own BYOK model (OpenAI-compatible) when configured → and an always-available
on-device alignment engine. Every tier queries the real scholarly
databases (Semantic Scholar + Crossref + OpenAlex), ranks candidates by
how well they match the claim, and extracts a **usable quote** — either the
abstract sentence that best supports the claim (local engine) or an
AI-selected verbatim quote with a relevance reason (BYOK). Every result is
tagged **Verified** or **Unverified** based on whether its DOI resolves
through Crossref, and one click inserts a formatted APA / MLA / Chicago
citation back into the doc.

The BYOK adapter is fully functional (query planning **and** AI quote
selection + relevance reasons), the sidebar is isolated inside Shadow
DOM so Google Docs' CSS can't break it, and citation insertion drives
Docs' real input pipeline (`execCommand('insertText')` on the hidden
editing surface) with placement priority — right after the highlighted
text, at the caret, or at the end of the document — verified against
the Doc's accessibility text before claiming success.

---

## Single-package cross-browser support (no manifest swapping)

The same `manifest.json` loads in **both Chrome and Firefox 121+** with
no edits required. The trick: the manifest includes BOTH
`background.service_worker` (which Chrome uses) AND `background.scripts`
(which Firefox uses), plus `browser_specific_settings.gecko` so Firefox
accepts it as a temporary add-on. Each browser picks the field it
supports and ignores the other.

- **Chrome / Edge / Brave 121+**: uses `background.service_worker` +
  `action` + `host_permissions`. Load via `chrome://extensions` →
  Developer mode → **Load unpacked**. See
  [`INSTALL_CHROME.md`](./INSTALL_CHROME.md).
- **Firefox 121+**: uses `background.scripts` (event page style) +
  `browser_specific_settings.gecko`. Load via
  `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…**.
  See [`INSTALL_FIREFOX.md`](./INSTALL_FIREFOX.md).

---

## Repository layout

```
intellicite-extension/
├── manifest.json              Unified MV3 manifest — works in both
│                              Chrome (service_worker) and Firefox 121+
│                              (scripts + gecko.browser_specific_settings)
├── README.md                  You are here.
├── INSTALL_FIREFOX.md         Detailed Firefox 121+ install + troubleshooting.
├── INSTALL_CHROME.md          Detailed Chrome / Edge / Brave install + troubleshooting.
├── icons/
│   ├── icon-48.png
│   ├── icon-96.png
│   └── icon-128.png
├── lib/
│   └── citation-formatter.js  Deterministic APA 7 / MLA 9 / Chicago 17th
│                              citation + inline chip formatter (no deps).
├── background/
│   └── service-worker.js      Agent orchestrator — three-tier AI source
│                              finding: IntelliCite backend → BYOK →
│                              on-device alignment engine. Queries Semantic
│                              Scholar + Crossref + OpenAlex, ranks by claim
│                              alignment, extracts claim-matched quotes,
│                              Crossref DOI verification, notebook retrieval.
├── content/
│   ├── sidebar.js             Shadow DOM sidebar — 4-layer Google Docs
│   │                          selection bridge (window → iframe → ARIA →
│   │                          clipboard sync), upload sources, BYOK modal,
│   │                          priority-based citation insertion engine
│   │                          (after highlight → at caret → end of doc).
│   └── sidebar.css            Material You M3 styling, isolated inside
│                              Shadow DOM so Google Docs CSS never breaks it.
└── popup/
    ├── popup.html             Toolbar popup — sidebar status + AI mode + shortcuts.
    ├── popup.css
    └── popup.js
```

---

## How it works (matches M2 architecture)

| M2 component                | Prototype implementation |
| --------------------------- | ------------------------ |
| Sidebar UI + Claim Extractor | Shadow DOM sidebar (`content/sidebar.js`) injected into `docs.google.com/document/d/*`. Isolated from Google Docs CSS via `attachShadow({ mode: 'open' })`. 4-layer selection bridge captures highlighted canvas text automatically. |
| Agent Orchestrator          | `background/service-worker.js` — message router. Tries the IntelliCite AI backend (`POST /api/cite/find`) first; if unreachable, runs the standalone AI pipeline: query planning (BYOK LLM or local heuristics) → parallel search of Semantic Scholar + Crossref + OpenAlex → merge/dedupe → alignment scoring → quote extraction → DOI verification. |
| Source Notebook RAG         | **Live.** Uploaded `.txt` / `.md` / `.html` files are sent to the backend as `notebookSources` (with text snippets). In standalone mode, `searchLocalNotebook()` does passage-level retrieval: it scores every sentence window of your uploaded text against the claim tokens and returns the best-matching passage as the quote. |
| Scholarly Search            | **Live.** `searchSemScholar()`, `searchCrossref()`, and `searchOpenAlex()` run in parallel for every planned query; results are merged and deduped by DOI/title. `fetchSemScholarAbstract()` / `fetchOpenAlexAbstract()` backfill abstracts for Crossref hits so the quote engine always has material. |
| Alignment Engine            | **Live.** `scoreCoverage()` + `computeAlignment()` score every candidate: claim-concept coverage over title (×2 weight) and abstract, search-rank position, citation count (log-scaled), and DOI-verified status. Drives result ordering and the "Match N%" chip. |
| Quote Engine                | **Live.** `extractBestPassage()` splits abstracts into sentences and picks the one with the highest claim-token overlap (joined with the next sentence when too short). With BYOK enabled, `aiQuotePassByok()` asks your model to pick a verbatim quote + relevance reason + support score per candidate — every AI quote is validated as a verbatim substring of the abstract; anything fabricated falls back to the local extractor. |
| BYOK Provider Adapter      | **Live.** `probeByokLive()` tests the user's OpenAI-compatible endpoint (`/models` then `/chat/completions`). `planQueriesWithByok()` asks the BYOK LLM for 2 academic search queries (JSON-mode response), and `aiQuotePassByok()` runs the AI quote/relevance pass. BYOK routing is gated by the "Route reasoning through BYOK endpoint" checkbox in the settings modal. |
| Citation Formatter (Citation.js + CSL) | `lib/citation-formatter.js` — a deterministic inline formatter (no external deps) for APA 7, MLA 9, and Chicago 17th bibliography forms. |
| Doc Write-back             | `insertCitationIntoDocs()` — placement priority: **after the last highlighted letter** → **at the caret** → **at the very end of the document** (when the user has neither highlighted nor placed a cursor). Focuses `iframe.docs-texteventtarget-iframe`'s editing surface, positions the caret (ArrowRight collapse / Ctrl+End / click-at-last-line fallbacks), then runs `execCommand('insertText')` — the same trusted input pipeline keystrokes use, which canvas-rendered Google Docs actually processes (synthetic `paste` events are ignored as untrusted). Every attempt is verified against the Doc's accessibility text, a highlight is never typed over, and the citation is always left on the clipboard as a safety net. |

---

## What's wired up vs not-yet-wired

| Feature | Status |
| ------- | ------ |
| Shadow DOM Material You sidebar | **Live** — isolated from Google Docs CSS, matches the web prototype 1:1 |
| 4-layer Google Docs selection capture | **Live** — (1) `window.getSelection()`, (2) `iframe.docs-texteventtarget-iframe.contentDocument`, (3) ARIA regions (`.kix-accessibility-region`, `[role="textbox"]`, `.docs-aria-live-region`), (4) clipboard sync via `execCommand('copy')` + `navigator.clipboard.readText()` when a `.kix-selection-overlay` is active |
| Auto-capture on mouseup / keyup / copy | **Live** — 180ms debounce on mouseup, 250ms on shift+arrow keys, plus a `copy` event listener that captures `clipboardData.getData('text/plain')` whenever the user presses Ctrl+C |
| IntelliCite AI backend (Gemini + PDF RAG + AI quote matching) | **Live** — `POST /api/cite/find` at the configured backend URL. Sends claim + context + notebook sources + BYOK config. Returns citations with `pullQuote`, `quoteOrigin`, `relevanceReason`, `verificationReason`. |
| Standalone AI pipeline (fallback) | **Live** — if backend unreachable or `standaloneOnly` flag set: query planning (local heuristics or BYOK LLM), Semantic Scholar + Crossref + OpenAlex parallel queries, DOI deduplication with abstract merging and backfill, alignment scoring (claim-concept coverage + search rank + citation count), sentence-level quote extraction, Crossref DOI verification gate |
| Source Notebook RAG (uploaded files) | **Live** — uploaded `.txt` / `.md` / `.html` files sent to backend as `notebookSources` with text snippets. Standalone mode uses `searchLocalNotebook()` passage-level retrieval: best-matching sentence window + concept-coverage score. |
| BYOK adapter (OpenAI-compatible) | **Live** — `probeByokLive()` validates the endpoint (and warns if the model ID isn't listed); `planQueriesWithByok()` calls `/chat/completions` with `response_format: { type: 'json_object' }` to get 2 academic search queries; `aiQuotePassByok()` gets verbatim-validated AI quotes + relevance reasons + support scores and re-ranks results by them. Preset providers (OpenAI, OpenRouter, Groq, DeepSeek, Together, Mistral, Ollama, LM Studio) are offered in the modal and pre-authorized in the manifest. |
| AI quote + relevance reasons | **Live** — every result card shows "Why it matches" (concept coverage or the AI's reason) and a Match % chip; quotes are labelled by origin: *AI-Selected Quote · your key*, *Best-Matching Abstract Sentence*, or *Notebook Excerpt*. |
| DOI verification badge | **Live** — every scholarly source passes through `verifyDoi(item.doi)` which hits Crossref's `/works/{doi}` endpoint. Verified sources sort first; unverified ones sink to the bottom. |
| APA / MLA / Chicago formatting | **Live** — `lib/citation-formatter.js` handles single/multi/et-al. authors, year, venue, volume, issue, pages, DOI URL |
| Citation insertion into Google Docs | **Live** — `execCommand('insertText')` through Docs' hidden editing surface with three-way placement priority (after highlight → at caret → end of document), pre-flight caret checks, post-insert verification against the Doc's accessibility text, and an always-on clipboard safety net. Toast reports exactly where the citation landed. |
| Upload source articles | **Live** — file picker + drag-and-drop. Accepts `.txt`, `.md`, `.html`, `.pdf`, `.docx`. Text-like formats store first ~4KB of content for RAG; binary formats store metadata only. 10 MB cap per file. |
| Right-click context menu | **Live** — "Find Source with IntelliCite" appears when you have a text selection in a Google Doc. Sends `CONTEXT_MENU_FIND_SOURCE` message to the content script. |
| Toolbar popup | **Live** — shows sidebar status ("Active on this tab" / "Open a Google Doc"), AI mode ("Default AI / Scholarly" vs BYOK model name), and shortcut buttons. |
| Stale-citation re-validation | **Not in prototype** — once a citation is in the doc, it stays there |
| Full PDF text extraction for RAG | **Not in prototype** — binary formats store metadata only; final version would parse with a PDF library |

---

## Quick start

1. **Install** — pick your browser:
   - **Firefox 121+** — see [`INSTALL_FIREFOX.md`](./INSTALL_FIREFOX.md).
     The unified manifest loads out of the box, no swap needed.
   - **Chrome / Edge / Brave 121+** — see
     [`INSTALL_CHROME.md`](./INSTALL_CHROME.md). Same manifest, different
     load procedure (`chrome://extensions` instead of `about:debugging`).
2. **Open a Google Doc** — `https://docs.google.com/document/d/…`
3. Within ~1 second the IntelliCite sidebar slides in from the right.
   If you collapse it, an orange circular reopen button appears at the
   right edge.
4. **Highlight a sentence** in your doc that needs a source.
5. Within ~200ms the "Currently Selected" panel populates with the
   captured text. If the canvas bridge can't read it directly, the panel
   shows "Canvas highlight" with a hint to click the sync icon or press
   `Ctrl+C` (which fires a `copy` event the sidebar auto-captures).
6. Pick a citation style: **APA (7th ed.)**, **MLA (9th ed.)**, or
   **Chicago (17th bibliography)**.
7. Click **Find Source**. The sidebar shows a spinner, then up to 6
   result cards, each with a **Match N%** chip and the pipeline trace
   (which databases were searched and with which queries).
8. Each card has a quote — labelled by origin (*AI-Selected Quote · your
   key* / *Best-Matching Abstract Sentence* / *Notebook Excerpt*) — a
   "Why it matches" line, a **Verified** / **Unverified** badge, and
   three buttons: **Insert citation**, **Copy citation**, and (if a DOI
   exists) **Open DOI ↗**.

---

## The 4-layer Google Docs selection bridge

Google Docs paints text onto `<canvas class="kix-canvas-tile-content">`
tiles and draws highlight rectangles as `.kix-selection-overlay` divs.
The standard `window.getSelection().toString()` returns `""` because
there are no selectable HTML text nodes — only canvas pixels. The
sidebar solves this with a 4-layer cascade:

| Layer | What it tries | When it works |
| ----- | ------------- | ------------- |
| 1. `window.getSelection()` | Top-level selection API | Non-docs HTML (e.g. text in the paste box, regular web pages) |
| 2. `readFromDocsIframe()` | `iframe.docs-texteventtarget-iframe.contentDocument.getSelection()` | Same-origin iframe access (docs.google.com serves the iframe from the same origin). Catches keyboard-driven selections inside the docs editor. |
| 3. `readDocsAccessibilityText()` | `.kix-accessibility-region`, `[role="textbox"]`, `.docs-aria-live-region` text content | Google Docs exposes document text to screen readers via these ARIA regions. Captures the ±300-word context window around the cursor. |
| 4. `tryDocsClipboardSync()` | `iframe.contentDocument.execCommand('copy')` then `navigator.clipboard.readText()` | When `.kix-selection-overlay` rectangles are visible (canvas highlight exists) AND `allowClipboardSync` is true (set on mouseup and on the Sync icon click — both count as user gestures). |

A `copy` event listener on the top-level document also captures
`e.clipboardData.getData('text/plain')` synchronously whenever the user
presses `Ctrl+C` / `Cmd+C` — this gives the selected text **without**
needing `clipboardRead` permission (we're intercepting the event, not
reading the clipboard).

---

## BYOK (Bring Your Own Key) adapter

The BYOK adapter is fully functional in this prototype. Open the BYOK
Settings modal (gear icon in the sidebar header, or "BYOK Settings"
button in the toolbar popup) and configure:

- **Enable BYOK routing** — checkbox. When off, the sidebar uses the
  IntelliCite alignment engine (Semantic Scholar + Crossref + OpenAlex,
  local quote extraction — no key needed).
- **Base URL** — your OpenAI-compatible endpoint. The field has preset
  suggestions: `https://api.openai.com/v1`, `https://openrouter.ai/api/v1`,
  `https://api.groq.com/openai/v1`, `https://api.deepseek.com/v1`,
  `https://api.together.xyz/v1`, `https://api.mistral.ai/v1`, or a local
  Ollama / LM Studio server (`http://localhost:11434/v1`,
  `http://localhost:1234/v1`). These hosts are pre-authorized in the
  manifest, so they work without extra permissions.
- **Model ID** — model ID, e.g. `gpt-4o-mini`, `llama-3.1-8b-instant`,
  `deepseek-chat`, `llama3.1`.
- **API Key** — your provider key. Stored in `browser.storage.local`,
  never transmitted anywhere except your configured Base URL.

**Test connection** button: probes `/models` first (reports how many
models are listed and warns if your Model ID isn't among them); if that
fails, tries `/chat/completions` with a tiny `OK` prompt. Reports success
or the HTTP status / error message, with a hint about `OLLAMA_ORIGINS`
for local endpoints.

With BYOK enabled, your model participates in **two** stages of the
pipeline:

1. **Query planning** — `planQueriesWithByok()` calls your LLM with
   `response_format: { type: 'json_object' }` asking for 2 concise
   academic search queries (4-8 words each) capturing the core scholarly
   concepts of the claim. These queries are sent to Semantic Scholar,
   Crossref, and OpenAlex. (If the endpoint rejects `response_format`,
   the request is retried without it; if the LLM returns unparseable
   output, the local `planLocalQueries()` heuristics take over.)

2. **AI quote + relevance pass** — `aiQuotePassByok()` sends the claim
   plus the top candidates (title + abstract) to your model and asks for
   a verbatim supporting quote, a one-sentence relevance reason, and a
   0-100 support score per candidate. Every returned quote is validated
   as a verbatim substring of that candidate's abstract — anything the
   model fabricates is rejected and falls back to the local
   sentence-level extractor, so a quoted passage is always real text
   from the real paper. Results are re-ranked by AI support score and
   shown with an "AI match N%" chip and the AI's "Why it matches"
   reason.

The footer shows the active mode: `BYOK: gpt-4o-mini` or
`AI: On-device Alignment Engine`.

---

## Privacy

- The extension makes network requests to:
  - `https://docs.google.com/*` — content script injection target
  - `https://api.crossref.org/*` — DOI verification + scholarly search
  - `https://api.semanticscholar.org/*` — scholarly search + abstract backfill
  - `https://api.openalex.org/*` — scholarly search + abstract backfill
  - `https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app/*` —
    the IntelliCite AI backend (Gemini planning + PDF RAG + quote
    matching). Used unless `standaloneOnly` is set.
  - Your configured BYOK endpoint (if BYOK is enabled) — common providers
    are pre-authorized in the manifest's `host_permissions`
- BYOK keys are saved in `browser.storage.local` and transmitted **only**
  to your configured Base URL.
- No analytics, no telemetry, no third-party scripts.
- No PII is logged.

---

## Limitations of the prototype

1. **Backend availability.** The IntelliCite AI backend is a
   development-grade Google Cloud Run service. If it's asleep or
   unreachable, the sidebar transparently falls back to the standalone
   AI pipeline — Semantic Scholar + Crossref + OpenAlex with the
   on-device alignment engine and sentence-level quote extraction
   (or full AI quotes via BYOK).
2. **Shared API rate limits.** Semantic Scholar and OpenAlex are free,
   keyless APIs with shared per-IP rate limits. If one is throttled, the
   others still return results (the pipeline degrades gracefully); on a
   normal home/campus connection all three databases respond.
3. **PDF text extraction.** Uploaded `.pdf` / `.docx` files store
   metadata only — the prototype doesn't parse them. Text-like formats
   (`.txt`, `.md`, `.html`) get their first ~4KB stored as a snippet for
   RAG matching. The final version would use a proper PDF parser.
4. **Stale-citation detection.** Once a citation is in the doc, it stays
   there. No re-validation on edit.
5. **Manifest V3 service worker lifecycle (Chrome).** Chrome may shut
   down the background service worker after ~30s of idle and restart it
   on the next event. In-flight searches complete before teardown; this
   is normal MV3 behavior.

---

## Rubric alignment (Track A — Build)

| Criterion | Where this prototype demonstrates it |
| --------- | ------------------------------------ |
| Core functionality runs | Sidebar injects, 4-layer selection capture works, three-tier source finding (backend → BYOK → on-device engine) all run, citation insertion works through Docs' real input pipeline with verified placement (after highlight → at caret → end of doc) |
| Covers M2 scope | Implements every M2 component — sidebar, orchestrator, notebook retrieval (live), scholarly search (3 databases), BYOK (live), formatter, doc write-back |
| Inspectable artifact | Runnable extension; full source in this folder; no minification; Shadow DOM styling is inline-readable; automated test harness (56 checks) exercises the whole message pipeline |
| Sound engineering | 4-layer selection bridge with graceful fallback; three-tier source finding with per-tier degradation; verbatim quote validation for AI output; DOI verification gate; BYOK probe with two-tier test (models → chat); Shadow DOM isolation prevents Docs CSS bleed |
| Consistent with M2 | Every component maps 1:1 to a row in M2 Table 1. BYOK is a real OpenAI-compatible adapter |
| Documented | This README + `INSTALL_FIREFOX.md` + `INSTALL_CHROME.md` + inline comments in every source file |

---

## Peer reviewers

If you've been assigned to review this prototype for M4 (peer review),
please consult the M3 rubric in the project brief. Things worth checking:

- Does the sidebar appear when you load a Google Doc?
- Does highlighting text populate the "Currently Selected" panel within
  ~200ms? (If not, click the sync icon in the sidebar header.)
- Does "Find Source" return real Crossref / Semantic Scholar / OpenAlex
  results? (Look for the pipeline trace line under the results header,
  the "Match N%" chip, and the "Verified" / "Unverified" badges — open
  the DOI to verify.)
- Do the quotes look like the most relevant part of each abstract, with
  a "Why it matches" line explaining the ranking? (Local mode.) With a
  BYOK endpoint configured, does the top card switch to "AI-Selected
  Quote · your key" with an AI match score and reason?
- Do all three citation styles produce correctly formatted output?
  (Click the "formatted APA" / "MLA" / "Chicago" disclosure triangle
  on any result card.)
- Does "Insert citation" actually land in the doc (not just copy to
  clipboard)? Check the placement: with a highlight active it should
  appear right after the highlighted text; with just a caret, at the
  caret; with neither, at the very end of the document.
- Does uploading a `.txt` file and then searching for a phrase from it
  surface the notebook source as a hit?
- Does configuring a BYOK endpoint and clicking "Test connection"
  report success or a clear error?

Bug reports and feedback to the team via the PRV201 course channel.
