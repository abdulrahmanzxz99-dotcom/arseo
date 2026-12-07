import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { audit, CHECKS } from '../src/index.js';

const keyword = 'سيارة مستعملة';
const word = 'دليل';
const pad = count => Array(count).fill(word).join(' ');
const page = (id, html, options = {}) => audit(html, { keyword, ...options }).checks.find(check => check.id === id);

const cases = [
  ['html-lang-dir', 'pass', '<html lang=AR-EG dir=RTL>', { lang: 'AR-EG', dir: 'RTL' }],
  ['html-lang-dir', 'fail', '<html lang=ar dir=ltr>', { lang: 'ar', dir: 'ltr' }],
  ['html-lang-dir', 'fail', '<html lang=en dir=rtl>', { lang: 'en', dir: 'rtl' }],
  ['title-length', 'pass', `<title>${'س'.repeat(30)}</title>`, { length: 30 }],
  ['title-length', 'pass', `<title>${'س'.repeat(65)}</title>`, { length: 65 }],
  ['title-length', 'warn', '<title>عنوان</title>', { length: 5 }],
  ['title-length', 'warn', `<title>${'س'.repeat(66)}</title>`, { length: 66 }],
  ['title-length', 'fail', '', { length: 0 }],
  ['title-keyword', 'pass', '<title>أفضل السيارات المستعملة</title>', { position: 1 }],
  ['title-keyword', 'warn', '<title>دليل شامل لاختيار سيارة مستعملة</title>', { position: 3 }],
  ['title-keyword', 'fail', '<title>دليل</title>', { position: null }],
  ['meta-description', 'pass', `<meta name=description content="${keyword} ${'س'.repeat(56)}">`, { length: 70, hasKeyword: true }],
  ['meta-description', 'warn', `<meta name=description content="${keyword}">`, { length: 13, hasKeyword: true }],
  ['meta-description', 'warn', `<meta name=description content="${keyword} ${'س'.repeat(147)}">`, { length: 161, hasKeyword: true }],
  ['meta-description', 'fail', `<meta name=description content="${'س'.repeat(70)}">`, { length: 70, hasKeyword: false }],
  ['meta-description', 'fail', '', { length: 0, hasKeyword: false }],
  ['h1', 'pass', '<h1>السيارات المستعملة</h1>', { count: 1, hasKeyword: true }],
  ['h1', 'fail', '<h1>سيارة مستعملة</h1><h1>ثانٍ</h1>', { count: 2, hasKeyword: true }],
  ['h1', 'fail', '<h1>عنوان</h1>', { count: 1, hasKeyword: false }],
  ['h1', 'fail', '', { count: 0, hasKeyword: false }],
  ['heading-structure', 'pass', '<h1>1</h1><h2>2</h2><h3>3</h3><h2>2</h2>', { skips: [] }],
  ['heading-structure', 'fail', '<h1>1</h1><h3>3</h3><h2>2</h2>', { skips: [{ from: 1, to: 3 }] }],
  ['heading-structure', 'fail', '<h2>2</h2>', { skips: [{ from: 0, to: 2 }] }],
  ['keyword-first-paragraph', 'pass', `<p>${pad(98)} ${keyword}</p>`, { position: 98 }],
  ['keyword-first-paragraph', 'fail', `<p>${pad(99)} ${keyword}</p>`, { position: null }],
  ['keyword-density', 'pass', `<p>${keyword} ${pad(198)}</p>`, { count: 1, density: 0.5 }],
  ['keyword-density', 'pass', `<p>${keyword} ${keyword} ${keyword} ${pad(94)}</p>`, { count: 3, density: 3 }],
  ['keyword-density', 'warn', `<p>${keyword} ${pad(18)}</p>`, { count: 1, density: 5 }],
  ['keyword-density', 'fail', `<p>${pad(200)}</p>`, { count: 0, density: 0 }],
  ['content-length', 'pass', `<p>${pad(300)}</p>`, { wordCount: 300 }],
  ['content-length', 'warn', `<p>${pad(299)}</p>`, { wordCount: 299 }],
  ['content-length', 'warn', `<p>${pad(150)}</p>`, { wordCount: 150 }],
  ['content-length', 'fail', `<p>${pad(149)}</p>`, { wordCount: 149 }],
  ['image-alt', 'pass', '<img src=/car alt=سيارة>', { total: 1, missing: 0 }],
  ['image-alt', 'fail', '<img alt="&nbsp;"><img src=/car><img alt=سيارة>', { total: 3, missing: 2 }],
  ['links', 'pass', '<a href=/local>محلي</a><a href=https://external.test>خارجي</a>', { internal: 1, external: 1 }],
  ['links', 'warn', '<a href=/local>محلي</a><a href=mailto:test@example.test>بريد</a>', { internal: 1, external: 0 }],
  ['links', 'fail', '<a href=tel:123>هاتف</a>', { internal: 0, external: 0 }],
  ['canonical', 'pass', '<link rel=canonical href=https://example.test/page>', { canonical: 'https://example.test/page' }],
  ['canonical', 'fail', '<link rel=canonical href=/page>', { canonical: '/page' }],
  ['canonical', 'fail', '', { canonical: '' }],
  ['robots', 'pass', '<meta name=robots content="index,nofollow">', { noindex: false }],
  ['robots', 'fail', '<meta name=robots content="follow,NOINDEX">', { noindex: true }],
  ['robots', 'fail', '<meta name=robots content=none>', { noindex: true }],
  ['structured-data', 'pass', '<script type=application/ld+json>{"error":"example"}</script><script type=application/ld+json>{broken}</script>', { valid: 1, invalid: 1 }],
  ['structured-data', 'fail', '<script type=application/ld+json>{broken}</script>', { valid: 0, invalid: 1 }],
  ['structured-data', 'fail', '', { valid: 0, invalid: 0 }]
];

