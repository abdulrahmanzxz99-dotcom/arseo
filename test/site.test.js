import assert from 'node:assert/strict';
import test from 'node:test';
import { auditSite } from '../src/index.js';

const site = 'https://arabic.example';
const url = path => site + path;
const page = (title, links = [], lang = 'ar-EG') =>
  '<html lang="' + lang + '" dir="rtl"><head><title>' + title + '</title>' +
  '<meta name="description" content="دليل عملي لفحص السيارة قبل الشراء"></head><body>' +
  '<h1>' + title + '</h1>' + links.map(href => '<a href="' + href + '">رابط</a>').join('') +
  '</body></html>';
const index = paths => '<sitemapindex>' + paths.map(path => '<sitemap><loc>' + path + '</loc></sitemap>').join('') + '</sitemapindex>';
const sitemap = paths => '<urlset>' + paths.map(path => '<url><loc>' + path + '</loc></url>').join('') + '</urlset>';
const failure = status => new Response(null, { status });
const redirect = location => new Response(null, { status: 302, headers: { location } });

test('audits sitemap indexes, robots restrictions, site findings, and redirect chains', async () => {
  const calls = [];
  const unexpected = [];
  const routes = new Map([
    ['GET /robots.txt', () => new Response(
      'User-agent: *\nDisallow: /blocked\n\nUser-agent: ArSEO\nDisallow: /private/*$\n\nUser-agent: other\nDisallow: /out'
    )],
    ['GET /sitemap.xml', () => new Response(index(['/level-one.xml', '/blocked.xml', 'https://foreign.example/sitemap.xml']))],
    ['GET /level-one.xml', () => new Response(index(['/pages.xml', '/too-deep-index.xml']))],
    ['GET /too-deep-index.xml', () => new Response(index(['/too-deep.xml', '/sitemap.xml']))],
    ['GET /pages.xml', () => new Response(sitemap([
      '/main', '/guide', '/orphan', '/legacy', '/out?q=1&amp;p=2', '/offline', '/gone', '/blocked', '/private/secret'
    ]))],
    ['GET /main', () => new Response(page('في السَّيَّارات المُسْتَعْمَلَة', [
      '/guide#intro', '/legacy', '/out?q=1&amp;p=2', '/gone', '/bad', '/works', '/offline', '/blocked',
      '/private/secret', 'https://foreign.example/path', 'mailto:test@example.com'
    ]))],
    ['GET /guide', () => new Response(page('في السيارات المستعملة', ['/main']))],
    ['GET /orphan', () => new Response(page('أسعار الشقق', ['/orphan#top']))],
    ['GET /legacy', () => redirect('/step')],
    ['GET /step', () => redirect('/guide')],
    ['GET /out?q=1&p=2', () => new Response(page('A different page', [], 'en'))],
    ['GET /offline', () => { throw new Error('offline fixture'); }],
    ['HEAD /offline', () => { throw new Error('offline fixture'); }],
    ['GET /gone', () => failure(410)],
    ['HEAD /bad', () => failure(405)],
    ['GET /bad', () => failure(503)],
    ['HEAD /works', () => failure(404)],
    ['GET /works', () => new Response('fine')]
  ]);

  const fetch = async (address, { method, redirect: mode, signal, headers }) => {
    const target = new URL(address);
    const key = method + ' ' + target.pathname + target.search;
    calls.push({ key, origin: target.origin, mode, userAgent: headers['User-Agent'], signal });
    const response = routes.get(key);
    if (response) return response();
    unexpected.push(key);
    return failure(404);
  };
  const result = await auditSite(site, {
    fetch, concurrency: 3, keywords: { [url('/guide')]: 'سيارة مستعملة' }
  });
  assert.equal(result.site, site + '/');
  assert.deepEqual(result.pages.map(item => item.url), ['/main', '/guide', '/orphan', '/legacy', '/out?q=1&p=2', '/offline', '/gone'].map(url));
  assert.deepEqual(result.pages.map(item => item.status), [200, 200, 200, 200, 200, null, 410]);
  const [main, guide, , legacy, , offline, gone] = result.pages;
  assert.equal(main.checks.find(check => check.id === 'title-keyword').details.skipped, true);
  assert.equal(guide.checks.find(check => check.id === 'title-keyword').details.position, 1);
  assert.equal(legacy.finalUrl, url('/guide'));
  assert.deepEqual(legacy.redirects, [url('/step'), url('/guide')]);
  assert.equal(legacy.score, guide.score);
  assert.equal(legacy.grade, guide.grade);
  assert.ok(Number.isFinite(legacy.responseTimeMs) && legacy.responseTimeMs >= 0);
  assert.equal(offline.error, 'offline fixture');
  assert.equal(offline.score, null);
  assert.equal(offline.grade, null);
  assert.deepEqual(offline.checks, []);
  assert.equal(gone.error, 'HTTP 410');
  const findings = new Map(result.findings.map(finding => [finding.id, finding]));
  assert.deepEqual(findings.get('duplicate-title').urls, [url('/main'), url('/guide')]);
  assert.deepEqual(findings.get('duplicate-description').urls, ['/main', '/guide', '/orphan', '/out?q=1&p=2'].map(url));
  assert.deepEqual(findings.get('keyword-cannibalization').urls, [url('/main'), url('/guide')]);
  assert.deepEqual(findings.get('orphan-pages').urls, [url('/orphan')]);
  assert.deepEqual(findings.get('non-200-pages').urls, [url('/offline'), url('/gone')]);
  assert.deepEqual(findings.get('missing-arabic-lang').urls, [url('/out?q=1&p=2')]);
  assert.deepEqual(findings.get('redirect-chains').urls, [url('/legacy')]);
  assert.deepEqual(findings.get('broken-internal-links').urls, [url('/gone'), url('/bad')]);
  assert.equal(findings.get('broken-internal-links').severity, 'error');
  for (const finding of result.findings) {
    assert.match(finding.message.ar, /\p{Script=Arabic}/u);
    assert.match(finding.message.en, /[a-z]/iu);
  }
  assert.deepEqual(result.summary, {
    pages: 7,
    avgScore: Math.round(result.pages.reduce((sum, item) => sum + item.score, 0) / 5),
    errors: 2, warnings: 6
  });
  assert.deepEqual(unexpected, []);
  assert.ok(calls.every(call => call.origin === site && call.mode === 'manual' && call.signal instanceof AbortSignal));
  assert.ok(calls.every(call => /^arseo\/\d+\.\d+\.\d+ \(\+https:\/\/github\.com\/abdulrahmanzxz99-dotcom\/arseo\)$/u.test(call.userAgent)));
  for (const path of ['/bad', '/works']) {
    assert.deepEqual(calls.filter(call => call.key.endsWith(' ' + path)).map(call => call.key), ['HEAD ' + path, 'GET ' + path]);
  }
});

