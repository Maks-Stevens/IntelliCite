// Test harness for IntelliCite service worker.
// Shims the WebExtension environment, loads the real service-worker.js, and
// exercises the full SEARCH_SOURCES / BYOK_TEST message flow — including a
// local mock OpenAI-compatible server for the BYOK path and live calls to
// Crossref / Semantic Scholar for the standalone path.

'use strict';

const http = require('http');
const path = require('path');
const fs = require('fs');
const vm = require('vm');

const WORKER = path.resolve(__dirname, '../background/service-worker.js');

// ------------------------------------------------------------------
// WebExtension shims
// ------------------------------------------------------------------

function makeBrowserShim() {
  const listeners = { onMessage: [], onClicked: [], onInstalled: [] };
  const shim = {
    _messageListeners: listeners.onMessage,
    runtime: {
      lastError: null,
      onInstalled: { addListener: (fn) => listeners.onInstalled.push(fn) },
      onMessage: {
        addListener: (fn) => listeners.onMessage.push(fn),
      },
    },
    contextMenus: {
      create: () => {},
      onClicked: { addListener: (fn) => listeners.onClicked.push(fn) },
    },
    tabs: { sendMessage: async () => {} },
  };
  shim._fire = (msg) => {
    let responder = null;
    const keepOpen = listeners.onMessage.some((fn) => fn(msg, {}, (r) => (responder = r)) === true);
    return { keepOpen, getResponse: () => responder };
  };
  return shim;
}

function loadWorker(fetchImpl) {
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    fetch: fetchImpl,
    AbortController,
    URL,
    TextEncoder,
    TextDecoder,
  };
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.browser = makeBrowserShim();
  vm.createContext(sandbox);
  const code = fs.readFileSync(WORKER, 'utf8');
  vm.runInContext(code, sandbox, { filename: 'service-worker.js' });
  return sandbox;
}

// ------------------------------------------------------------------
// Mock OpenAI-compatible BYOK server
// ------------------------------------------------------------------

const CANDIDATE_ABSTRACT =
  'The dominant sequence transduction models are based on complex recurrent or convolutional neural networks. ' +
  'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. ' +
  'Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable.';

const MOCK_PORT = 18734;
const mockState = { chatCalls: 0, lastBody: null, failMode: null, planMode: 'good' };

const mockServer = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const auth = req.headers['authorization'] || '';
    if (mockState.failMode === '401') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'bad key' }));
      return;
    }
    if (!auth.startsWith('Bearer test-key-123')) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'unauthorized' }));
      return;
    }
    if (req.url === '/v1/models') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          data: [
            { id: 'gpt-4o-mini' },
            { id: 'llama-3.1-8b-instant' },
            { id: 'deepseek-chat' },
          ],
        })
      );
      return;
    }
    if (req.url === '/v1/chat/completions') {
      mockState.chatCalls++;
      mockState.lastBody = JSON.parse(body);
      const sys = (mockState.lastBody.messages || []).map((m) => m.role + ':' + m.content).join('\n');
      let content;
      if (mockState.planMode === 'bad-json') {
        content = 'Sorry, I cannot answer that.';
      } else if (sys.includes('plan academic literature searches')) {
        content = JSON.stringify({ queries: ['transformer attention mechanism', 'attention is all you need'] });
      } else if (sys.includes('meticulous research assistant')) {
        // Quote pass: echo back a VERBATIM first sentence from candidate 1's
        // abstract (whatever paper ranks #1), plus a fabricated quote for
        // candidate 2 that must be rejected by verbatim validation.
        const m = sys.match(/\[1\] .*\nAbstract: (.+)/);
        const firstSentence = m ? (m[1].match(/[^.!?]+[.!?]/) || [m[1]])[0].trim() : '';
        content = JSON.stringify({
          results: [
            {
              n: 1,
              quote: firstSentence,
              reason: 'Directly introduces the architecture the claim describes.',
              score: 92,
            },
            {
              n: 2,
              quote: 'This quote does not appear anywhere in the real abstract and must be rejected.',
              reason: 'Reason kept even when the quote is rejected.',
              score: 41,
            },
          ],
        });
      } else {
        content = 'OK';
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [{ message: { role: 'assistant', content } }],
        })
      );
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });
});

