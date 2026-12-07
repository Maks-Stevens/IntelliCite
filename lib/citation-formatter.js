// lib/citation-formatter.js
// Deterministic APA 7th, MLA 9th, and Chicago 17th citation formatter + inline chip formatter.

(function (global) {
  'use strict';

  function appendAuthorPeriod(s) {
    if (!s) return s;
    return s.endsWith('.') ? s : s + '.';
  }

  function _normalizeAuthor(a) {
    if (!a) return { family: '', given: '' };
    if (typeof a === 'string') {
      const parts = a.trim().split(/\s+/);
      if (parts.length === 1) return { family: parts[0], given: '' };
      return { family: parts[parts.length - 1], given: parts.slice(0, -1).join(' ') };
    }
    return { family: (a.family || '').trim(), given: (a.given || '').trim() };
  }

  function _joinAuthors(authors, style) {
    if (!authors || !authors.length) return '';
    const names = authors.map(_normalizeAuthor).filter((a) => a.family || a.given);
    if (!names.length) return '';

    if (style === 'apa') {
      const parts = names.map((n) => {
        const initials = (n.given.match(/\b\w/g) || []).map((s) => s.toUpperCase() + '.').join(' ');
        return initials ? n.family + ', ' + initials : n.family;
      });
      if (parts.length === 1) return parts[0];
      if (parts.length === 2) return parts[0] + ', & ' + parts[1];
      return parts.slice(0, -1).join(', ') + ', & ' + parts[parts.length - 1];
    }

    const first = names[0].given ? names[0].family + ', ' + names[0].given : names[0].family;
    if (names.length === 1) return first;
    if (names.length === 2) {
      const second = (names[1].given + ' ' + names[1].family).trim();
      return first + ', and ' + second;
    }
    return first + ', et al.';
  }

  function _doiUrl(doi) {
    if (!doi) return '';
    return doi.startsWith('http') ? doi : 'https://doi.org/' + doi;
  }

  function formatInline(source, style) {
    style = (style || 'apa').toLowerCase();
    const names = (source.authors || []).map(_normalizeAuthor).filter((a) => a.family || a.given);
    const year = source.year || 'n.d.';
    let lead = names.length ? names[0].family || names[0].given : 'Unknown';
    if (names.length === 2) {
      const second = names[1].family || names[1].given;
      lead = style === 'apa' ? lead + ' & ' + second : lead + ' and ' + second;
    } else if (names.length >= 3) {
      lead = lead + ' et al.';
    }

    let base = '';
    if (style === 'apa') base = '(' + lead + ', ' + year + ')';
    else if (style === 'mla') base = '(' + lead + ')';
    else base = '(' + lead + ' ' + year + ')';

    return source.verified ? base : base + ' [Unverified]';
  }

  function format(source, style) {
    style = (style || 'apa').toLowerCase();
    const authors = _joinAuthors(source.authors, style);
    const year = source.year || 'n.d.';
    const title = (source.title || '').replace(/\.$/, '');
    const venue = source.venue || '';
    const vol = source.volume || '';
    const iss = source.issue || '';
    const pages = source.pages || '';
    const publisher = source.publisher || '';
    const doiUrl = _doiUrl(source.doi);
    const loc = doiUrl || source.url || '';

    if (style === 'apa') {
      let out = '';
      if (authors) out += appendAuthorPeriod(authors) + ' ';
      out += '(' + year + '). ';
      if (title) out += title + '. ';
      if (venue) {
        out += venue;
        if (vol) {
          out += ', ' + vol;
          if (iss) out += '(' + iss + ')';
        }
        if (pages) out += ', ' + pages;
        out += '. ';
      } else if (publisher) {
        out += publisher + '. ';
      }
      if (loc) out += loc;
      return out.trim();
    }

    if (style === 'mla') {
      let out = '';
      if (authors) out += appendAuthorPeriod(authors) + ' ';
      if (title) out += '"' + title + '." ';
      if (venue) {
        out += venue;
        if (vol) out += ', vol. ' + vol;
        if (iss) out += ', no. ' + iss;
        out += ', ' + year;
        if (pages) out += ', pp. ' + pages;
        out += '. ';
      } else if (publisher) {
        out += publisher + ', ' + year + '. ';
      } else {
        out += year + '. ';
      }
      if (loc) out += loc + '.';
      return out.trim();
    }

    let out = '';
    if (authors) out += appendAuthorPeriod(authors) + ' ';
    out += year + '. ';
    if (title) out += '"' + title + '." ';
    if (venue) {
      out += venue;
      if (vol) {
        out += ' ' + vol;
        if (iss) out += ', no. ' + iss;
      }
      if (pages) out += ': ' + pages;
      out += '. ';
    } else if (publisher) {
      out += publisher + '. ';
    }
    if (loc) out += loc + '.';
    return out.trim();
  }

  function pullQuote(abstract, maxLen) {
    maxLen = maxLen || 240;
    if (!abstract || typeof abstract !== 'string') return '';
    const txt = abstract
      .replace(/<[^>]+>/g, ' ')
      .replace(/^(abstract|summary)\s*[:\-]?\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!txt) return '';
    if (txt.length <= maxLen) return txt;
    const cut = txt.slice(0, maxLen);
    const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    if (lastStop > maxLen * 0.45) return cut.slice(0, lastStop + 1);
    return cut.replace(/\s+\S*$/, '') + '…';
  }

  global.IntelliCiteFormatter = {
    format,
    formatInline,
    pullQuote,
    _joinAuthors,
  };
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
