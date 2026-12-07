import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { audit } from './audit.js';
import { extract } from './html.js';
import { normalize } from './normalize.js';
import { stem } from './stem.js';
import { isStopWord } from './stopwords.js';
import { tokenize } from './tokenize.js';

const { version } = createRequire(import.meta.url)('../package.json');
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

const FINDINGS = {
  'duplicate-title': ['warning', 'تتكرر عناوين الصفحات.', 'Pages share the same title.'],
  'duplicate-description': ['warning', 'تتكرر الأوصاف التعريفية للصفحات.', 'Pages share the same meta description.'],
  'keyword-cannibalization': ['warning', 'تستهدف عدة صفحات العبارة المفتاحية الرئيسية نفسها.', 'Multiple pages target the same main phrase.'],
  'broken-internal-links': ['error', 'تؤدي روابط داخلية إلى صفحات تُرجع أخطاء HTTP.', 'Internal links lead to URLs returning HTTP errors.'],
  'orphan-pages': ['warning', 'توجد صفحات في خريطة الموقع بلا روابط واردة من الصفحات المفحوصة.', 'Sitemap URLs have no incoming links from the audited pages.'],
  'non-200-pages': ['error', 'تعذّر الحصول على استجابة HTTP 200 من بعض الصفحات.', 'Some pages did not return HTTP 200.'],
  'redirect-chains': ['warning', 'تمر بعض الصفحات بأكثر من عملية إعادة توجيه.', 'Some pages redirect through more than one hop.'],
  'missing-arabic-lang': ['warning', 'بعض الصفحات لا تعلن العربية لغةً لها.', 'Some pages do not declare Arabic as their language.']
};

function httpUrl(value, base) {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    url.hash = '';
    return new URL(url.href.replace(/%[\da-f]{2}/giu, escape => escape.toUpperCase()));
  } catch {
    return null;
  }
}

function robotsRules(text) {
  const rules = [];
  let agents = [];
  let sawDirective = false;
  for (const line of text.split(/\r?\n/u)) {
    const match = /^\s*([\w-]+)\s*:\s*(.*?)\s*$/u.exec(line.split('#', 1)[0]);
    if (!match) continue;
    const field = match[1].toLowerCase();
    const value = match[2];
    if (field === 'user-agent') {
      if (sawDirective) agents = [];
      agents.push(value.toLowerCase());
      sawDirective = false;
    } else if (agents.length && field !== 'sitemap') {
      sawDirective = true;
      if (field === 'disallow' && value.startsWith('/') && agents.some(agent => agent === '*' || agent === 'arseo')) {
        const path = value.endsWith('$') ? value.slice(0, -1) : value;
        const pattern = path.split('*').map(part => encodeURI(part).replace(/%25(?=[a-f\d]{2})/giu, '%')
          .replace(/%[\da-f]{2}/giu, escape => escape.toUpperCase())
          .replace(/[|\\{}()[\]^$+?.]/gu, '\\$&')).join('.*');
        rules.push(new RegExp('^' + pattern + (path !== value ? '$' : ''), 'u'));
      }
    }
  }
  return rules;
}

function sitemapLocations(xml, element) {
  const entries = new RegExp('<' + element + '(?:\\s[^>]*)?>[\\s\\S]*?<\\/' + element + '\\s*>', 'giu');
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return [...xml.matchAll(entries)].map(([entry]) => {
    const value = /<loc(?:\s[^>]*)?>([\s\S]*?)<\/loc\s*>/iu.exec(entry)?.[1].trim() ?? '';
    return value.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/u, '$1').replace(/&(amp|lt|gt|quot|apos);/gu, (_, key) => entities[key]);
  });
}