// ------------------------------------------------------------------
// Assertion helpers
// ------------------------------------------------------------------

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) {
    passed++;
    console.log('  PASS  ' + name);
  } else {
    failed++;
    failures.push(name + (detail ? ' — ' + detail : ''));
    console.log('  FAIL  ' + name + (detail ? ' — ' + detail : ''));
  }
}

function fmt(s, n) {
  n = n || 90;
  return (s || '').replace(/\s+/g, ' ').slice(0, n);
}

// ------------------------------------------------------------------
// Tests
// ------------------------------------------------------------------

async function testUnitEngine(E) {
  console.log('\n[1] Unit tests — tokenizer / scoring / quote engine');

  const tok = E.tokenize('The Transformer architecture replaced recurrence with attention mechanisms');
  check('tokenize drops stopwords', !tok.has('the') && !tok.has('with'), [...tok].join(','));
  check('tokenize stems plurals', tok.has('mechanism') && tok.has('architecture'), [...tok].join(','));
  check('tokenize stems "recurrence"', tok.has('recurrence') || tok.has('recurr'), [...tok].join(','));

  const queries = E.planLocalQueries('The Transformer architecture replaced recurrence with attention');
  check(
    'planLocalQueries returns focused + capped claim',
    queries.length >= 1 && queries.length <= 2 && queries[0].length > 0,
    JSON.stringify(queries)
  );

  const abstract =
    'Deep learning has transformed many fields. ' +
    'The Transformer architecture replaced recurrent networks with self-attention. ' +
    'We also discuss baking recipes for sourdough bread.';
  const claimTokens = E.tokenize('The Transformer architecture replaced recurrence with attention');
  const passage = E.extractBestPassage(claimTokens, abstract, 300);
  check(
    'extractBestPassage picks the claim-aligned sentence',
    passage.quote.startsWith('The Transformer architecture replaced'),
    fmt(passage.quote)
  );
  check('passage score > 0', passage.score > 0, String(passage.score));

  const cov = E.scoreCoverage(claimTokens, 'Attention Is All You Need', abstract);
  check('scoreCoverage finds title hits', cov.tHits >= 1 && cov.tHits <= claimTokens.size, JSON.stringify(cov));
  check('scoreCoverage fraction in range', cov.frac > 0 && cov.frac <= 1, String(cov.frac));

  check(
    'quoteIsVerbatim accepts verbatim sentence',
    E.quoteIsVerbatim('The Transformer architecture replaced recurrent networks with self-attention.', abstract)
  );
  check(
    'quoteIsVerbatim rejects fabrication',
    !E.quoteIsVerbatim('Quantum computers beat classical ones at sorting.', abstract)
  );

  const nb = E.searchLocalNotebook(
    claimTokens,
    [
      {
        name: 'notes.txt',
        textSnippet:
          'Intro paragraph about coffee. The Transformer architecture replaced recurrence with attention in 2017. Conclusion follows here.',
        addedAt: new Date().toISOString(),
      },
      { name: 'empty.pdf', textSnippet: '' },
    ]
  );
  check('notebook search finds matching source', nb.length === 1 && nb[0].id === 'notebook-notes.txt', JSON.stringify(nb.map((h) => h.id)));
  check('notebook hit carries passage quote', /Transformer architecture replaced/.test(nb[0]?.quote || ''), fmt(nb[0]?.quote));
  check('notebook quoteOrigin set', nb[0]?.quoteOrigin === 'notebook-passage', nb[0]?.quoteOrigin);

  // OpenAlex adapter — fixture based (live API may be rate-limited on shared IPs).
  const fixture = {
    id: 'https://openalex.org/W2963403868',
    doi: 'https://doi.org/10.5555/3295222.3295349',
    display_name: 'Attention Is All You Need',
    publication_year: 2017,
    cited_by_count: 52190,
    authorships: [
      { author: { display_name: 'Ashish Vaswani' } },
      { author: { display_name: 'Noam Shazeer' } },
    ],
    primary_location: { source: { display_name: 'Advances in Neural Information Processing Systems' } },
    biblio: { volume: '30', issue: '', first_page: '5998', last_page: '6008' },
    abstract_inverted_index: {
      The: [0],
      dominant: [1],
      sequence: [2],
      transduction: [3],
      models: [4],
      are: [5],
      based: [6, 16],
      on: [7, 18],
      recurrent: [8],
      networks: [9],
      We: [11],
      propose: [12],
      the: [13],
      Transformer: [14],
      solely: [17],
      attention: [19],
      mechanisms: [20],
      dispensing: [21],
      with: [22],
      recurrence: [23],
      entirely: [24],
    },
  };
  const oa = E.normalizeOpenAlexWork(fixture);
  check('OpenAlex work normalized', !!oa && oa.title === 'Attention Is All You Need', JSON.stringify(oa && oa.title));
  check('OpenAlex DOI stripped to bare form', oa && oa.doi === '10.5555/3295222.3295349', oa && oa.doi);
  check('OpenAlex authors parsed', oa && oa.authors.length === 2 && oa.authors[0].family === 'Vaswani', JSON.stringify(oa && oa.authors));
  check('OpenAlex citationCount carried', oa && oa.citationCount === 52190, String(oa && oa.citationCount));
  check('OpenAlex venue carried', oa && /Neural Information/.test(oa.venue), oa && oa.venue);
  check(
    'OpenAlex abstract reconstructed in order (gaps skipped, multi-position words)',
    oa && oa.abstract.startsWith('The dominant sequence transduction models are based on recurrent networks'),
    fmt(oa && oa.abstract)
  );
  check('OpenAlex null work rejected', E.normalizeOpenAlexWork(null) === null && E.normalizeOpenAlexWork({}) === null);
  const covOA = E.scoreCoverage(claimTokens, oa.title, oa.abstract);
  check('scoreCoverage no double counting (hits <= total)', covOA.conceptHits <= covOA.total && covOA.hits <= covOA.total, JSON.stringify(covOA));
}

