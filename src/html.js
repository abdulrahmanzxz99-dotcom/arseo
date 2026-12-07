import { tokenize } from './tokenize.js';

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
  ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®',
  laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  bull: '•', middot: '·', trade: '™', euro: '€', lrm: '\u200e', rlm: '\u200f',
  zwnj: '\u200c', zwj: '\u200d', ensp: '\u2002', emsp: '\u2003'
};
const HEADINGS = /^h[1-6]$/u;
const BLOCKS = /^(?:h[1-6]|address|article|aside|blockquote|br|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|header|hr|li|main|nav|ol|p|pre|section|table|td|th|tr|ul)$/u;

function decode(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z0-9]*);/giu, (entity, name) => {
    if (name[0] !== '#') return Object.hasOwn(ENTITIES, name) ? ENTITIES[name] : entity;
    const code = name[1].toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      ? String.fromCodePoint(code)
      : '\ufffd';
  });
}

function compact(value) {
  return value.trim().replace(/\s+/gu, ' ');
}

function attributes(source) {
  const result = Object.create(null);
  for (const [, name, doubleQuoted, singleQuoted, unquoted] of source.matchAll(
    /([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/gu
  )) {
    result[name.toLowerCase()] ??= decode(doubleQuoted ?? singleQuoted ?? unquoted ?? '');
  }
  return result;
}

function linkType(href, base) {
  try {
    const target = new URL(href, base ?? 'https://example.invalid');
    if (!['https:', 'http:'].includes(target.protocol)) return null;
    const relative = !/^(?:[a-z][a-z\d+.-]*:|[\\/]{2})/iu.test(href);
    return base ? target.origin === base.origin : relative;
  } catch {
    return null;
  }
}

function getBase(url) {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
}

/** @param {string} html @param {{url?: string}} [options] */
export function parse(html, { url } = {}) {
  const page = {
    lang: '', dir: '', title: '', metaDescription: '', canonical: '', robots: '',
    hreflang: [], og: {}, viewport: '', sentences: [],
    headings: { h1: [], h2: [], h3: [], h4: [], h5: [], h6: [] },
    paragraphs: [], text: '', wordCount: 0, images: [], links: [], jsonLd: []
  };
  const headingLevels = [];
  const bodyText = [];
  const documentText = [];
  const captures = new Map();
  const base = getBase(url);
  let sawBody = false;
  let inBody = false;
  let inHead = false;
  let cursor = 0;
  let jsonLdValidCount = 0;

  function append(value) {
    if (!inHead) documentText.push(value);
    if (inBody) bodyText.push(value);
    for (const capture of captures.values()) capture.parts.push(value);
  }

  function finish(tag) {
    const capture = captures.get(tag);
    if (!capture) return;
    captures.delete(tag);
    const value = compact(capture.parts.join(''));
    if (tag === 'p') page.paragraphs.push(value);
    if (HEADINGS.test(tag)) page.headings[tag].push(value);
    if (tag === 'a' && capture.href != null) {
      page.links.push({ href: capture.href, text: value, internal: linkType(capture.href, base) === true });
    }
  }

  const tags = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<(\/?)([a-z][\w:-]*)(?=[\s/>])((?:"[^"]*"|'[^']*'|[^"'<>])*)>/giu;
  while (true) {
    const token = tags.exec(html);
    if (!token) break;
    const [markup, closing, name, source] = token;
    append(decode(html.slice(cursor, token.index)));
    cursor = tags.lastIndex;
    if (!name) continue;

    const tag = name.toLowerCase();
    if (!closing && /^(?:script|style|noscript|title)$/u.test(tag)) {
      const endTag = new RegExp(`</${tag}\\s*>`, 'giu');
      endTag.lastIndex = cursor;
      const end = endTag.exec(html);
      const raw = html.slice(cursor, end?.index ?? html.length);
      if (tag === 'title') page.title ||= compact(decode(raw));
      if (tag === 'script' && attributes(source).type?.trim().toLowerCase() === 'application/ld+json') {
        try {
          page.jsonLd.push(JSON.parse(raw));
          jsonLdValidCount++;
        } catch {
          page.jsonLd.push({ error: 'Invalid JSON-LD' });
        }
      }
      cursor = tags.lastIndex = end ? endTag.lastIndex : html.length;
      continue;
    }

    if (closing) {
      finish(tag);
      if (tag === 'head') inHead = false;
      if (tag === 'body' || tag === 'html') inBody = false;
      if (BLOCKS.test(tag)) append('\n');
      continue;
    }

    const attrs = attributes(source);
    if (tag === 'html') {
      page.lang ||= compact(attrs.lang ?? '');
      page.dir ||= compact(attrs.dir ?? '');
    }
    if (tag === 'head') inHead = true;
    if (tag === 'body') {
      sawBody = inBody = true;
      inHead = false;
    }
    if (tag === 'meta') {
      const name = attrs.name?.trim().toLowerCase();
      const property = attrs.property?.trim().toLowerCase();
      if (name === 'description') page.metaDescription ||= compact(attrs.content ?? '');
      if (name === 'viewport') page.viewport ||= compact(attrs.content ?? '');
      if (property?.startsWith('og:')) page.og[property] ??= compact(attrs.content ?? '');
      if (name === 'robots' && attrs.content) {
        page.robots = [page.robots, compact(attrs.content)].filter(Boolean).join(', ');
      }
    }
    if (tag === 'link') {
      const rel = attrs.rel?.toLowerCase().split(/\s+/u) ?? [];
      if (rel.includes('canonical')) page.canonical ||= attrs.href?.trim() ?? '';
      if (rel.includes('alternate') && attrs.hreflang !== undefined) {
        page.hreflang.push({ lang: attrs.hreflang.trim(), href: attrs.href?.trim() ?? '' });
      }
    }
    if (tag === 'img') page.images.push({ src: attrs.src?.trim() ?? '', alt: compact(attrs.alt ?? '') });
    if (BLOCKS.test(tag)) {
      if (tag !== 'br') {
        finish('p');
        for (const open of captures.keys()) {
          if (HEADINGS.test(open)) finish(open);
        }
      }
      append('\n');
    }
    if (tag === 'p' || tag === 'a' || HEADINGS.test(tag)) {
      finish(tag);
      captures.set(tag, { parts: [], href: attrs.href?.trim() });
      if (HEADINGS.test(tag)) headingLevels.push(Number(tag[1]));
    }
  }

  append(decode(html.slice(cursor)));
  for (const tag of captures.keys()) finish(tag);
  const visibleText = (sawBody ? bodyText : documentText).join('');
  page.text = compact(visibleText);
  page.sentences = visibleText.split(/[.!?؟؛\r\n]+/u).map(compact).filter(Boolean);
  page.wordCount = tokenize(page.text).length;
  return { page, headingLevels, jsonLdValidCount, linkType: href => linkType(href, base) };
}

/** @param {string} html @param {{url?: string}} [options] */
export function extract(html, options) {
  return parse(html, options).page;
}