async function discoverSitemap(start, request, eligible, limit) {
  const visited = new Set();
  const pages = new Set();
  async function visit(url, depth) {
    if (visited.has(url) || pages.size >= limit) return false;
    visited.add(url);
    const { status, text, finalUrl } = await request(url);
    if (status !== 200 || !text) return false;
    const index = /<sitemapindex(?:\s|>)/iu.test(text);
    if (!index && !/<urlset(?:\s|>)/iu.test(text)) return false;
    for (const location of sitemapLocations(text, index ? 'sitemap' : 'url')) {
      if (pages.size >= limit) break;
      const target = eligible(location, finalUrl);
      if (!target) continue;
      if (!index) pages.add(target);
      else if (depth < 2) await visit(target, depth + 1);
    }
    return true;
  }
  return await visit(start, 0) ? pages : null;
}

function mainPhrase(page) {
  const tokens = tokenize([page.title, ...page.headings.h1].join(' ')).filter(word => !isStopWord(word));
  return tokens.length >= 2 ? tokens.slice(0, 2).map(stem).join(' ') : '';
}

async function inBatches(items, concurrency, run) {
  const results = [];
  for (let start = 0; start < items.length; start += concurrency) {
    results.push(...await Promise.all(items.slice(start, start + concurrency).map(run)));
  }
  return results;
}

