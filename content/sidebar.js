// content/sidebar.js
// IntelliCite Shadow DOM Material You Sidebar + Hybrid Google Docs Selection Bridge.
// Isolated inside Shadow DOM so Google Docs CSS never breaks spacing, padding, or radii.

if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  self.browser = chrome;
}

(function () {
  'use strict';

  if (window.__intelliCiteInjected) return;
  window.__intelliCiteInjected = true;

  const DEFAULT_BACKEND = 'https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app';

  try {
    const fontLink = document.createElement('link');
    fontLink.rel = 'stylesheet';
    fontLink.href =
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@600;700&display=swap';
    document.head.appendChild(fontLink);
  } catch (_) {}

  // Crisp Lucide-matched SVG icons
  const ICON_COLLAPSE =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/><path d="m8 9 3 3-3 3"/></svg>';
  const ICON_EXPAND =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/><path d="m10 15-3-3 3-3"/></svg>';
  const ICON_SEARCH =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
  const ICON_PLUS =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#b84315" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>';
  const ICON_KEY =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#b84315" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/></svg>';
  const ICON_SYNC =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>';
  const ICON_VERIFIED =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#157347" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';
  const ICON_WARN =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#b45309" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';
  const ICON_QUOTE =
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#b84315" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/></svg>';

  const host = document.createElement('div');
  host.id = 'intelliCiteShadowHost';
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  const styleTag = document.createElement('style');
  styleTag.textContent = `/* content/sidebar.css — Isolated inside Shadow DOM
 * Matches the web prototype's exact Material You spacing, typography, and colors.
 * Uses :where(*) so universal reset NEVER overrides class padding or margins!
 */

:host {
  all: initial;
}

:where(#intelliCiteRoot, #intelliCiteRoot *) {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

#intelliCiteRoot {
  --ic-bg: #faf6f1;
  --ic-surface: #ffffff;
  --ic-surface-low: #f5efe8;
  --ic-surface-container: #ede4da;
  --ic-surface-high: #e3d7ca;
  --ic-on-surface: #201a16;
  --ic-on-surface-variant: #53463d;
  --ic-muted: #6e5f55;
  --ic-outline: #cfc2b5;
  --ic-outline-variant: #ddd2c6;
  --ic-divider: #e6dbd0;

  --ic-primary: #b84315;
  --ic-primary-hover: #9e370e;
  --ic-on-primary: #ffffff;
  --ic-primary-container: #ffdbcd;
  --ic-on-primary-container: #3d1100;

  --ic-verified: #157347;
  --ic-unverified: #b45309;
  --ic-error: #b91c1c;
  --ic-error-bg: #fef2f2;

  --ic-font-display: 'Plus Jakarta Sans', 'DM Sans', system-ui, -apple-system, sans-serif;
  --ic-font-sans: 'DM Sans', system-ui, -apple-system, sans-serif;
  --ic-font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;

  font-family: var(--ic-font-sans);
  font-size: 14px;
  color: var(--ic-on-surface);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

#intelliCiteSidebar {
  position: fixed;
  top: 0;
  right: 0;
  width: 404px;
  max-width: 100vw;
  height: 100vh;
  background: var(--ic-surface-low);
  border-left: 1px solid var(--ic-outline-variant);
  box-shadow: -8px 0 28px rgba(32, 26, 22, 0.09);
  z-index: 2147483646;
  display: flex;
  flex-direction: column;
  transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
}

#intelliCiteSidebar.ic-collapsed {
  transform: translateX(404px);
}

/* Re-open button only visible when sidebar is collapsed (matches web prototype!) */
#intelliCiteReopen {
  position: fixed;
  top: 50%;
  right: 16px;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border-radius: 9999px;
  border: none;
  background: var(--ic-primary);
  color: var(--ic-on-primary);
  cursor: pointer;
  z-index: 2147483645;
  display: none;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 14px rgba(32, 26, 22, 0.18);
  transition: background-color 150ms ease, transform 150ms ease;
}

#intelliCiteReopen:hover {
  background: var(--ic-primary-hover);
  transform: translateY(-50%) scale(1.04);
}

#intelliCiteReopen.ic-visible {
  display: flex;
}

/* Header — identical to web prototype */
.ic-header {
  padding: 16px 20px;
  background: var(--ic-bg);
  border-bottom: 1px solid var(--ic-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
}

.ic-header h1 {
  font-family: var(--ic-font-display);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--ic-on-surface);
  line-height: 1.25;
}

.ic-header .ic-sub {
  font-size: 12px;
  color: var(--ic-on-surface-variant);
  margin-top: 2px;
  line-height: 1.3;
}

.ic-header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.ic-icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 9999px;
  border: none;
  background: transparent;
  color: var(--ic-on-surface-variant);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 150ms ease;
}

.ic-icon-btn:hover {
  background: var(--ic-surface-container);
  color: var(--ic-on-surface);
}

/* Scrollable body — exact p-4 pr-3 gap-4 */
.ic-scroll-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-gutter: stable;
  padding: 16px 12px 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ic-scroll-body::-webkit-scrollbar {
  width: 6px;
}

.ic-scroll-body::-webkit-scrollbar-thumb {
  background: #cfc2b5;
  border-radius: 9999px;
}

/* Material You Card — exact rounded-[20px] p-4 gap-3 */
.ic-card {
  background: var(--ic-surface);
  border: 1px solid var(--ic-outline-variant);
  border-radius: 20px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ic-card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ic-section-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--ic-on-surface-variant);
}

.ic-meta-mono {
  font-family: var(--ic-font-mono);
  font-size: 11px;
  color: var(--ic-muted);
  font-variant-numeric: tabular-nums;
}

/* Inner well — exact rounded-[12px] p-3 */
.ic-well {
  background: var(--ic-surface-low);
  border: 1px solid var(--ic-divider);
  border-radius: 12px;
  padding: 12px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--ic-on-surface);
  word-break: break-word;
  max-height: 132px;
  overflow-y: auto;
}

.ic-well.ic-empty {
  background: var(--ic-bg);
  color: var(--ic-muted);
  font-style: italic;
}

.ic-actions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-top: 2px;
}

.ic-btn-tonal {
  padding: 8px 14px;
  border-radius: 9999px;
  border: none;
  background: var(--ic-surface-container);
  color: #2b221c;
  font-family: var(--ic-font-sans);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: background-color 150ms ease;
}

.ic-btn-tonal:hover:not(:disabled) {
  background: var(--ic-surface-high);
}

.ic-btn-tonal:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ic-btn-text {
  padding: 8px 12px;
  border-radius: 9999px;
  border: none;
  background: transparent;
  color: var(--ic-primary);
  font-family: var(--ic-font-sans);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: background-color 150ms ease;
}

.ic-btn-text:hover:not(:disabled) {
  background: rgba(255, 219, 205, 0.65);
}

.ic-btn-text:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.ic-btn-primary {
  padding: 10px 20px;
  min-height: 44px;
  width: 100%;
  border-radius: 9999px;
  border: none;
  background: var(--ic-primary);
  color: var(--ic-on-primary);
  font-family: var(--ic-font-sans);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: background-color 150ms ease;
}

.ic-btn-primary:hover:not(:disabled) {
  background: var(--ic-primary-hover);
}

.ic-btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ic-btn-primary-sm {
  padding: 8px 14px;
  border-radius: 9999px;
  border: none;
  background: var(--ic-primary);
  color: var(--ic-on-primary);
  font-family: var(--ic-font-sans);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 150ms ease;
}

.ic-btn-primary-sm:hover {
  background: var(--ic-primary-hover);
}

.ic-textarea {
  width: 100%;
  min-height: 86px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--ic-outline);
  background: var(--ic-bg);
  color: var(--ic-on-surface);
  font-family: var(--ic-font-sans);
  font-size: 13.5px;
  line-height: 1.6;
  resize: vertical;
}

.ic-textarea::placeholder {
  color: #857469;
}

.ic-textarea:focus,
.ic-select:focus,
.ic-input:focus {
  outline: 2px solid var(--ic-primary);
  outline-offset: 1px;
}

.ic-select,
.ic-input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1px solid var(--ic-outline);
  background: var(--ic-bg);
  color: var(--ic-on-surface);
  font-family: var(--ic-font-sans);
  font-size: 13.5px;
}

.ic-field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ic-field-label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--ic-on-surface-variant);
}

/* My Sources */
.ic-sources-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ic-sources-list.ic-drag-over {
  outline: 2px dashed var(--ic-primary);
  outline-offset: 2px;
  border-radius: 12px;
}

.ic-source-item {
  border-radius: 12px;
  padding: 10px 12px;
  background: var(--ic-surface-low);
  border: 1px solid var(--ic-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ic-source-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--ic-on-surface);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ic-source-meta {
  font-family: var(--ic-font-mono);
  font-size: 11px;
  color: var(--ic-muted);
}

/* Result Cards */
.ic-results-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.ic-result-title {
  font-family: var(--ic-font-display);
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--ic-on-surface);
}

.ic-result-meta {
  font-size: 12px;
  line-height: 1.55;
  color: var(--ic-on-surface-variant);
}

.ic-verify-line {
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
}

.ic-verify-line.verified {
  color: var(--ic-verified);
}

.ic-verify-line.unverified {
  color: var(--ic-unverified);
}

.ic-quote-box {
  background: var(--ic-surface-low);
  border: 1px solid var(--ic-divider);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ic-quote-kicker {
  font-size: 11px;
  font-weight: 600;
  color: var(--ic-muted);
  display: flex;
  align-items: center;
  gap: 5px;
}

.ic-quote-text {
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--ic-on-surface);
  font-style: italic;
}

.ic-reason-line {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--ic-on-surface-variant);
}

.ic-reason-line b {
  color: var(--ic-on-surface);
  font-weight: 600;
}

.ic-match-chip {
  flex-shrink: 0;
  font-family: var(--ic-font-mono);
  font-size: 10.5px;
  font-weight: 500;
  color: var(--ic-on-primary-container);
  background: var(--ic-primary-container);
  border-radius: 9999px;
  padding: 3px 9px;
  white-space: nowrap;
}

.ic-pipeline-line {
  font-family: var(--ic-font-mono);
  font-size: 10.5px;
  color: var(--ic-muted);
  line-height: 1.5;
  word-break: break-word;
}

.ic-hint {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--ic-muted);
}

.ic-bib-details {
  border-top: 1px solid #efe4da;
  padding-top: 10px;
}

.ic-bib-details summary {
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  color: var(--ic-on-surface-variant);
}

.ic-bib-pre {
  margin-top: 8px;
  border-radius: 12px;
  padding: 12px;
  background: var(--ic-bg);
  border: 1px solid var(--ic-divider);
  font-size: 12px;
  line-height: 1.55;
  color: var(--ic-on-surface);
  white-space: pre-wrap;
  word-break: break-word;
}

.ic-notice {
  border-radius: 16px;
  padding: 14px;
  background: rgba(255, 219, 205, 0.65);
  border: 1px solid rgba(184, 67, 21, 0.22);
  font-size: 12px;
  line-height: 1.5;
  color: var(--ic-on-primary-container);
}

.ic-notice.ic-err {
  background: var(--ic-error-bg);
  border-color: rgba(185, 28, 28, 0.28);
  color: #7f1d1d;
}

/* Footer — exact px-4 py-3 */
.ic-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--ic-divider);
  background: var(--ic-bg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}

.ic-footer-label {
  font-size: 12px;
  color: var(--ic-on-surface-variant);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ic-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: ic-spin 700ms linear infinite;
}

@keyframes ic-spin {
  to {
    transform: rotate(360deg);
  }
}

/* Toast */
#intelliCiteToast {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%) translateY(12px);
  background: var(--ic-on-surface);
  color: var(--ic-bg);
  padding: 10px 18px;
  border-radius: 9999px;
  font-size: 12.5px;
  font-weight: 500;
  z-index: 2147483647;
  box-shadow: 0 6px 20px rgba(32, 26, 22, 0.22);
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease, transform 180ms ease;
}

#intelliCiteToast.ic-show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* Modal */
#intelliCiteModal {
  position: fixed;
  inset: 0;
  background: rgba(32, 26, 22, 0.42);
  backdrop-filter: blur(2px);
  z-index: 2147483648;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

#intelliCiteModal[hidden] {
  display: none;
}

.ic-modal-card {
  width: 100%;
  max-width: 480px;
  background: var(--ic-bg);
  border: 1px solid var(--ic-outline-variant);
  border-radius: 24px;
  padding: 24px;
  box-shadow: 0 18px 40px rgba(32, 26, 22, 0.2);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ic-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ic-modal-head h2 {
  font-family: var(--ic-font-display);
  font-size: 18px;
  font-weight: 700;
  color: var(--ic-on-surface);
}

.ic-modal-close {
  width: 34px;
  height: 34px;
  border-radius: 9999px;
  border: none;
  background: transparent;
  color: var(--ic-on-surface-variant);
  font-size: 20px;
  cursor: pointer;
}

.ic-modal-close:hover {
  background: var(--ic-surface-container);
}

.ic-modal-panel {
  background: var(--ic-surface);
  border: 1px solid var(--ic-outline-variant);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ic-probe-box {
  border-radius: 14px;
  padding: 12px 14px;
  font-size: 12px;
  line-height: 1.45;
  display: none;
}

.ic-probe-box.ic-show {
  display: block;
}

.ic-probe-box.ic-ok {
  background: #ecfdf5;
  border: 1px solid rgba(21, 115, 71, 0.3);
  color: #14532d;
}

.ic-probe-box.ic-fail {
  background: var(--ic-error-bg);
  border: 1px solid rgba(185, 28, 28, 0.3);
  color: #7f1d1d;
}
`;
  shadow.appendChild(styleTag);

  const root = document.createElement('div');
  root.id = 'intelliCiteRoot';
  root.innerHTML = `
    <button id="intelliCiteReopen" title="Open IntelliCite Sidebar" aria-label="Open IntelliCite Sidebar">
      ${ICON_EXPAND}
    </button>

    <aside id="intelliCiteSidebar" aria-label="IntelliCite Assistant Sidebar">
      <header class="ic-header">
        <div>
          <h1>IntelliCite</h1>
          <div class="ic-sub">AI Source Finder &amp; Verifier</div>
        </div>
        <div class="ic-header-actions">
          <button class="ic-icon-btn" id="icSyncBtn" title="Sync highlighted text from Google Docs" aria-label="Sync selection">
            ${ICON_SYNC}
          </button>
          <button class="ic-icon-btn" id="icCollapseBtn" title="Collapse sidebar" aria-label="Collapse sidebar">
            ${ICON_COLLAPSE}
          </button>
        </div>
      </header>

      <div class="ic-scroll-body">
        <!-- Card 1: Currently Selected -->
        <section class="ic-card">
          <div class="ic-card-head-row">
            <span class="ic-section-title">Currently Selected</span>
            <span class="ic-meta-mono" id="icSelState">Ready to capture</span>
          </div>
          <div class="ic-well ic-empty" id="icSelText">
            Highlight any claim in your Google Doc — it will appear here automatically with ±300 words of context.
          </div>
          <div class="ic-actions-row">
            <button class="ic-btn-tonal" id="icUseSelBtn" disabled>Use in Claim Box</button>
            <button class="ic-btn-text" id="icClearSelBtn" disabled>Clear</button>
          </div>
        </section>

        <!-- Card 2: Claim to Cite & Style -->
        <section class="ic-card">
          <div class="ic-card-head-row">
            <label class="ic-section-title" for="icPasteBox">Claim to Cite</label>
            <span class="ic-meta-mono">Auto-synced or manual</span>
          </div>
          <textarea
            id="icPasteBox"
            class="ic-textarea"
            placeholder="Highlight text in your document or type/paste a claim here..."
          ></textarea>
          <div class="ic-field-group">
            <label class="ic-field-label" for="icStyle">Citation Style</label>
            <select id="icStyle" class="ic-select">
              <option value="apa">APA (7th ed.)</option>
              <option value="mla">MLA (9th ed.)</option>
              <option value="chicago">Chicago (17th ed. Author-Date)</option>
            </select>
          </div>
          <button id="icFindBtn" class="ic-btn-primary">
            ${ICON_SEARCH}
            <span>Find Source</span>
          </button>
        </section>

        <!-- Card 3: My Sources (Source Notebook RAG) -->
        <section class="ic-card">
          <div class="ic-card-head-row">
            <span class="ic-section-title" id="icSourcesCount">My Sources (0)</span>
            <button class="ic-btn-tonal" id="icUploadBtn">
              ${ICON_PLUS}
              <span>Upload Source</span>
            </button>
          </div>
          <input type="file" id="icFileInput" accept=".txt,.md,.pdf,.docx,.html" hidden multiple />
          <div class="ic-sources-list" id="icSourcesList">
            <div class="ic-well ic-empty" style="font-style:normal;font-size:12px;">
              No personal PDFs or notes uploaded. IntelliCite will search Semantic Scholar and Crossref automatically.
            </div>
          </div>
        </section>

        <div id="icNoticeMount"></div>
        <section id="icResults" style="display:flex;flex-direction:column;gap:12px;"></section>
      </div>

      <footer class="ic-footer">
        <span class="ic-footer-label" id="icByokLabel">AI: On-device Alignment Engine</span>
        <button id="icSettingsBtn" class="ic-btn-tonal">
          ${ICON_KEY}
          <span>BYOK Settings</span>
        </button>
      </footer>
    </aside>

    <div id="intelliCiteToast"></div>

    <div id="intelliCiteModal" hidden>
      <div class="ic-modal-card">
        <header class="ic-modal-head">
          <h2>Bring Your Own Key (BYOK) Adapter</h2>
          <button class="ic-modal-close" id="icModalClose" title="Close">×</button>
        </header>
        <div class="ic-modal-panel">
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;font-weight:600;cursor:pointer;">
            <span>Route reasoning through BYOK endpoint</span>
            <input type="checkbox" id="icByokEnabled" style="width:16px;height:16px;accent-color:#b84315;" />
          </label>
          <div class="ic-field-group">
            <label class="ic-field-label" for="icBackendUrl">IntelliCite Server URL (optional)</label>
            <input type="url" class="ic-input" id="icBackendUrl" placeholder="https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app" />
          </div>
          <div class="ic-field-group">
            <label class="ic-field-label" for="icByokUrl">OpenAI-Compatible Base URL</label>
            <input type="url" class="ic-input" id="icByokUrl" list="icByokPresets" placeholder="https://api.openai.com/v1" />
            <datalist id="icByokPresets">
              <option value="https://api.openai.com/v1">OpenAI — gpt-4o-mini</option>
              <option value="https://openrouter.ai/api/v1">OpenRouter — any model</option>
              <option value="https://api.groq.com/openai/v1">Groq — llama-3.1-8b-instant</option>
              <option value="https://api.deepseek.com/v1">DeepSeek — deepseek-chat</option>
              <option value="https://api.together.xyz/v1">Together — meta-llama/Llama-3-8b</option>
              <option value="https://api.mistral.ai/v1">Mistral — mistral-small-latest</option>
              <option value="http://localhost:11434/v1">Ollama (local) — llama3.1</option>
              <option value="http://localhost:1234/v1">LM Studio (local)</option>
            </datalist>
            <div class="ic-hint">Preset providers are pre-authorized. For local models start Ollama with <b>OLLAMA_ORIGINS=*</b>.</div>
          </div>
          <div class="ic-field-group">
            <label class="ic-field-label" for="icByokModel">Model ID</label>
            <input type="text" class="ic-input" id="icByokModel" list="icByokModels" placeholder="gpt-4o-mini" />
            <datalist id="icByokModels">
              <option value="gpt-4o-mini"></option>
              <option value="gpt-4o"></option>
              <option value="llama-3.1-8b-instant"></option>
              <option value="deepseek-chat"></option>
              <option value="mistral-small-latest"></option>
              <option value="llama3.1"></option>
            </datalist>
          </div>
          <div class="ic-field-group">
            <label class="ic-field-label" for="icByokKey">API Key (stored locally in browser)</label>
            <input type="password" class="ic-input" id="icByokKey" placeholder="sk-..." autocomplete="off" />
          </div>
        </div>
        <div id="icTestResult" class="ic-probe-box"></div>
        <div class="ic-actions-row" style="justify-content:space-between;">
          <button class="ic-btn-tonal" id="icTestBtn">Test Connection</button>
          <div class="ic-actions-row">
            <button class="ic-btn-text" id="icCancelModalBtn">Cancel</button>
            <button class="ic-btn-primary-sm" id="icSaveBtn">Save Settings</button>
          </div>
        </div>
      </div>
    </div>
  `;
  shadow.appendChild(root);

  const $ = (id) => shadow.getElementById(id);
  const $reopen = $('intelliCiteReopen');
  const $collapseBtn = $('icCollapseBtn');
  const $sidebar = $('intelliCiteSidebar');
  const $syncBtn = $('icSyncBtn');
  const $selState = $('icSelState');
  const $selText = $('icSelText');
  const $useSelBtn = $('icUseSelBtn');
  const $clearSelBtn = $('icClearSelBtn');
  const $pasteBox = $('icPasteBox');
  const $styleSel = $('icStyle');
  const $findBtn = $('icFindBtn');
  const $uploadBtn = $('icUploadBtn');
  const $fileInput = $('icFileInput');
  const $sourcesCount = $('icSourcesCount');
  const $sourcesList = $('icSourcesList');
  const $noticeMount = $('icNoticeMount');
  const $results = $('icResults');
  const $byokLabel = $('icByokLabel');
  const $settingsBtn = $('icSettingsBtn');
  const $toast = $('intelliCiteToast');
  const $modal = $('intelliCiteModal');
  const $modalClose = $('icModalClose');
  const $cancelModalBtn = $('icCancelModalBtn');
  const $byokEnabled = $('icByokEnabled');
  const $backendUrl = $('icBackendUrl');
  const $byokUrl = $('icByokUrl');
  const $byokModel = $('icByokModel');
  const $byokKey = $('icByokKey');
  const $testBtn = $('icTestBtn');
  const $saveBtn = $('icSaveBtn');
  const $testResult = $('icTestResult');

  let lastDetectedClaim = '';
  let lastContextWindow = '';
  let lastResults = [];
  let lastMeta = null;
  let savedBackendUrl = DEFAULT_BACKEND;
  let savedByok = { enabled: false, baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' };

  // ─── Doc interaction tracking ──────────────────────────────────────────────
  // "Has the user highlighted something or placed a cursor in the Doc during
  // this session?" If not, Insert falls back to appending at the very end of
  // the document. Persisted in sessionStorage so it survives an extension
  // reload (about:debugging / chrome://extensions) without a page refresh.
  let docInteractionSeen = false;
  try {
    docInteractionSeen = sessionStorage.getItem('icDocInteractionSeen') === '1';
  } catch {}

  function markDocInteraction() {
    if (docInteractionSeen) return;
    docInteractionSeen = true;
    try {
      sessionStorage.setItem('icDocInteractionSeen', '1');
    } catch {}
  }

  function isWithinDocsEditorArea(node) {
    try {
      return Boolean(
        node &&
          node.closest &&
          node.closest('.kix-appview-editor, .kix-appview, .docs-gauge, .kix-canvas-tile-content')
      );
    } catch {
      return false;
    }
  }

  function setSidebarOpen(open) {
    $sidebar.classList.toggle('ic-collapsed', !open);
    $reopen.classList.toggle('ic-visible', !open);
  }
  $collapseBtn.addEventListener('click', () => setSidebarOpen(false));
  $reopen.addEventListener('click', () => setSidebarOpen(true));

  let toastTimer;
  function toast(msg) {
    $toast.textContent = msg;
    $toast.classList.add('ic-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $toast.classList.remove('ic-show'), 2800);
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ─── 4-Layer Hybrid Google Docs Selection Bridge ──────────────────────────
  function readDocsAccessibilityText() {
    const nodes = document.querySelectorAll(
      '.kix-accessibility-region, [role="textbox"], .docs-aria-live-region, .kix-wordhtmlgenerator-word-node'
    );
    const out = [];
    nodes.forEach((n) => {
      const label = n.getAttribute('aria-label');
      if (label && label.trim()) out.push(label.trim());
      else if (n.textContent && n.textContent.trim()) out.push(n.textContent.trim());
    });
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  function buildContextWindow(fullText, claim) {
    if (!fullText) return claim;
    const words = fullText.split(/\s+/).filter(Boolean);
    if (words.length <= 300) return fullText;
    const idx = fullText.toLowerCase().indexOf(claim.toLowerCase().slice(0, 42));
    if (idx === -1) return words.slice(0, 300).join(' ');
    const before = fullText.slice(0, idx).trim().split(/\s+/).slice(-150);
    const after = fullText.slice(idx).trim().split(/\s+/).slice(0, 150);
    return [...before, ...after].join(' ');
  }

  function readFromDocsIframe() {
    const iframe = document.querySelector('iframe.docs-texteventtarget-iframe');
    if (!iframe) return '';
    try {
      const iDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iDoc) return '';
      const sel = iDoc.getSelection?.()?.toString().trim();
      if (sel && sel.length >= 3) return sel;
      const box = iDoc.querySelector('[contenteditable="true"], [role="textbox"]');
      const txt = box?.textContent?.trim() || '';
      if (txt && txt.length >= 3) return txt;
    } catch {}
    return '';
  }

  function hasCanvasSelectionOverlay() {
    const overlays = document.querySelectorAll('.kix-selection-overlay');
    for (const el of overlays) {
      const r = el.getBoundingClientRect();
      if (r.width > 4 && r.height > 4) return true;
    }
    return false;
  }

  async function tryDocsClipboardSync() {
    const iframe = document.querySelector('iframe.docs-texteventtarget-iframe');
    try {
      if (iframe?.contentDocument) {
        iframe.contentDocument.execCommand('copy');
      } else {
        document.execCommand('copy');
      }
      if (navigator.clipboard?.readText) {
        const clip = (await navigator.clipboard.readText()).trim();
        if (clip && clip.length >= 3) return clip;
      }
    } catch {}
    return '';
  }

  function applyCapturedSelection(text) {
    markDocInteraction(); // a real Doc selection existed, so the user has interacted
    lastDetectedClaim = text;
    const fullDoc = readDocsAccessibilityText();
    lastContextWindow = buildContextWindow(fullDoc, text);
    const words = text.split(/\s+/).filter(Boolean).length;

    $selText.textContent = text;
    $selText.className = 'ic-well';
    $selState.textContent = words + 'w captured';
    $useSelBtn.disabled = false;
    $clearSelBtn.disabled = false;
    $pasteBox.value = text;
  }

  async function captureSelection({ allowClipboardSync = false } = {}) {
    try {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) {
        const txt = sel.toString().replace(/\s+/g, ' ').trim();
        if (txt.length >= 3) {
          applyCapturedSelection(txt);
          return;
        }
      }
    } catch {}

    const iframeText = readFromDocsIframe();
    if (iframeText.length >= 3) {
      applyCapturedSelection(iframeText);
      return;
    }

    const overlayActive = hasCanvasSelectionOverlay();
    if (overlayActive && allowClipboardSync) {
      const synced = await tryDocsClipboardSync();
      if (synced.length >= 3) {
        applyCapturedSelection(synced);
        return;
      }
    }

    if (overlayActive && !lastDetectedClaim) {
      $selState.textContent = 'Canvas highlight';
      $selText.textContent =
        'Highlight detected on Google Docs canvas. Click the sync button or press Ctrl+C to pull it into the sidebar.';
      $selText.className = 'ic-well ic-empty';
    }
  }

  let debounceTimer;
  document.addEventListener(
    'mouseup',
    (e) => {
      if (e.target === host || host.contains(e.target)) return;
      if (isWithinDocsEditorArea(e.target)) markDocInteraction();
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => captureSelection({ allowClipboardSync: true }), 180);
    },
    true
  );

  document.addEventListener(
    'keyup',
    (e) => {
      if (e.target === host || host.contains(e.target)) return;
      if (e.shiftKey || e.key.startsWith('Arrow')) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => captureSelection({ allowClipboardSync: false }), 250);
      }
    },
    true
  );

  document.addEventListener(
    'copy',
    (e) => {
      if (e.target === host || host.contains(e.target)) return;
      const direct = e.clipboardData?.getData('text/plain')?.trim();
      if (direct && direct.length >= 3) {
        applyCapturedSelection(direct);
        return;
      }
      setTimeout(async () => {
        try {
          const clip = (await navigator.clipboard.readText()).trim();
          if (clip && clip.length >= 3) applyCapturedSelection(clip);
        } catch {}
      }, 60);
    },
    true
  );

  $syncBtn.addEventListener('click', () => captureSelection({ allowClipboardSync: true }));
  $useSelBtn.addEventListener('click', () => {
    if (!lastDetectedClaim) return;
    $pasteBox.value = lastDetectedClaim;
    toast('Copied selection into Claim box.');
  });
  $clearSelBtn.addEventListener('click', () => {
    lastDetectedClaim = '';
    lastContextWindow = '';
    $pasteBox.value = '';
    $selText.textContent =
      'Highlight any claim in your Google Doc — it will appear here automatically with ±300 words of context.';
    $selText.className = 'ic-well ic-empty';
    $selState.textContent = 'Ready to capture';
    $useSelBtn.disabled = true;
    $clearSelBtn.disabled = true;
    $results.innerHTML = '';
    $noticeMount.innerHTML = '';
  });

  // ─── Google Docs Insertion Engine ──────────────────────────────────────────
  // Inserts the in-text citation at the right spot with this priority:
  //   1. right after the last highlighted letter (the text that was searched),
  //   2. at the caret, if the user placed one,
  //   3. at the very end of the document, if neither exists.
  //
  // Why the old approach failed: dispatching a synthetic ClipboardEvent('paste')
  // on Docs' hidden iframe does nothing — Google Docs ignores untrusted
  // (isTrusted === false) synthetic events. Instead we drive the same trusted
  // input pipeline real keystrokes use: focus Docs' hidden editing surface,
  // put the caret where we want it, then execCommand('insertText'), which
  // fires real beforeinput/input events that Docs processes natively.
  // Every attempt is verified against the Doc's accessibility text, and the
  // citation is always on the clipboard as a safety net.

  const INSERT_LEADING_SPACE = true; // keeps "…convenience.(Yeung, 2008)" from happening

  function getDocsInsertTarget() {
    const iframe = document.querySelector('iframe.docs-texteventtarget-iframe');
    if (!iframe) return null;
    try {
      const iDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iDoc || !iDoc.body) return null;
      const editable = iDoc.querySelector('[contenteditable="true"]') || iDoc.body;
      return { iframe, iDoc, iWin: iframe.contentWindow, editable };
    } catch {
      return null;
    }
  }

  function iframeSelection(t) {
    try {
      return (t && (t.iDoc.getSelection?.() || t.iWin?.getSelection?.())) || null;
    } catch {
      return null;
    }
  }

  function fireKey(target, key, keyCode, opts = {}) {
    try {
      const ev = new KeyboardEvent('keydown', {
        key,
        code: opts.code || key,
        bubbles: true,
        cancelable: true,
        composed: true,
        ctrlKey: Boolean(opts.ctrl),
        altKey: Boolean(opts.alt),
        shiftKey: Boolean(opts.shift),
        metaKey: Boolean(opts.meta),
      });
      // keyCode/which are read-only in the constructor init — shadow them so
      // legacy key pipelines (Docs reads keyCode) still see the right value.
      Object.defineProperty(ev, 'keyCode', { get: () => keyCode });
      Object.defineProperty(ev, 'which', { get: () => keyCode });
      target.dispatchEvent(ev);
      return true;
    } catch {
      return false;
    }
  }

  // What selection state is the Doc in right now?
  // → { type: 'highlight' | 'caret' | 'none', via, text }
  function liveSelection() {
    const t = getDocsInsertTarget();
    try {
      const sel = t ? iframeSelection(t) : null;
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        const txt = (sel.toString() || '').trim();
        if (txt.length >= 1) return { type: 'highlight', via: 'iframe', text: txt };
      }
    } catch {}
    try {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        const txt = (sel.toString() || '').trim();
        if (txt.length >= 1) return { type: 'highlight', via: 'main', text: txt };
      }
    } catch {}
    // Canvas-rendered Docs paints the blue highlight as an overlay, not a DOM
    // selection — if that overlay is visible, a highlight is active.
    if (hasCanvasSelectionOverlay()) {
      return { type: 'highlight', via: 'overlay', text: lastDetectedClaim || '' };
    }
    try {
      const sel = t ? iframeSelection(t) : null;
      if (sel && sel.rangeCount > 0 && sel.isCollapsed) return { type: 'caret', via: 'iframe', text: '' };
    } catch {}
    return { type: 'none', via: '', text: '' };
  }

  // After our collapse attempts, is every visible selection gone? We refuse to
  // insert while a highlight is still active — typing over a selection would
  // REPLACE the user's highlighted sentence.
  function docSelectionCollapsedNow({ ignoreIframe = false } = {}) {
    if (hasCanvasSelectionOverlay()) return false;
    try {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) return false;
    } catch {}
    if (!ignoreIframe) {
      const t = getDocsInsertTarget();
      try {
        const sel = t ? iframeSelection(t) : null;
        if (sel && sel.rangeCount > 0 && !sel.isCollapsed) return false;
      } catch {}
    }
    return true;
  }

  // Character immediately before the caret, if the hidden editor exposes one.
  // Used for smart spacing. Returns null when unknown, '' when the caret sits
  // at the very start of the buffer.
  function charBeforeCaret(t) {
    try {
      const sel = iframeSelection(t);
      if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
        const range = sel.getRangeAt(0).cloneRange();
        range.setStart(range.startContainer, Math.max(0, range.startOffset - 1));
        return range.toString();
      }
    } catch {}
    return null;
  }

  // Best-effort pre-flight for the end-of-document mode: does the caret look
  // like it sits at the end of the Doc right now? true / false / null (unknown
  // — hidden buffer doesn't expose context around the caret).
  function caretLooksAtEnd(t) {
    const txt = docTextNow();
    if (!txt) return null;
    const prev = charBeforeCaret(t);
    if (prev === null) return null;
    if (prev === '') return false; // caret at the very start of the buffer
    const lastChar = txt.replace(/\s+$/, '').slice(-1);
    return prev === lastChar;
  }

  function normalizeDocText(s) {
    return String(s || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function docTextNow() {
    return normalizeDocText(readDocsAccessibilityText());
  }

  function countOccurrences(hay, needle) {
    if (!hay || !needle) return 0;
    let n = 0;
    let i = hay.indexOf(needle);
    while (i !== -1) {
      n++;
      i = hay.indexOf(needle, i + needle.length);
    }
    return n;
  }

  // Distinctive tail of the citation, used to detect it in the Doc's text.
  function snippetOf(text, len = 14) {
    return normalizeDocText(text).slice(-len);
  }

  function isNearEnd(txt, snippet) {
    const idx = txt.lastIndexOf(snippet);
    if (idx === -1) return false;
    return idx >= txt.length - snippet.length - 8;
  }

  // Poll the Doc's accessibility text until the insertion is reflected.
  // → { ok, readable, replaced, wrongPlace }
  async function verifyInserted(citation, { beforeText = '', claimTail = '', nearEnd = false } = {}) {
    const before = normalizeDocText(beforeText);
    if (!before) return { ok: true, readable: false, replaced: false, wrongPlace: false };
    const snippet = snippetOf(citation, 14);
    const beforeCount = countOccurrences(before, snippet);
    const claim = normalizeDocText(claimTail).slice(-24);
    const claimWasThere = Boolean(claim) && before.includes(claim);

    const check = () => {
      const txt = docTextNow();
      if (!txt) return 'pending';
      if (countOccurrences(txt, snippet) <= beforeCount) return 'pending';
      if (claimWasThere && !txt.includes(claim)) return 'replaced';
      if (nearEnd && !isNearEnd(txt, snippet)) return 'wrong-place';
      return 'ok';
    };

    for (let i = 0; i < 9; i++) {
      const r = check();
      if (r === 'ok') return { ok: true, readable: true, replaced: false, wrongPlace: false };
      if (r === 'replaced') return { ok: false, readable: true, replaced: true, wrongPlace: false };
      if (r === 'wrong-place') return { ok: false, readable: true, replaced: false, wrongPlace: true };
      await new Promise((res) => setTimeout(res, 160));
    }
    const r = check();
    if (r === 'ok') return { ok: true, readable: true, replaced: false, wrongPlace: false };
    if (r === 'replaced') return { ok: false, readable: true, replaced: true, wrongPlace: false };
    if (r === 'wrong-place') return { ok: false, readable: true, replaced: false, wrongPlace: true };
    return { ok: false, readable: true, replaced: false, wrongPlace: false };
  }

  // Collapse an active highlight so the caret sits right after its last letter.
  async function collapseHighlightToEnd(t, via) {
    // 1) Ask Docs' own key pipeline — ArrowRight collapses a selection to its end.
    fireKey(t.editable, 'ArrowRight', 39);
    // 2) Belt & suspenders: collapse the DOM selections directly (Docs listens
    //    for selectionchange in its hidden editor for IME support).
    try {
      const sel = iframeSelection(t);
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) sel.collapseToEnd();
    } catch {}
    try {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) sel.collapseToEnd();
    } catch {}
    // 3) Give Docs a beat to sync its model and re-render the canvas overlay.
    await new Promise((r) => setTimeout(r, 240));
    return docSelectionCollapsedNow({ ignoreIframe: via === 'overlay' });
  }

  // Fire a shortcut with both Ctrl (Windows/Linux) and Meta (macOS) modifiers,
  // since Docs binds e.g. "jump to end" to Cmd+End on Mac and Ctrl+End elsewhere.
  function fireCtrlKey(target, key, keyCode) {
    const a = fireKey(target, key, keyCode, { ctrl: true });
    const b = fireKey(target, key, keyCode, { meta: true });
    return a || b;
  }

  async function moveCaretToEndOfDoc(t) {
    fireCtrlKey(t.editable, 'End', 35); // Ctrl+End / Cmd+End — end of document
    await new Promise((r) => setTimeout(r, 240));
  }

  // Last-resort caret placement: synthesize a click at the tail of the last
  // rendered line so Docs drops the caret near the end of the document.
  function clickNearEndOfDoc() {
    const editor =
      document.querySelector('.kix-appview-editor') ||
      document.querySelector('.kix-appview') ||
      document.body;
    let anchor = null;
    for (const selQ of ['.kix-paragraphrenderer', '.kix-lineview']) {
      const nodes = document.querySelectorAll(selQ);
      if (nodes.length) {
        anchor = nodes[nodes.length - 1];
        break;
      }
    }
    if (!anchor) {
      const pages = document.querySelectorAll('.kix-page');
      if (pages.length) anchor = pages[pages.length - 1];
    }
    if (!anchor) return false;
    const rect = anchor.getBoundingClientRect();
    if (!rect || rect.height < 2) return false;
    const x = Math.max(rect.left + 8, rect.right - 16);
    const y = Math.min(rect.bottom - 8, rect.top + rect.height / 2);
    const base = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0,
      buttons: 1,
    };
    const seq = [];
    if (typeof PointerEvent === 'function') {
      seq.push(['pointerdown', PointerEvent], ['pointerup', PointerEvent]);
    }
    seq.push(['mousedown', MouseEvent], ['mouseup', MouseEvent], ['click', MouseEvent]);
    for (const [type, Ctor] of seq) {
      try {
        editor.dispatchEvent(new Ctor(type, base));
      } catch {}
    }
    return true;
  }

  // The actual insert: execCommand('insertText') on Docs' hidden editor (the
  // trusted pipeline keystrokes use), then a synthetic paste event as a legacy
  // fallback. Callers verify the result against the Doc's text.
  function tryInsertText(t, text) {
    try {
      t.iWin?.focus?.();
      t.editable?.focus?.();
    } catch {}
    try {
      if (t.iDoc.execCommand('insertText', false, text)) return true;
    } catch {}
    try {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      const pasteEvt = new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
      });
      t.editable.dispatchEvent(pasteEvt);
      return true; // unverifiable — callers confirm via the Doc's text
    } catch {}
    return false;
  }

  let insertInFlight = false;

  async function insertCitationIntoDocs(inlineText, source) {
    if (insertInFlight) return; // guard against double-click double-inserts
    insertInFlight = true;
    try {
      await runInsert(inlineText, source);
    } finally {
      insertInFlight = false;
    }
  }

  async function runInsert(inlineText, source) {
    // Safety net: no matter what happens below, the citation is on the clipboard.
    try {
      await navigator.clipboard.writeText(inlineText);
    } catch {}

    const t = getDocsInsertTarget();
    if (!t) {
      toast('Citation copied (' + inlineText + ') — press Ctrl+V in your Doc.');
      return;
    }

    const beforeText = docTextNow();
    try {
      t.iWin?.focus?.();
      t.editable?.focus?.();
    } catch {}
    await new Promise((r) => setTimeout(r, 140));

    // Priority 1: active highlight → insert right after its last letter.
    // Priority 2: caret the user placed → insert at the caret.
    // Priority 3: neither → append at the very end of the document.
    const sel = liveSelection();
    const mode =
      sel.type === 'highlight' ? 'highlight' : sel.type === 'caret' && docInteractionSeen ? 'caret' : 'end';

    let done = '';
    let status = null;

    if (mode === 'highlight') {
      const claimTail = sel.text || lastDetectedClaim || '';
      const collapsed = await collapseHighlightToEnd(t, sel.via);
      if (collapsed) {
        const prevChar = charBeforeCaret(t);
        const needSpace = prevChar === null ? INSERT_LEADING_SPACE : !/\s/.test(prevChar);
        const citation = (needSpace ? ' ' : '') + inlineText;
        const attempted = tryInsertText(t, citation);
        status = attempted
          ? await verifyInserted(citation, { beforeText, claimTail })
          : { ok: false, readable: true, replaced: false, wrongPlace: false };
        if (status.ok) {
          done = 'right after your highlighted text';
        } else if (status.replaced) {
          // The insert replaced the highlighted sentence — undo it and keep
          // the clipboard copy instead of destroying the user's text.
          fireCtrlKey(t.editable, 'z', 90);
          await new Promise((r) => setTimeout(r, 300));
        }
      }
      if (!done) {
        toast(
          "Couldn't auto-place the citation while the highlight is active — it's copied. " +
            'Click just after the highlighted text and press Ctrl+V.'
        );
        return;
      }
    } else if (mode === 'caret') {
      const prevChar = charBeforeCaret(t);
      const needSpace = prevChar === null ? INSERT_LEADING_SPACE : !/\s/.test(prevChar);
      const citation = (needSpace ? ' ' : '') + inlineText;
      const attempted = tryInsertText(t, citation);
      status = attempted
        ? await verifyInserted(citation, { beforeText })
        : { ok: false, readable: false, replaced: false, wrongPlace: false };
      if (status.ok) done = 'at your cursor';
    } else {
      // 'end' — jump to the end of the document, then insert. Pre-flight the
      // caret position so a misplaced insert never happens in the first place.
      await moveCaretToEndOfDoc(t);
      let caretOk = await caretLooksAtEnd(t);
      if (caretOk === false) {
        // Docs ignored Ctrl+End (or has no usable caret) → click at the tail
        // of the last rendered line and check again.
        const clicked = clickNearEndOfDoc();
        if (clicked) {
          await new Promise((r) => setTimeout(r, 260));
          caretOk = await caretLooksAtEnd(t);
        }
      }
      const citation = (INSERT_LEADING_SPACE ? ' ' : '') + inlineText;
      const attempted = tryInsertText(t, citation);
      status = attempted
        ? await verifyInserted(citation, { beforeText, nearEnd: true })
        : { ok: false, readable: true, replaced: false, wrongPlace: false };
      if (status.ok) done = 'at the end of your document';
    }

    if (done) {
      toast((source?.verified ? 'Inserted verified citation ' : 'Inserted ') + inlineText + ' ' + done + '.');
      return;
    }

    if (status && status.wrongPlace) {
      toast(
        'Docs placed the citation at your last cursor position instead of the end. ' +
          'Press Ctrl+Z to undo, then Ctrl+V at the end — the citation is on the clipboard.'
      );
      return;
    }
    toast(
      "Couldn't auto-insert into Docs — citation copied (" + inlineText + '). Click in the Doc and press Ctrl+V.'
    );
  }

  const QUOTE_KICKERS = {
    'ai-selected': 'AI-Selected Quote · your key',
    'abstract-sentence': 'Best-Matching Abstract Sentence',
    'notebook-passage': 'Notebook Excerpt',
  };

  function renderResults(sources, meta) {
    const notice = typeof meta === 'string' ? meta : (meta && meta.notebookFallbackNotice) || null;
    $noticeMount.innerHTML = notice
      ? '<div class="ic-notice">' + escapeHtml(notice) + '</div>'
      : '';

    if (!sources || !sources.length) {
      $results.innerHTML =
        '<div class="ic-card"><div class="ic-well ic-empty">No matching scholarly sources were found. Try refining the claim.</div></div>';
      return;
    }

    const style = $styleSel.value || 'apa';
    const pipeline =
      meta && typeof meta === 'object'
        ? [
            meta.providerUsed || '',
            Array.isArray(meta.queriesUsed) && meta.queriesUsed.length
              ? 'queries: ' + meta.queriesUsed.map((q) => '"' + q + '"').join(' · ')
              : '',
          ]
            .filter(Boolean)
            .join(' — ')
        : '';

    $results.innerHTML =
      '<div class="ic-results-header"><span class="ic-section-title">Candidate Sources (' +
      sources.length +
      ')</span><span class="ic-meta-mono">Crossref DOI gated</span></div>' +
      (pipeline ? '<div class="ic-pipeline-line">' + escapeHtml(pipeline) + '</div>' : '');

    sources.forEach((src, idx) => {
      const card = document.createElement('article');
      card.className = 'ic-card';
      const authors = (src.authors || [])
        .slice(0, 3)
        .map((a) => (a.given ? a.given + ' ' + a.family : a.family))
        .filter(Boolean)
        .join(', ');
      const authorSuffix = (src.authors || []).length > 3 ? ' et al.' : '';
      const inlineText = window.IntelliCiteFormatter.formatInline(src, style);
      const bibText = window.IntelliCiteFormatter.format(src, style);
      const quote = src.quote || window.IntelliCiteFormatter.pullQuote(src.abstract, 240);
      const kicker =
        src.origin === 'notebook'
          ? 'Notebook Excerpt'
          : QUOTE_KICKERS[src.quoteOrigin] || (quote ? 'Abstract Excerpt' : 'Quote Unavailable');
      const matchChip =
        typeof src.alignmentScore === 'number' && src.alignmentScore > 0
          ? '<span class="ic-match-chip">' + (src.quoteOrigin === 'ai-selected' ? 'AI match ' : 'Match ') + src.alignmentScore + '%</span>'
          : '';
      const reasonLine = src.relevanceReason
        ? '<div class="ic-reason-line">' + ICON_SEARCH + '<span><b>Why it matches:</b> ' + escapeHtml(src.relevanceReason) + '</span></div>'
        : '';

      card.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:4px;">
          <h3 class="ic-result-title">${escapeHtml(src.title)}</h3>
          <div class="ic-result-meta">
            ${escapeHtml(authors + authorSuffix)}${src.year ? ' · ' + escapeHtml(src.year) : ''}${src.venue ? ' · ' + escapeHtml(src.venue) : ''}
          </div>
        </div>

        <div class="ic-verify-line ${src.verified ? 'verified' : 'unverified'}" style="${matchChip ? 'justify-content:space-between;' : ''}">
          <span style="display:inline-flex;align-items:center;gap:5px;">${src.verified ? ICON_VERIFIED + '<span>Crossref Verified</span>' : ICON_WARN + '<span>Unverified · ' + escapeHtml(src.verificationReason || 'No DOI resolved') + '</span>'}</span>
          ${matchChip}
        </div>

        ${reasonLine}

        <div class="ic-quote-box">
          <div class="ic-quote-kicker">${ICON_QUOTE}<span>${escapeHtml(kicker)}</span></div>
          ${
            quote
              ? '<p class="ic-quote-text">“' + escapeHtml(quote) + '”</p>'
              : '<p class="ic-result-meta">No abstract was returned by the publisher index for quote extraction.</p>'
          }
        </div>

        <div class="ic-actions-row">
          <button class="ic-btn-primary-sm" data-action="insert" data-idx="${idx}">Insert ${escapeHtml(inlineText)}</button>
          <button class="ic-btn-tonal" data-action="copy" data-idx="${idx}">Copy</button>
          ${src.doi ? '<a class="ic-btn-text" href="https://doi.org/' + escapeHtml(src.doi) + '" target="_blank" rel="noreferrer">Open DOI ↗</a>' : ''}
        </div>

        <details class="ic-bib-details">
          <summary>Formatted ${style.toUpperCase()} Reference</summary>
          <div class="ic-bib-pre">${escapeHtml(bibText)}</div>
        </details>
      `;
      $results.appendChild(card);
    });

    $results.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.getAttribute('data-idx'));
        const src = sources[idx];
        if (!src) return;
        const styleNow = $styleSel.value || 'apa';
        if (btn.getAttribute('data-action') === 'insert') {
          await insertCitationIntoDocs(window.IntelliCiteFormatter.formatInline(src, styleNow), src);
        } else {
          const bib = window.IntelliCiteFormatter.format(src, styleNow);
          try {
            await navigator.clipboard.writeText(bib);
            toast('Formatted citation copied.');
          } catch {}
        }
      });
    });
  }

  $styleSel.addEventListener('change', () => {
    if (lastResults.length) renderResults(lastResults, lastMeta);
  });

  async function runFindSource(claimOverride) {
    const claim = (typeof claimOverride === 'string' ? claimOverride : $pasteBox.value || lastDetectedClaim).trim();
    if (!claim) {
      toast('Highlight text in your Doc or paste a claim first.');
      setSidebarOpen(true);
      $pasteBox.focus();
      return;
    }
    setSidebarOpen(true);
    $findBtn.disabled = true;
    $findBtn.innerHTML = '<span class="ic-spinner"></span><span>Searching &amp; Verifying DOIs...</span>';
    $noticeMount.innerHTML = '';

    try {
      const notebookSources = await loadUploadedSources();
      const resp = await browser.runtime.sendMessage({
        type: 'SEARCH_SOURCES',
        claim,
        context: lastContextWindow || claim,
        notebookSources,
        backendUrl: savedBackendUrl,
        byok: savedByok,
      });
      if (!resp || resp.error) {
        $noticeMount.innerHTML =
          '<div class="ic-notice ic-err">' + escapeHtml(resp?.error || 'Search failed.') + '</div>';
      } else {
        lastResults = resp.sources || [];
        lastMeta = resp;
        renderResults(lastResults, lastMeta);
      }
    } catch (err) {
      $noticeMount.innerHTML =
        '<div class="ic-notice ic-err">' + escapeHtml(err?.message || 'Extension error.') + '</div>';
    } finally {
      $findBtn.disabled = false;
      $findBtn.innerHTML = ICON_SEARCH + '<span>Find Source</span>';
    }
  }

  $findBtn.addEventListener('click', () => runFindSource());

  browser.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'CONTEXT_MENU_FIND_SOURCE' && msg.claim) {
      $pasteBox.value = msg.claim;
      applyCapturedSelection(msg.claim);
      runFindSource(msg.claim);
    } else if (msg?.type === 'OPEN_BYOK_MODAL') {
      $modal.hidden = false;
    }
  });

  async function loadUploadedSources() {
    try {
      const data = await browser.storage.local.get('sources');
      return data.sources || [];
    } catch {
      return [];
    }
  }

  async function saveUploadedSources(sources) {
    try {
      await browser.storage.local.set({ sources });
    } catch {}
  }

  function renderSourcesList(sources) {
    $sourcesCount.textContent = 'My Sources (' + sources.length + ')';
    if (!sources.length) {
      $sourcesList.innerHTML =
        '<div class="ic-well ic-empty" style="font-style:normal;font-size:12px;">No personal PDFs or notes uploaded. IntelliCite will search Semantic Scholar and Crossref automatically.</div>';
      return;
    }
    $sourcesList.innerHTML = '';
    sources.forEach((src, idx) => {
      const row = document.createElement('div');
      row.className = 'ic-source-item';
      row.innerHTML = `
        <div style="min-width:0;flex:1;">
          <div class="ic-source-name">${escapeHtml(src.name)}</div>
          <div class="ic-source-meta">${src.textSnippet ? 'Text indexed' : 'Metadata stored'} · ${Math.max(1, Math.round((src.size || 1024) / 1024))} KB</div>
        </div>
        <button class="ic-btn-text" data-remove-src="${idx}" style="color:#b91c1c;">Remove</button>
      `;
      $sourcesList.appendChild(row);
    });
    $sourcesList.querySelectorAll('[data-remove-src]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const current = await loadUploadedSources();
        current.splice(Number(btn.getAttribute('data-remove-src')), 1);
        await saveUploadedSources(current);
        renderSourcesList(current);
      });
    });
  }

  async function handleFiles(files) {
    const current = await loadUploadedSources();
    for (const file of files) {
      if (!file || file.size > 10 * 1024 * 1024) continue;
      let textSnippet = '';
      if (/\.(txt|md|html|htm)$/i.test(file.name)) {
        try {
          textSnippet = await file.slice(0, 12000).text();
        } catch {}
      }
      current.push({
        name: file.name,
        size: file.size,
        addedAt: new Date().toISOString(),
        textSnippet,
      });
    }
    await saveUploadedSources(current);
    renderSourcesList(current);
    toast('Updated My Sources.');
  }

  $uploadBtn.addEventListener('click', () => $fileInput.click());
  $fileInput.addEventListener('change', () => {
    if ($fileInput.files?.length) handleFiles(Array.from($fileInput.files));
    $fileInput.value = '';
  });
  $sourcesList.addEventListener('dragover', (e) => {
    e.preventDefault();
    $sourcesList.classList.add('ic-drag-over');
  });
  $sourcesList.addEventListener('dragleave', () => $sourcesList.classList.remove('ic-drag-over'));
  $sourcesList.addEventListener('drop', (e) => {
    e.preventDefault();
    $sourcesList.classList.remove('ic-drag-over');
    if (e.dataTransfer?.files?.length) handleFiles(Array.from(e.dataTransfer.files));
  });

  $settingsBtn.addEventListener('click', () => { $modal.hidden = false; });
  $modalClose.addEventListener('click', () => { $modal.hidden = true; });
  $cancelModalBtn.addEventListener('click', () => { $modal.hidden = true; });
  $modal.addEventListener('click', (e) => {
    if (e.target === $modal) $modal.hidden = true;
  });

  async function loadSettings() {
    try {
      const data = await browser.storage.local.get(['byok', 'backendUrl']);
      if (data.backendUrl) savedBackendUrl = data.backendUrl;
      if (data.byok) savedByok = { ...savedByok, ...data.byok };
      $backendUrl.value = savedBackendUrl;
      $byokEnabled.checked = Boolean(savedByok.enabled);
      $byokUrl.value = savedByok.baseUrl || '';
      $byokModel.value = savedByok.model || 'gpt-4o-mini';
      $byokKey.value = savedByok.apiKey || '';
      $byokLabel.textContent = savedByok.enabled
        ? 'BYOK: ' + (savedByok.model || 'Custom')
        : 'AI: On-device Alignment Engine';
    } catch {}
  }

  $saveBtn.addEventListener('click', async () => {
    savedBackendUrl = $backendUrl.value.trim() || DEFAULT_BACKEND;
    savedByok = {
      enabled: $byokEnabled.checked,
      baseUrl: $byokUrl.value.trim(),
      model: $byokModel.value.trim() || 'gpt-4o-mini',
      apiKey: $byokKey.value.trim(),
    };
    await browser.storage.local.set({ byok: savedByok, backendUrl: savedBackendUrl });
    $byokLabel.textContent = savedByok.enabled
      ? 'BYOK: ' + savedByok.model
      : 'AI: On-device Alignment Engine';
    $modal.hidden = true;
    toast('Settings saved.');
  });

  $testBtn.addEventListener('click', async () => {
    $testResult.className = 'ic-probe-box ic-show';
    $testResult.textContent = 'Testing endpoint...';
    $testBtn.disabled = true;
    try {
      const r = await browser.runtime.sendMessage({
        type: 'BYOK_TEST',
        baseUrl: $byokUrl.value,
        apiKey: $byokKey.value,
        model: $byokModel.value,
      });
      $testResult.className = 'ic-probe-box ic-show ' + (r.ok ? 'ic-ok' : 'ic-fail');
      $testResult.textContent = r.message;
    } catch (err) {
      $testResult.className = 'ic-probe-box ic-show ic-fail';
      $testResult.textContent = err?.message || 'Probe failed.';
    } finally {
      $testBtn.disabled = false;
    }
  });

  loadSettings();
  loadUploadedSources().then(renderSourcesList);
  setTimeout(() => setSidebarOpen(true), 250);

  // Debug / test hook — lets the team poke the insertion engine from the
  // console on a real Doc (window.__IntelliCiteDebug.liveSelection()) and lets
  // the offline mock-Docs test suite drive insertCitationIntoDocs directly.
  try {
    window.__IntelliCiteDebug = {
      insertCitationIntoDocs,
      liveSelection,
      getDocsInsertTarget,
      docTextNow,
      docSelectionCollapsedNow,
      get docInteractionSeen() {
        return docInteractionSeen;
      },
      set docInteractionSeen(v) {
        docInteractionSeen = Boolean(v);
      },
    };
  } catch {}
})();