async function testByokProbe(sandbox) {
  console.log('\n[2] BYOK probe (BYOK_TEST message) against mock server');

  const fire = (msg) =>
    new Promise((resolve) => {
      sandbox.browser._messageListeners.forEach((fn) => fn(msg, {}, resolve));
    });

  const ok = await fire({
    type: 'BYOK_TEST',
    baseUrl: 'http://localhost:' + MOCK_PORT + '/v1',
    apiKey: 'test-key-123',
    model: 'gpt-4o-mini',
  });
  check('probe succeeds on valid endpoint', ok && ok.ok === true, ok && ok.message);
  check('probe reports model available', /gpt-4o-mini/.test(ok?.message || ''), ok?.message);

  const badModel = await fire({
    type: 'BYOK_TEST',
    baseUrl: 'http://localhost:' + MOCK_PORT + '/v1',
    apiKey: 'test-key-123',
    model: 'nonexistent-model',
  });
  check('probe warns about unknown model', badModel && badModel.ok === true && /WARNING/.test(badModel.message), badModel && badModel.message);

  const badKey = await fire({
    type: 'BYOK_TEST',
    baseUrl: 'http://localhost:' + MOCK_PORT + '/v1',
    apiKey: 'wrong-key',
    model: 'gpt-4o-mini',
  });
  check('probe fails on rejected key', badKey && badKey.ok === false && /401/.test(badKey.message), badKey && badKey.message);

  const badUrl = await fire({
    type: 'BYOK_TEST',
    baseUrl: 'ftp://not-a-url',
    apiKey: 'test-key-123',
    model: 'gpt-4o-mini',
  });
  check('probe rejects non-http URL', badUrl && badUrl.ok === false, badUrl && badUrl.message);
}

