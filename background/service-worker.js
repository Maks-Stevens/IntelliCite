// background/service-worker.js
// IntelliCite Agent Orchestrator (Chrome MV3 + Firefox compatible).
//
// Three-tier AI source finding — every tier queries the real scholarly databases
// (Semantic Scholar + Crossref) and returns ranked candidates with a usable quote:
//
//   Tier 1 — IntelliCite AI server (Gemini planning + PDF RAG), when reachable.
//   Tier 2 — BYOK: the user's own OpenAI-compatible key plans the queries AND
//            selects verbatim quotes + relevance reasons for each candidate.
//   Tier 3 — Standalone alignment engine (no key, always available): keyword query
//            planning, lexical alignment scoring (title + abstract coverage,
//            search-rank and citation-count signals), and sentence-level quote
//            extraction that pulls the abstract sentence best matching the claim.
//
// All results pass the Crossref DOI verification gate before display.

if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  self.browser = chrome;
}

(function () {
  'use strict';

  const DEFAULT_BACKEND = 'https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app';
  const CROSSREF_BASE = 'https://api.crossref.org';
  const SEMSCHOLAR_BASE = 'https://api.semanticscholar.org/graph/v1';
  const OPENALEX_BASE = 'https://api.openalex.org';
  const CONTACT_EMAIL = 'intellicite-dev@prv201-team029.example';

  const STOP_WORDS = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'than', 'that', 'this', 'these', 'those',
    'in', 'on', 'at', 'by', 'for', 'of', 'to', 'from', 'with', 'as', 'is', 'are', 'was', 'were',
    'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
    'should', 'may', 'might', 'can', 'it', 'its', 'they', 'their', 'we', 'our', 'you', 'your',
    'one', 'ones', "one's", 'own', 'never', 'really', 'rather', 'even', 'also', 'such', 'very',
    'today', "today's", 'given', 'cost', 'more', 'most', 'much', 'many', 'into', 'over', 'when',
    'there', 'here', 'what', 'which', 'who', 'whom', 'how', 'why', 'not', 'no', 'yes', 'so',
    'because', 'while', 'during', 'before', 'after', 'between', 'about', 'against', 'through'
  ]);

  // ─────────────────────────────────────────────────────────────────
  // Tokenization + light stemming (shared by scoring & quote engine)
  // ─────────────────────────────────────────────────────────────────

  function stem(token) {
    let t = token;
    if (t.length > 4 && t.endsWith('ies')) return t.slice(0, -3) + 'y';
    if (t.length > 4 && (t.endsWith('sses') || t.endsWith('shes') || t.endsWith('ches') || t.endsWith('xes'))) {
      return t.slice(0, -2);
    }
    if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss') && !t.endsWith('us') && !t.endsWith('is')) {
      t = t.slice(0, -1);
    }
    if (t.length > 5 && t.endsWith('ing')) t = t.slice(0, -3);
    else if (t.length > 4 && t.endsWith('ed')) t = t.slice(0, -2);
    return t;
  }

  function normalizeWord(w) {
    return w.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9-]/g, '');
  }

  function tokenize(text) {
    const out = new Set();
    if (!text || typeof text !== 'string') return out;
    for (const raw of text.split(/\s+/)) {
      const w = normalizeWord(raw);
      if (w.length > 2 && w.length < 40 && !STOP_WORDS.has(w) && !/^\d+$/.test(w)) {
        out.add(stem(w));
      }
    }
    return out;
  }

  function extractFocusedQuery(claim) {
    const tokens = claim
      .toLowerCase()
      .replace(/[’']/g, "'")
      .replace(/[^a-z0-9\s'-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
    const unique = [];
    for (const t of tokens) {
      if (!unique.includes(t)) unique.push(t);
      if (unique.length >= 7) break;
    }
    return unique.length >= 2 ? unique.join(' ') : claim;
  }

  // Local query plan when no BYOK key: focused keywords + capped claim phrase.
  function planLocalQueries(claim) {
    const focused = extractFocusedQuery(claim);
    const capped = claim.split(/\s+/).slice(0, 12).join(' ');
    const queries = [focused];
    if (capped && capped.toLowerCase() !== focused.toLowerCase()) queries.push(capped);
    return queries;
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async function fetchWithRetry(url, opts, retries = 2, timeoutMs = 7000, backoffMs = 450) {
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...(opts || {}), signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) return res;
        if ((res.status === 429 || res.status >= 500) && attempt < retries) {
          await sleep(backoffMs * Math.pow(2, attempt));
          continue;
        }
        return res;
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        if (attempt < retries) {
          await sleep(backoffMs * Math.pow(2, attempt));
          continue;
        }
        throw err;
      }
    }
    throw lastErr || new Error('Network request failed');
  }

  function stripXml(xml) {
    if (!xml) return '';
    return xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // ─────────────────────────────────────────────────────────────────
  // Alignment engine: score how well a candidate matches the claim
  // ─────────────────────────────────────────────────────────────────

  function scoreCoverage(claimTokens, title, abstract) {
    if (!claimTokens || !claimTokens.size) return { frac: 0, hits: 0, total: 0, tHits: 0, aHits: 0, conceptHits: 0 };
    const titleTokens = tokenize(title);
    const absTokens = tokenize(abstract);
    let tHits = 0;
    let aHits = 0;
    let conceptHits = 0; // distinct claim concepts found anywhere (no double counting)
    for (const t of claimTokens) {
      const inTitle = titleTokens.has(t);
      const inAbs = absTokens.has(t);
      if (inTitle) tHits++;
      if (inAbs) aHits++;
      if (inTitle || inAbs) conceptHits++;
    }
    const total = claimTokens.size;
    // A concept found in the title is strong evidence; in the abstract, weaker.
    const frac = Math.min(1, (tHits * 2 + aHits) / (total * 3));
    return { frac, hits: conceptHits, total, tHits, aHits, conceptHits };
  }

  function computeAlignment(claimTokens, item, listPosition, listSize) {
    const cov = scoreCoverage(claimTokens, item.title, item.abstract);
    const rankBoost = listSize > 1 ? (1 - listPosition / listSize) * 0.6 : 0;
    const cc = Number(item.citationCount) || 0;
    const citeBoost = cc > 0 ? Math.min(0.8, Math.log10(1 + cc) / 8) : 0;
    const verifiedBoost = item.verified ? 0.15 : 0;
    const key = cov.frac * 2.2 + rankBoost + citeBoost + verifiedBoost;
    const alignmentScore = Math.round(Math.min(98, cov.frac * 100));
    let matchNote = '';
    if (cov.total > 0) {
      matchNote =
        'Matches ' + cov.conceptHits + '/' + cov.total + ' claim concepts' +
        (cov.tHits ? ' (' + cov.tHits + ' in title)' : '') + '.';
    }
    return { key, alignmentScore, matchNote, cov };
  }

  // ─────────────────────────────────────────────────────────────────
  // Quote engine: pull the passage that best supports the claim
  // ─────────────────────────────────────────────────────────────────

  function splitSentences(text) {
    if (!text) return [];
    const clean = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    try {
      return clean
        .split(/(?<=[.!?])\s+(?=[A-Z0-9"([])/)
        .map((s) => s.trim())
        .filter((s) => s.length > 25);
    } catch (_) {
      // Very old engines without lookbehind: fall back to naive split.
      return clean.split(/(?:\.\s+|\.\s*$)/).map((s) => s.trim()).filter((s) => s.length > 25);
    }
  }

  function extractBestPassage(claimTokens, text, maxLen) {
    maxLen = maxLen || 280;
    const sentences = splitSentences(text);
    if (!sentences.length) {
      // No sentence structure — return the leading window.
      const flat = (text || '').replace(/\s+/g, ' ').trim();
      if (!flat) return { quote: '', score: 0 };
      return { quote: flat.slice(0, maxLen).replace(/\s+\S*$/, '') + (flat.length > maxLen ? '…' : ''), score: 0.05 };
    }
    if (!claimTokens || !claimTokens.size) {
      return { quote: sentences[0].slice(0, maxLen), score: 0 };
    }
    let best = { idx: -1, score: -1 };
    sentences.forEach((s, idx) => {
      const sTokens = tokenize(s);
      if (!sTokens.size) return;
      let overlap = 0;
      for (const t of claimTokens) if (sTokens.has(t)) overlap++;
      let score = overlap / claimTokens.size;
      if (s.length >= 80 && s.length <= 320) score += 0.12; // prefer readable sentences
      if (s.length > 400) score -= 0.05;
      if (score > best.score) best = { idx, score };
    });
    if (best.idx < 0) return { quote: sentences[0].slice(0, maxLen), score: 0 };
    let quote = sentences[best.idx];
    // If the best sentence is very short, extend with the next one for context.
    if (quote.length < 90 && best.idx + 1 < sentences.length && quote.length + sentences[best.idx + 1].length + 1 <= maxLen + 60) {
      quote = quote + ' ' + sentences[best.idx + 1];
    }
    if (quote.length > maxLen + 60) {
      quote = quote.slice(0, maxLen + 60).replace(/\s+\S*$/, '') + '…';
    }
    return { quote, score: Math.max(0, best.score) };
  }

  function normalizeForContainment(s) {
    return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function quoteIsVerbatim(quote, abstract) {
    if (!quote || !abstract) return false;
    const q = normalizeForContainment(quote);
    const a = normalizeForContainment(abstract);
    return q.length >= 25 && q.length <= 1200 && a.includes(q);
  }

  // ─────────────────────────────────────────────────────────────────
  // Normalizers for the scholarly databases
  // ─────────────────────────────────────────────────────────────────

  function normalizeCrossrefWork(w) {
    const authors = (w.author || []).map((a) => ({
      family: (a.family || a.name || '').trim(),
      given: (a.given || '').trim(),
    }));
    const yearParts =
      w['published-print']?.['date-parts']?.[0] ||
      w['published-online']?.['date-parts']?.[0] ||
      w.issued?.['date-parts']?.[0];
    return {
      id: 'crossref-' + (w.DOI || w.title?.[0] || Math.random()),
      source: 'crossref',
      origin: 'scholarly',
      title: (w.title && w.title[0]) || 'Untitled',
      authors,
      year: yearParts?.[0] ? String(yearParts[0]) : '',
      venue: (w['container-title'] && w['container-title'][0]) || '',
      volume: w.volume || '',
      issue: w.issue || '',
      pages: w.page || '',
      publisher: w.publisher || '',
      doi: w.DOI || '',
      url: w.URL || (w.DOI ? 'https://doi.org/' + w.DOI : ''),
      abstract: stripXml(w.abstract),
      citationCount: w['is-referenced-by-count'] || 0,
    };
  }

  function normalizeSemScholarPaper(p) {
    const authors = (p.authors || []).map((a) => {
      const parts = (a.name || '').trim().split(/\s+/);
      if (parts.length < 2) return { family: parts[0] || '', given: '' };
      return { family: parts[parts.length - 1], given: parts.slice(0, -1).join(' ') };
    });
    const doi = p.externalIds?.DOI || '';
    return {
      id: 'semscholar-' + (p.paperId || doi),
      source: 'semantic-scholar',
      origin: 'scholarly',
      title: p.title || 'Untitled',
      authors,
      year: p.year ? String(p.year) : '',
      venue: p.venue || p.publicationVenue?.name || '',
      volume: '',
      issue: '',
      pages: '',
      publisher: '',
      doi,
      url: doi ? 'https://doi.org/' + doi : p.url || '',
      abstract: p.abstract || '',
      citationCount: p.citationCount || 0,
    };
  }

  // OpenAlex returns abstracts as an inverted index {word: [positions]}; rebuild it.
  function reconstructAbstract(inverted) {
    if (!inverted || typeof inverted !== 'object') return '';
    const slots = [];
    for (const word of Object.keys(inverted)) {
      for (const pos of inverted[word] || []) slots[pos] = word;
    }
    return slots.filter(Boolean).join(' ');
  }

  function normalizeOpenAlexWork(w) {
    if (!w || !w.display_name) return null;
    const authors = (w.authorships || [])
      .map((a) => {
        const parts = (a?.author?.display_name || '').trim().split(/\s+/);
        if (!parts[0]) return null;
        if (parts.length < 2) return { family: parts[0], given: '' };
        return { family: parts[parts.length - 1], given: parts.slice(0, -1).join(' ') };
      })
      .filter(Boolean);
    const doi = String(w.doi || '').replace(/^https?:\/\/doi\.org\//i, '');
    return {
      id: 'openalex-' + (w.id || doi || w.display_name),
      source: 'openalex',
      origin: 'scholarly',
      title: w.display_name,
      authors,
      year: w.publication_year ? String(w.publication_year) : '',
      venue: w.primary_location?.source?.display_name || '',
      volume: w.biblio?.volume || '',
      issue: w.biblio?.issue || '',
      pages: w.biblio?.first_page ? w.biblio.first_page + (w.biblio.last_page ? '-' + w.biblio.last_page : '') : '',
      publisher: w.primary_location?.source?.host_organization_name || '',
      doi,
      url: doi ? 'https://doi.org/' + doi : w.id || '',
      abstract: reconstructAbstract(w.abstract_inverted_index),
      citationCount: w.cited_by_count || 0,
    };
  }

  // ─────────────────────────────────────────────────────────────────
  // Database search adapters (Semantic Scholar + Crossref)
  // ─────────────────────────────────────────────────────────────────

  async function searchCrossref(query, rows) {
    const url =
      CROSSREF_BASE +
      '/works?query.bibliographic=' +
      encodeURIComponent(query) +
      '&rows=' + (rows || 4) +
      '&select=DOI,title,author,container-title,published-print,published-online,issued,volume,issue,page,publisher,abstract,URL,type,is-referenced-by-count';
    try {
      const res = await fetchWithRetry(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return [];
      const data = await res.json();
      const items = data.message?.items || [];
      return items
        .filter((w) => !w.type || ['journal-article', 'proceedings-article', 'book-chapter', 'report', 'posted-content'].includes(w.type))
        .map(normalizeCrossrefWork);
    } catch {
      return [];
    }
  }

  async function searchSemScholar(query, limit) {
    const url =
      SEMSCHOLAR_BASE +
      '/paper/search?query=' +
      encodeURIComponent(query) +
      '&limit=' + (limit || 5) +
      '&fields=title,authors,year,venue,abstract,externalIds,url,publicationVenue,citationCount';
    try {
      // Semantic Scholar public pool rate-limits aggressively: retry slower.
      const res = await fetchWithRetry(url, { headers: { Accept: 'application/json' } }, 2, 7000, 1100);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.data || []).map(normalizeSemScholarPaper);
    } catch {
      return [];
    }
  }

  async function searchOpenAlex(query, perPage) {
    const url =
      OPENALEX_BASE +
      '/works?search=' +
      encodeURIComponent(query) +
      '&per-page=' + (perPage || 5) +
      '&select=id,doi,display_name,publication_year,cited_by_count,authorships,primary_location,abstract_inverted_index,biblio' +
      '&mailto=' + encodeURIComponent(CONTACT_EMAIL);
    try {
      const res = await fetchWithRetry(
        url,
        { headers: { Accept: 'application/json', 'User-Agent': 'IntelliCite/0.3 (mailto:' + CONTACT_EMAIL + ')' } },
        1,
        7000,
        800
      );
      if (!res.ok) return [];
      const data = await res.json();
      return (data.results || []).map(normalizeOpenAlexWork).filter(Boolean);
    } catch {
      return [];
    }
  }

  // Second chance: fetch the abstract for a DOI-only Crossref hit.
  async function fetchSemScholarAbstract(doi) {
    if (!doi) return null;
    const url = SEMSCHOLAR_BASE + '/paper/DOI:' + encodeURIComponent(doi) + '?fields=abstract,citationCount';
    try {
      const res = await fetchWithRetry(url, { headers: { Accept: 'application/json' } }, 1, 5000, 900);
      if (!res.ok) return null;
      const data = await res.json();
      return { abstract: data.abstract || '', citationCount: data.citationCount || 0 };
    } catch {
      return null;
    }
  }

  async function fetchOpenAlexAbstract(doi) {
    if (!doi) return null;
    const url =
      OPENALEX_BASE +
      '/works/doi:' + encodeURIComponent(doi) +
      '?select=cited_by_count,abstract_inverted_index&mailto=' +
      encodeURIComponent(CONTACT_EMAIL);
    try {
      const res = await fetchWithRetry(
        url,
        { headers: { Accept: 'application/json', 'User-Agent': 'IntelliCite/0.3 (mailto:' + CONTACT_EMAIL + ')' } },
        0,
        6000
      );
      if (!res.ok) return null;
      const data = await res.json();
      const abstract = reconstructAbstract(data.abstract_inverted_index);
      return abstract ? { abstract, citationCount: data.cited_by_count || 0 } : null;
    } catch {
      return null;
    }
  }

  async function verifyDoi(doi) {
    if (!doi) return { ok: false, reason: 'No DOI provided by upstream index', metadata: null };
    const clean = doi.replace(/^https?:\/\/doi\.org\//i, '').trim();
    const url = CROSSREF_BASE + '/works/' + encodeURIComponent(clean);
    try {
      const res = await fetchWithRetry(url, { headers: { Accept: 'application/json' } }, 1, 4500);
      if (!res.ok) {
        return { ok: false, reason: 'Crossref DOI lookup returned HTTP ' + res.status, metadata: null };
      }
      const data = await res.json();
      if (!data.message?.DOI) {
        return { ok: false, reason: 'Crossref metadata incomplete', metadata: null };
      }
      return {
        ok: true,
        reason: 'Resolved via Crossref REST (' + data.message.DOI + ')',
        metadata: normalizeCrossrefWork(data.message),
      };
    } catch {
      return { ok: false, reason: 'Crossref DOI verification timed out', metadata: null };
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // My Sources notebook search (passage-level retrieval)
  // ─────────────────────────────────────────────────────────────────

  function searchLocalNotebook(claimTokens, sources) {
    if (!sources || !sources.length) return [];
    if (!claimTokens || !claimTokens.size) return [];
    const hits = [];
    for (const src of sources) {
      const text = (src.textSnippet || '').trim();
      if (!text) continue;
      const passage = extractBestPassage(claimTokens, text, 320);
      const cov = scoreCoverage(claimTokens, src.name, text);
      if (passage.quote && (passage.score >= 0.15 || cov.frac >= 0.25)) {
        hits.push({
          id: 'notebook-' + src.name,
          source: 'notebook',
          origin: 'notebook',
          notebookSourceTitle: src.name,
          title: src.name.replace(/\.[^.]+$/, ''),
          authors: [{ family: 'Uploaded Source Notebook', given: '' }],
          year: src.addedAt ? String(new Date(src.addedAt).getFullYear()) : '',
          venue: 'My Sources (' + src.name + ')',
          doi: '',
          url: '',
          abstract: passage.quote,
          quote: passage.quote,
          quoteOrigin: 'notebook-passage',
          relevanceReason: 'Best-matching passage from your uploaded source (' + cov.hits + '/' + cov.total + ' claim concepts).',
          alignmentScore: Math.round(Math.min(98, Math.max(passage.score, cov.frac) * 100)),
          matchNote: '',
          verified: false,
          verificationReason: 'User notebook source (no Crossref DOI)',
          _score: passage.score,
        });
      }
    }
    return hits.sort((a, b) => b._score - a._score).slice(0, 2);
  }

  // ─────────────────────────────────────────────────────────────────
  // BYOK adapter (OpenAI-compatible endpoints)
  // ─────────────────────────────────────────────────────────────────

  function cleanByokUrl(baseUrl) {
    return (baseUrl || '').trim().replace(/\/+$/, '');
  }

  async function byokChat(byok, messages, opts) {
    const cleanUrl = cleanByokUrl(byok.baseUrl);
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) return null;
    opts = opts || {};
    const body = {
      model: byok.model || 'gpt-4o-mini',
      messages,
      temperature: opts.temperature != null ? opts.temperature : 0.2,
      max_tokens: opts.maxTokens || 700,
    };
    if (opts.jsonMode) body.response_format = { type: 'json_object' };

    const doFetch = (payload) =>
      fetchWithRetry(
        cleanUrl + '/chat/completions',
        {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + byok.apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        0,
        opts.timeoutMs || 15000
      );

    let res = await doFetch(body);
    // Some OpenAI-compatible servers reject response_format — retry without it.
    if (!res.ok && body.response_format) {
      const { response_format, ...rest } = body;
      res = await doFetch(rest);
    }
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.choices?.[0]?.message?.content || null;
  }

  function parseJsonLoose(text) {
    if (!text) return null;
    const cleaned = text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/i, '');
    try {
      return JSON.parse(cleaned);
    } catch {}
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {}
    }
    return null;
  }

  async function probeByokLive(baseUrl, apiKey, model) {
    const cleanUrl = cleanByokUrl(baseUrl);
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      return { ok: false, message: 'Base URL must start with https:// or http://' };
    }
    if (!apiKey) {
      return { ok: false, message: 'Enter your API key first.' };
    }
    try {
      const res = await fetchWithRetry(
        cleanUrl + '/models',
        { headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' } },
        0,
        6000
      );
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        const count = Array.isArray(data.data) ? data.data.length : 0;
        const names = Array.isArray(data.data)
          ? data.data.map((m) => m.id).filter((id) => id && (!model || id === model)).slice(0, 3)
          : [];
        return {
          ok: true,
          message:
            'Connected to ' + cleanUrl +
            (count ? ' — ' + count + ' models listed' : '') +
            (model
              ? names.includes(model)
                ? ' — model "' + model + '" available.'
                : ' — WARNING: model "' + model + '" not in first models listed; verify the Model ID.'
              : '.'),
        };
      }
      if (res.status === 401 || res.status === 403) {
        return { ok: false, message: 'HTTP ' + res.status + ' — endpoint reachable but the API key was rejected.' };
      }
      const chatRes = await fetchWithRetry(
        cleanUrl + '/chat/completions',
        {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: model || 'gpt-4o-mini',
            messages: [{ role: 'user', content: 'Reply with the single word: OK' }],
            max_tokens: 4,
          }),
        },
        0,
        8000
      );
      if (chatRes.ok) {
        return { ok: true, message: 'Connected via chat completions (' + (model || 'gpt-4o-mini') + ').' };
      }
      return { ok: false, message: 'HTTP ' + chatRes.status + ' — check Base URL (usually ends in /v1), API key, and model ID.' };
    } catch (err) {
      return { ok: false, message: (err instanceof Error ? err.message : 'Connection failed.') + ' — if this is a local endpoint (Ollama/LM Studio), start it with CORS allowed (e.g. OLLAMA_ORIGINS=*).' };
    }
  }

  // BYOK step 1 — plan the database queries with the user's model.
  async function planQueriesWithByok(claim, byok) {
    if (!byok?.enabled || !byok.baseUrl || !byok.apiKey) return null;
    try {
      const content = await byokChat(
        byok,
        [
          {
            role: 'system',
            content:
              'You plan academic literature searches. Return valid JSON: { "queries": ["query 1", "query 2"] } with exactly 2 concise scholarly database search queries (4-8 words each, no quotes/booleans) that capture the core concepts the given claim needs cited.',
          },
          { role: 'user', content: claim },
        ],
        { jsonMode: true, maxTokens: 120 }
      );
      const parsed = parseJsonLoose(content);
      const queries = (parsed?.queries || [])
        .filter((q) => typeof q === 'string' && q.trim().length >= 3 && q.trim().length <= 120)
        .map((q) => q.trim())
        .slice(0, 2);
      return queries.length ? queries : null;
    } catch {
      return null;
    }
  }

  // BYOK step 2 — the AI quote + relevance pass over the candidates.
  // For each candidate the model must pick a VERBATIM quote from the abstract
  // (validated below; anything not found verbatim falls back to the local engine)
  // plus a one-sentence relevance reason and a 0-100 support score.
  async function aiQuotePassByok(claim, candidates, byok) {
    if (!byok?.enabled || !byok.baseUrl || !byok.apiKey || !candidates.length) return null;
    const numbered = candidates.map((c, i) => ({
      n: i + 1,
      title: c.title,
      abstract: (c.abstract || '').replace(/\s+/g, ' ').trim().slice(0, 900),
    }));
    const filtered = numbered.filter((c) => c.abstract.length > 60);
    if (!filtered.length) return null;
    const userMsg =
      'CLAIM TO SUPPORT:\n' + claim +
      '\n\nCANDIDATE PAPERS:\n' +
      filtered.map((c) => '[' + c.n + '] ' + c.title + '\nAbstract: ' + c.abstract).join('\n\n') +
      '\n\nFor EACH candidate that is relevant, return JSON {"results":[{"n":1,"quote":"...","reason":"...","score":85}]}. ' +
      'quote = one sentence copied VERBATIM from that candidate\'s abstract that best supports the claim. ' +
      'reason = one short sentence explaining the match. score = 0-100 for how well this paper supports the claim. ' +
      'Skip candidates that are irrelevant.';

    let content;
    try {
      content = await byokChat(
        byok,
        [
          {
            role: 'system',
            content:
              'You are a meticulous research assistant. You only quote text that appears verbatim in the provided abstracts. Respond with JSON only.',
          },
          { role: 'user', content: userMsg },
        ],
        { jsonMode: true, maxTokens: 900 }
      );
    } catch {
      return null;
    }
    const parsed = parseJsonLoose(content);
    const results = parsed?.results;
    if (!Array.isArray(results)) return null;

    const byN = new Map();
    for (const r of results) {
      const n = Number(r?.n);
      if (n >= 1 && n <= candidates.length) byN.set(n, r);
    }
    let applied = 0;
    const out = candidates.map((c, i) => {
      const r = byN.get(i + 1);
      if (!r) return c;
      const quote = typeof r.quote === 'string' ? r.quote.trim() : '';
      const valid = quoteIsVerbatim(quote, c.abstract);
      const score = Math.max(0, Math.min(100, Math.round(Number(r.score) || 0)));
      const reason = typeof r.reason === 'string' ? r.reason.trim().slice(0, 240) : '';
      if (!valid && !reason && !score) return c;
      applied++;
      return {
        ...c,
        quote: valid ? quote : c.quote,
        quoteOrigin: valid ? 'ai-selected' : c.quoteOrigin,
        relevanceReason: reason || c.relevanceReason,
        aiScore: score || c.aiScore,
        alignmentScore: score ? Math.max(score, c.alignmentScore || 0) : c.alignmentScore,
      };
    });
    return applied ? out : null;
  }

  // ─────────────────────────────────────────────────────────────────
  // The standalone AI pipeline (works with zero configuration)
  // ─────────────────────────────────────────────────────────────────

  async function runStandaloneSearch(claim, notebookSources, byok) {
    const claimTokens = tokenize(claim);
    const byokActive = Boolean(byok?.enabled && byok.baseUrl && byok.apiKey);

    // 1. Query planning — BYOK LLM if available, otherwise local heuristics.
    const byokQueries = byokActive ? await planQueriesWithByok(claim, byok) : null;
    const queries = byokQueries && byokQueries.length ? byokQueries : planLocalQueries(claim);

    // 2. Search every planned query across all three scholarly databases.
    const searchTasks = [];
    for (const q of queries) {
      searchTasks.push(searchSemScholar(q, 6));
      searchTasks.push(searchCrossref(q, 5));
      searchTasks.push(searchOpenAlex(q, 5));
    }
    const searchResults = await Promise.all(searchTasks);

    // 3. Merge + dedupe (Semantic Scholar first: richer abstracts).
    const seen = new Map();
    searchResults.forEach((list) => {
      list.forEach((item) => {
        const key = (item.doi || item.title).toLowerCase().trim();
        if (!key) return;
        const existing = seen.get(key);
        if (existing) {
          if (!existing.abstract && item.abstract) existing.abstract = item.abstract;
          if (!existing.citationCount && item.citationCount) existing.citationCount = item.citationCount;
          if (existing.source !== item.source && existing.doi && item.doi) existing.source = 'crossref+semscholar';
        } else {
          seen.set(key, item);
        }
      });
    });
    let candidates = Array.from(seen.values());

    // 4. First-pass local alignment ranking.
    const rank = (list) =>
      list
        .map((item, idx) => ({ item, ...computeAlignment(claimTokens, item, idx, list.length) }))
        .sort((a, b) => b.key - a.key);

    // Position within its source list is a relevance signal from the search engine,
    // so keep the per-source ordering before the first scoring pass.
    let ranked = rank(candidates);

    // 5. Abstract enrichment: Crossref often lacks abstracts — ask Semantic Scholar
    //    for the top abstractless candidates so the quote engine has material.
    const abstractless = ranked.filter((r) => !r.item.abstract && r.item.doi).slice(0, 3);
    for (const r of abstractless) {
      let extra = await fetchSemScholarAbstract(r.item.doi);
      if (!extra) extra = await fetchOpenAlexAbstract(r.item.doi);
      if (extra?.abstract) {
        r.item.abstract = extra.abstract;
        if (extra.citationCount && !r.item.citationCount) r.item.citationCount = extra.citationCount;
      }
      await sleep(150);
    }
    if (abstractless.length) ranked = rank(candidates);

    const top = ranked.slice(0, 6).map((r) => r.item);

    // 6. Crossref DOI verification gate.
    const verified = await Promise.all(
      top.map(async (item) => {
        const check = await verifyDoi(item.doi);
        const merged = check.metadata
          ? {
              ...item,
              ...check.metadata,
              abstract: item.abstract || check.metadata.abstract,
              source: item.source,
              citationCount: item.citationCount || check.metadata.citationCount,
            }
          : item;
        return { ...merged, verified: check.ok, verificationReason: check.reason };
      })
    );

    // 7. Quote engine — local sentence extraction for every candidate first…
    let finalItems = verified.map((item) => {
      const passage = extractBestPassage(claimTokens, item.abstract, 300);
      const alignment = computeAlignment(claimTokens, item, 0, 1);
      return {
        ...item,
        quote: passage.quote || '',
        quoteOrigin: passage.quote ? 'abstract-sentence' : '',
        relevanceReason: alignment.matchNote,
        alignmentScore: alignment.alignmentScore,
        matchNote: alignment.matchNote,
      };
    });

    // 8. …then, if BYOK is configured, the AI pass overrides quotes, reasons,
    //    and scores (verbatim-validated), and re-ranks by AI support score.
    let aiApplied = false;
    if (byokActive) {
      const aiRanked = await aiQuotePassByok(claim, finalItems, byok);
      if (aiRanked) {
        finalItems = aiRanked;
        aiApplied = true;
        finalItems.sort(
          (a, b) => (b.aiScore || 0) - (a.aiScore || 0) || (b.alignmentScore || 0) - (a.alignmentScore || 0)
        );
      }
    }
    if (!aiApplied) {
      finalItems.sort((a, b) => (b.alignmentScore || 0) - (a.alignmentScore || 0));
    }

    // 9. Notebook retrieval + final response.
    const notebookHits = searchLocalNotebook(claimTokens, notebookSources || []);
    const all = [...notebookHits, ...finalItems.filter((i) => i.quote || i.verified)];

    return {
      sources: all,
      notebookFallbackNotice:
        !notebookSources || notebookSources.length === 0
          ? null
          : notebookHits.length
            ? null
            : 'My Sources had no matching passage — showing scholarly database results only.',
      providerUsed: byokActive
        ? 'BYOK AI (' + (byok.model || 'custom') + ') + Semantic Scholar, Crossref & OpenAlex' + (aiApplied ? ' — AI quotes' : ' — AI query plan')
        : 'IntelliCite alignment engine + Semantic Scholar, Crossref & OpenAlex (no key needed)',
      queriesUsed: queries,
      aiQuotePass: aiApplied,
      error: null,
    };
  }

  // ─────────────────────────────────────────────────────────────────
  // Context menu + message router
  // ─────────────────────────────────────────────────────────────────

  function ensureContextMenu() {
    try {
      browser.contextMenus?.create(
        {
          id: 'intellicite-find-source',
          title: 'Find Source with IntelliCite',
          contexts: ['selection'],
          documentUrlPatterns: ['https://docs.google.com/document/*'],
        },
        () => {
          void browser.runtime?.lastError;
        }
      );
    } catch {}
  }
  browser.runtime.onInstalled?.addListener(ensureContextMenu);
  ensureContextMenu();

  browser.contextMenus?.onClicked?.addListener((info, tab) => {
    if (!info || info.menuItemId !== 'intellicite-find-source') return;
    const claim = (info.selectionText || '').trim();
    if (!claim || !tab?.id) return;
    browser.tabs.sendMessage(tab.id, { type: 'CONTEXT_MENU_FIND_SOURCE', claim }).catch(() => {});
  });

  browser.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return;

    if (msg.type === 'SEARCH_SOURCES') {
      (async () => {
        const claim = (msg.claim || '').trim();
        if (!claim) {
          sendResponse({ sources: [], error: 'No claim provided.' });
          return;
        }
        const backendUrl = (msg.backendUrl || DEFAULT_BACKEND).replace(/\/+$/, '');
        const notebookDocs = (msg.notebookSources || []).map((s, idx) => ({
          id: 'nb_' + idx,
          title: s.name,
          filename: s.name,
          content: s.textSnippet || '',
          chunks: s.textSnippet ? [{ id: 'c_' + idx, index: 0, text: s.textSnippet }] : [],
          uploadedAt: s.addedAt || new Date().toISOString(),
        }));

        if (backendUrl && !msg.standaloneOnly) {
          try {
            const res = await fetchWithRetry(
              backendUrl + '/api/cite/find',
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  claim,
                  contextWindow: msg.context || claim,
                  notebookSources: notebookDocs,
                  byokConfig: msg.byok?.enabled ? msg.byok : undefined,
                }),
              },
              0,
              7000
            );
            const ctype = res.headers.get('content-type') || '';
            if (res.ok && ctype.includes('application/json')) {
              const data = await res.json();
              const mapped = (data.citations || []).map((c) => ({
                id: c.id,
                source: c.origin === 'notebook' ? 'notebook' : 'crossref',
                origin: c.origin,
                notebookSourceTitle: c.notebookSourceTitle,
                title: c.title,
                authors: (c.authors || []).map((name) => {
                  const parts = name.trim().split(/\s+/);
                  return parts.length > 1
                    ? { family: parts[parts.length - 1], given: parts.slice(0, -1).join(' ') }
                    : { family: name, given: '' };
                }),
                year: c.year ? String(c.year) : '',
                venue: c.venue || '',
                volume: c.volume || '',
                issue: c.issue || '',
                pages: c.pages || '',
                doi: c.doi || '',
                url: c.doiUrl || c.url || '',
                abstract: c.pullQuote || '',
                quote: c.pullQuote || '',
                quoteOrigin: c.quoteOrigin || (c.pullQuote ? 'abstract-sentence' : ''),
                relevanceReason: c.relevanceReason || '',
                alignmentScore: typeof c.alignmentScore === 'number' ? c.alignmentScore : null,
                matchNote: '',
                verified: Boolean(c.verified),
                verificationReason: c.verificationReason,
              }));
              sendResponse({
                sources: mapped,
                notebookFallbackNotice: data.trace?.notebookFallbackNotice || null,
                providerUsed: data.trace?.providerUsed || 'IntelliCite AI Server',
                queriesUsed: data.trace?.queriesUsed || [],
                aiQuotePass: false,
                error: null,
              });
              return;
            }
          } catch {}
        }

        const standalone = await runStandaloneSearch(claim, msg.notebookSources || [], msg.byok);
        sendResponse(standalone);
      })();
      return true;
    }

    if (msg.type === 'VERIFY_DOI') {
      (async () => {
        const res = await verifyDoi(msg.doi);
        sendResponse(res);
      })();
      return true;
    }

    if (msg.type === 'BYOK_TEST') {
      (async () => {
        const res = await probeByokLive(msg.baseUrl, msg.apiKey, msg.model);
        sendResponse(res);
      })();
      return true;
    }
  });

  // Test hooks (used by the project's Node test harness; harmless in production).
  self.IntelliCiteEngine = {
    tokenize,
    stem,
    extractFocusedQuery,
    planLocalQueries,
    scoreCoverage,
    computeAlignment,
    splitSentences,
    extractBestPassage,
    quoteIsVerbatim,
    normalizeOpenAlexWork,
    reconstructAbstract,
    searchLocalNotebook,
    runStandaloneSearch,
    planQueriesWithByok,
    aiQuotePassByok,
    probeByokLive,
  };
})();