export async function auditSite(input, {
  limit = 50,
  concurrency = 4,
  timeoutMs = 10_000,
  userAgent = 'arseo/' + version + ' (+https://github.com/abdulrahmanzxz99-dotcom/arseo)',
  keywords = {},
  fetch: fetchPage = globalThis.fetch
} = {}) {
  const start = httpUrl(input);
  if (!start) throw new TypeError('auditSite requires an absolute HTTP(S) URL.');
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(concurrency) || concurrency < 1 ||
      !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('limit and concurrency must be positive integers and timeoutMs must be positive.');
  }

  let disallowed = [];
  function eligible(value, base) {
    const url = httpUrl(value, base);
    if (url?.origin === start.origin && !disallowed.some(rule => rule.test(url.pathname + url.search))) {
      return url.href;
    }
    return null;
  }

  async function request(url, method = 'GET', readBody = true) {
    const controller = new AbortController();
    const started = performance.now();
    const response = { status: null, finalUrl: url, redirects: [], responseTimeMs: 0 };
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error('Request timed out after ' + timeoutMs + ' ms.');
        reject(error);
        controller.abort(error);
      }, timeoutMs);
    });
    const visited = new Set([url]);
    try {
      while (true) {
        const current = response.finalUrl;
        response.status = null;
        const fetched = await Promise.race([deadline, fetchPage(current, {
          method, redirect: 'manual', signal: controller.signal, headers: { 'User-Agent': userAgent }
        })]);
        response.status = fetched.status;
        const location = REDIRECTS.has(fetched.status) && fetched.headers?.get('location');
        const target = location && eligible(location, current);
        if (location && !target) response.error = 'Redirect leads outside the crawl scope.';
        if (target && (visited.has(target) || response.redirects.length >= 10)) {
          response.error = 'Redirect loop or hop limit reached.';
        }
        if (target && !response.error) {
          fetched.body?.cancel().catch(() => {});
          visited.add(target);
          response.redirects.push(target);
          response.finalUrl = target;
          continue;
        }
        const reportedUrl = eligible(fetched.url, current);
        if (reportedUrl && reportedUrl !== current) {
          // A fetch implementation may follow redirects itself and expose only the final URL.
          response.redirects.push(reportedUrl);
          response.finalUrl = reportedUrl;
        }
        if (readBody && method === 'GET' && fetched.status === 200) {
          response.text = await Promise.race([deadline, fetched.text()]);
        } else {
          fetched.body?.cancel().catch(() => {});
        }
        break;
      }
    } catch (error) {
      response.error = error instanceof Error ? error.message : String(error);
    } finally {
      clearTimeout(timer);
      response.responseTimeMs = performance.now() - started;
    }
    return response;
  }

  const robots = await request(new URL('/robots.txt', start).href);
  disallowed = robotsRules(robots.text ?? '');
  const sitemapUrl = eligible('/sitemap.xml', start);
  const sitemap = sitemapUrl ? await discoverSitemap(sitemapUrl, request, eligible, limit) : null;
  const entry = eligible(start.href);
  const queue = [...(sitemap ?? (entry ? [entry] : []))];
  const queued = new Set(queue);
  const pages = [];
  const documents = new Map();
  const destinations = new Set();
  const incoming = new Set();

  async function inspect(url) {
    const { text, ...response } = await request(url);
    const page = { url, ...response, score: null, grade: null, checks: [] };
    if (text === undefined) {
      page.error ??= 'HTTP ' + page.status;
      return { page };
    }
    try {
      const options = { url: page.finalUrl, keyword: keywords[url] ?? keywords[page.finalUrl] };
      const { score, grade, checks } = audit(text, options);
      return { page: { ...page, score, grade, checks }, document: extract(text, options) };
    } catch (error) {
      return { page: { ...page, error: error instanceof Error ? error.message : String(error) } };
    }
  }

  for (let cursor = 0; cursor < queue.length;) {
    const urls = queue.slice(cursor, cursor + concurrency);
    const results = await Promise.all(urls.map(inspect));
    cursor += urls.length;
    for (const { page, document } of results) {
      pages.push(page);
      if (!document || documents.has(page.finalUrl)) continue;
      documents.set(page.finalUrl, document);
      for (const link of document.links) {
        const target = eligible(link.href, page.finalUrl);
        if (!target) continue;
        destinations.add(target);
        if (target !== page.finalUrl) incoming.add(target);
        if (!sitemap && queue.length < limit && !queued.has(target)) {
          queued.add(target);
          queue.push(target);
        }
      }
    }
  }

  const findings = [];
  function report(id, urls) {
    if (!urls.length) return;
    const [severity, ar, en] = FINDINGS[id];
    findings.push({ id, severity, message: { ar, en }, urls });
  }

  for (const [id, valueOf] of [
    ['duplicate-title', page => normalize(page.title)],
    ['duplicate-description', page => normalize(page.metaDescription)],
    ['keyword-cannibalization', mainPhrase]
  ]) {
    const groups = new Map();
    for (const [url, document] of documents) {
      const value = valueOf(document);
      if (!value) continue;
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(url);
    }
    for (const urls of groups.values()) {
      if (urls.length >= 2) report(id, urls);
    }
  }

  const visitedPages = new Map(pages.map(page => [page.url, page]));
  const broken = await inBatches([...destinations], concurrency, async url => {
    const page = visitedPages.get(url);
    if (page?.status === 200 || documents.has(url)) return null;
    if (page?.status >= 400 && page.status < 600) return url;
    const head = await request(url, 'HEAD', false);
    if (head.status >= 200 && head.status < 400) return null;
    const get = await request(url, 'GET', false);
    return get.status >= 400 && get.status < 600 ? url : null;
  });
  report('broken-internal-links', broken.filter(Boolean));
  if (sitemap) report('orphan-pages', [...sitemap].filter(url => !incoming.has(url)));
  report('non-200-pages', pages.filter(page => page.status !== 200 || page.error).map(page => page.url));
  report('redirect-chains', pages.filter(page => page.redirects.length > 1).map(page => page.url));
  report('missing-arabic-lang', [...documents].filter(([, page]) => !/^ar(?:-|$)/iu.test(page.lang)).map(([url]) => url));

  const scores = pages.map(page => page.score).filter(score => score !== null);
  return {
    site: start.href,
    pages,
    findings,
    summary: {
      pages: pages.length,
      avgScore: scores.length ? Math.round(scores.reduce((total, score) => total + score, 0) / scores.length) : 0,
      errors: findings.filter(finding => finding.severity === 'error').length,
      warnings: findings.filter(finding => finding.severity === 'warning').length
    }
  };
}