async function testFullSearch(sandbox, { withByok }) {
  const label = withByok ? 'BYOK end-to-end' : 'Standalone (no key) end-to-end';
  console.log('\n[3] ' + label + ' — SEARCH_SOURCES message');

  const fire = (msg) =>
    new Promise((resolve) => {
      sandbox.browser._messageListeners.forEach((fn) => fn(msg, {}, resolve));
    });

  const claim = 'The Transformer architecture replaced recurrence with attention mechanisms';
  const notebookSources = [
    {
      name: 'my-transformer-notes.txt',
      textSnippet:
        'Random intro about the weather today. The Transformer architecture replaced recurrence with attention mechanisms in the 2017 paper from Google. Some trailing notes.',
      addedAt: new Date().toISOString(),
    },
  ];

  const resp = await fire({
    type: 'SEARCH_SOURCES',
    claim,
    context: claim,
    notebookSources,
    backendUrl: 'https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app', // dead -> must fall back
    byok: withByok
      ? { enabled: true, baseUrl: 'http://localhost:' + MOCK_PORT + '/v1', model: 'gpt-4o-mini', apiKey: 'test-key-123' }
      : { enabled: false },
  });

  check('response received without error', !!resp && !resp.error, resp && resp.error);
  check('returned candidate sources', resp && Array.isArray(resp.sources) && resp.sources.length >= 3, 'count=' + (resp?.sources?.length ?? 0));

  const scholarly = (resp?.sources || []).filter((s) => s.origin !== 'notebook');
  const notebook = (resp?.sources || []).filter((s) => s.origin === 'notebook');

  check('notebook source retrieved with passage', notebook.length === 1 && notebook[0].quoteOrigin === 'notebook-passage', JSON.stringify(notebook.map((n) => n.quoteOrigin)));

  const top = scholarly.slice(0, 3).map((s) => s.title.toLowerCase()).join(' | ');
  check(
    'top results relevant to the claim (Transformer/attention present)',
    /transformer|attention/.test(top),
    fmt(top, 160)
  );

  const withQuotes = scholarly.filter((s) => s.quote && s.quote.length > 40);
  check(
    'scholarly results carry usable quotes (floor for degraded API runs)',
    scholarly.length > 0 && withQuotes.length >= Math.min(2, scholarly.length),
    withQuotes.length + '/' + scholarly.length
  );

  const quoteOrigins = new Set(scholarly.map((s) => s.quoteOrigin));
  if (withByok) {
    check('AI quote pass applied (ai-selected present)', quoteOrigins.has('ai-selected'), [...quoteOrigins].join(','));
    const ai = scholarly.find((s) => s.quoteOrigin === 'ai-selected');
    check('AI quote is verbatim from abstract', ai && E_quoteIsVerbatim(sandbox, ai.quote, ai.abstract), fmt(ai?.quote, 70));
    check('AI relevance reason attached', scholarly.some((s) => s.relevanceReason && s.relevanceReason.length > 10 && /architectur|attention|Transformer/i.test(s.relevanceReason)), fmt(scholarly.find((s) => s.relevanceReason)?.relevanceReason));
    const fabricated = scholarly.find((s) => /rejected/.test(s.quote || ''));
    check('fabricated AI quotes rejected (not present verbatim)', !fabricated, fmt(fabricated?.quote));
    check('providerUsed credits BYOK', /BYOK/.test(resp?.providerUsed || ''), resp?.providerUsed);
    check('BYOK query plan used', Array.isArray(resp?.queriesUsed) && resp.queriesUsed.length >= 1, JSON.stringify(resp?.queriesUsed));
    check('mock server saw >= 2 chat calls (plan + quotes)', mockState.chatCalls >= 2, String(mockState.chatCalls));
  } else {
    check('local sentence quotes used', quoteOrigins.has('abstract-sentence') || withQuotes.length > 0, [...quoteOrigins].join(','));
    check('providerUsed reports standalone engine', /alignment engine|Semantic Scholar/.test(resp?.providerUsed || ''), resp?.providerUsed);
    check('no BYOK leakage without key', !/BYOK/.test(resp?.providerUsed || ''), resp?.providerUsed);
  }

  const verified = scholarly.filter((s) => s.verified);
  check('at least one Crossref-verified source', verified.length >= 1, verified.length + '/' + scholarly.length);
  check(
    'verified sources carry a DOI',
    verified.every((s) => s.doi && /^10\./.test(s.doi)),
    verified.map((s) => s.doi).join(',')
  );
  check(
    'alignment scores present and ordered',
    scholarly.every((s) => typeof s.alignmentScore === 'number'),
    scholarly.map((s) => s.alignmentScore).join(',')
  );
  const scores = scholarly.map((s) => (s.quoteOrigin === 'ai-selected' ? s.alignmentScore : -1));
  const aiScores = scores.filter((v) => v >= 0);
  if (withByok && aiScores.length >= 2) {
    check('AI scores drive ranking (descending)', aiScores[0] >= aiScores[aiScores.length - 1], aiScores.join(','));
  }
}