test('falls back to a breadth-first crawl with bounded page count and fetch concurrency', async () => {
  const routes = new Map([
    ['/', page('الرئيسية', ['/first', '/second', '/restricted'])],
    ['/first', page('الصفحة الأولى', ['/child'])],
    ['/second', page('الصفحة الثانية', ['/unused'])],
    ['/child', page('صفحة فرعية')]
  ]);
  const gets = [];
  const heads = [];
  const agents = [];
  let active = 0;
  let peak = 0;
  const fetch = async (address, { method, headers }) => {
    const { pathname } = new URL(address);
    agents.push(headers['User-Agent']);
    if (pathname === '/sitemap.xml') return failure(404);
    if (pathname === '/robots.txt') return new Response('User-agent: arseo\nDisallow: /restricted');
    if (method === 'HEAD') {
      heads.push(pathname);
      return failure(204);
    }
    gets.push(pathname);
    active++;
    peak = Math.max(peak, active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return new Response(routes.get(pathname));
  };
  const result = await auditSite(site, { fetch, limit: 4, concurrency: 2, userAgent: 'SEO fixture' });
  assert.deepEqual(result.pages.map(item => item.url), ['/', '/first', '/second', '/child'].map(url));
  assert.deepEqual(gets, ['/', '/first', '/second', '/child']);
  assert.deepEqual(heads, ['/unused']);
  assert.equal(peak, 2);
  assert.equal(result.summary.pages, 4);
  assert.ok(!result.findings.some(finding => finding.id === 'orphan-pages'));
  assert.ok(agents.every(agent => agent === 'SEO fixture'));
});

test('records timeouts even when the fetch implementation does not observe abort', async () => {
  let signal;
  const fetch = async (address, options) => {
    if (new URL(address).pathname === '/') {
      signal = options.signal;
      return new Promise(() => {});
    }
    return failure(404);
  };
  const result = await auditSite(site, { fetch, timeoutMs: 10 });
  assert.equal(result.pages[0].status, null);
  assert.match(result.pages[0].error, /timed out after 10 ms/u);
  assert.equal(signal.aborted, true);
  assert.deepEqual(result.summary, { pages: 1, avgScore: 0, errors: 1, warnings: 0 });
});