for (const [index, [id, status, html, details]] of cases.entries()) {
  test(`${id}: ${status} (case ${index + 1})`, () => {
    const check = page(id, html);
    assert.equal(check.status, status);
    assert.deepEqual(check.details, details);
    assert.match(check.message.ar, /\p{Script=Arabic}/u);
    assert.match(check.message.en, /[a-z]/iu);
  });
}

test('audits the realistic Arabic fixture through all checks', async () => {
  const html = await readFile(new URL('./fixtures/arabic-page.html', import.meta.url), 'utf8');
  const result = audit(html, { keyword, url: 'https://example.test/guides/used-cars', lang: 'en' });
  assert.equal(result.score, 100);
  assert.equal(result.grade, 'A');
  assert.equal(result.stats.keywordCount, 3);
  assert.equal(result.stats.lang, 'en');
  assert.equal(result.stats.keywordDensity, 300 / result.stats.wordCount);
  assert.equal(result.checks.length, 20);
  assert.deepEqual(result.checks.map(check => check.id), CHECKS.map(check => check.id));
  assert.deepEqual(result.checks.map(check => check.status), Array(20).fill('pass'));
});

test('excludes skipped weights and scores an empty document', () => {
  const result = audit('');
  assert.deepEqual(result.stats, { wordCount: 0, keywordCount: 0, keywordDensity: 0, lang: 'ar' });
  assert.deepEqual(result.checks.filter(check => check.details.skipped).map(check => check.id), [
    'title-keyword', 'keyword-first-paragraph', 'keyword-density', 'arabic-url', 'hreflang'
  ]);
  for (const check of result.checks.filter(check => check.details.skipped)) {
    assert.equal(check.status, 'pass');
    assert.deepEqual(check.details, { skipped: true });
  }
  assert.equal(result.score, 27);
  assert.equal(result.grade, 'F');
  assert.deepEqual(audit('').checks, audit('', { keyword: ' ؟ ' }).checks);
});

test('applies the near-start title bonus to the weighted score', () => {
  const first = audit('<title>سيارة مستعملة في دليل شراء المركبات</title>', { keyword });
  const later = audit('<title>في دليل شراء المركبات سيارة مستعملة</title>', { keyword });
  assert.equal(first.score - later.score, 5);
});

test('keeps structural meta description and H1 requirements when keyword is omitted', () => {
  assert.equal(page('meta-description', '<meta name=description content=قصير>', { keyword: '' }).status, 'warn');
  assert.deepEqual(page('h1', '<h1>عنوان</h1>', { keyword: '' }).details, { count: 1, hasKeyword: null });
});