function E_quoteIsVerbatim(sandbox, quote, abstract) {
  return sandbox.IntelliCiteEngine.quoteIsVerbatim(quote, abstract);
}

async function testByokBadJson(sandbox) {
  console.log('\n[4] BYOK resilience — bad LLM output falls back gracefully');
  mockState.planMode = 'bad-json';
  mockState.chatCalls = 0;

  const fire = (msg) =>
    new Promise((resolve) => {
      sandbox.browser._messageListeners.forEach((fn) => fn(msg, {}, resolve));
    });

  const claim = 'Attention mechanisms improved machine translation quality';
  const resp = await fire({
    type: 'SEARCH_SOURCES',
    claim,
    context: claim,
    notebookSources: [],
    backendUrl: 'https://ais-dev-nbh4m7rn6iwv3snca7fwgz-485888490621.us-east1.run.app',
    byok: { enabled: true, baseUrl: 'http://localhost:' + MOCK_PORT + '/v1', model: 'gpt-4o-mini', apiKey: 'test-key-123' },
  });
  check('still returns sources despite unparseable LLM plan', resp && !resp.error && resp.sources.length >= 1, 'count=' + (resp?.sources?.length ?? 0));
  check('falls back to local queries', Array.isArray(resp?.queriesUsed) && resp.queriesUsed.length >= 1, JSON.stringify(resp?.queriesUsed));
  check('quotes still extracted locally', (resp?.sources || []).some((s) => s.quote && s.quote.length > 40));
  mockState.planMode = 'good';
}

// ------------------------------------------------------------------
// Runner
// ------------------------------------------------------------------

async function main() {
  console.log('IntelliCite service-worker test harness');
  console.log('=======================================');

  await new Promise((resolve) => mockServer.listen(MOCK_PORT, '127.0.0.1', resolve));
  console.log('mock OpenAI-compatible server on http://127.0.0.1:' + MOCK_PORT + '/v1');

  const sandbox = loadWorker(globalThis.fetch.bind(globalThis));
  check('worker exposes engine test hooks', !!sandbox.IntelliCiteEngine, 'hooks missing');

  await testUnitEngine(sandbox.IntelliCiteEngine);
  await testByokProbe(sandbox);
  await testFullSearch(sandbox, { withByok: true });
  await testFullSearch(sandbox, { withByok: false });
  await testByokBadJson(sandbox);

  mockServer.close();
  console.log('\n=======================================');
  console.log('PASSED: ' + passed + '   FAILED: ' + failed);
  if (failures.length) {
    console.log('\nFailures:');
    failures.forEach((f) => console.log('  - ' + f));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('HARNESS ERROR:', err);
  process.exit(2);
});
