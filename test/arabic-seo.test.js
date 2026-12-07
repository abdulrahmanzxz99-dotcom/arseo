import assert from 'node:assert/strict';
import test from 'node:test';
import { audit, extract, keywordVariants, suggestSlug } from '../src/index.js';
import { isStopWord } from '../src/stopwords.js';

const check = (id, html, url) => audit(html, { url }).checks.find(result => result.id === id);
const origin = 'https://example.test';
const alternate = (lang, href) => '<link rel="preload ALTERNATE" hreflang="' + lang + '" href="' + href + '">';
const og = (key, value) => '<meta property="og:' + key + '" content="' + value + '">';
const words = count => Array(count).fill('سيارة').join(' ');

test('extracts SEO metadata and sentences without compacting away line breaks', () => {
  const page = extract(alternate('ar-EG', origin + '/?a=1&amp;b=2') +
    '<link rel=alternate href=/feed>' + og('TYPE', 'article') + og('image:alt', 'صورة &amp; عنوان') +
    '<meta name=VIEWPORT content="width=device-width,  initial-scale=1">' +
    '<p>أول. ثانٍ! ثالث? رابع؟ خامس؛ سادس\nسابع<br>ثامن</p><script>10 ٢٠</script>');
  assert.deepEqual(page.hreflang, [{ lang: 'ar-EG', href: origin + '/?a=1&b=2' }]);
  assert.deepEqual(page.og, { 'og:type': 'article', 'og:image:alt': 'صورة & عنوان' });
  assert.equal(page.viewport, 'width=device-width, initial-scale=1');
  assert.deepEqual(page.sentences, ['أول', 'ثانٍ', 'ثالث', 'رابع', 'خامس', 'سادس', 'سابع', 'ثامن']);
  assert.equal(page.text, 'أول. ثانٍ! ثالث? رابع؟ خامس؛ سادس سابع ثامن');
});

test('audits raw and encoded Arabic paths and enforces the encoded length', () => {
  const run = (url, html = '') => check('arabic-url', html, url);
  const raw = run(origin + '/سيارة?name=دليل#الصور');
  assert.equal(raw.status, 'warn');
  assert.deepEqual(raw.details, { decodedPath: '/سيارة', encodedLength: 31, suggestedSlug: 'siara' });
  assert.deepEqual(run(origin + '/%D8%B3%D9%8A%D8%A7%D8%B1%D8%A9').details, raw.details);
  assert.equal(run(origin + '/%FFسيارة').details.decodedPath, '/%FFسيارة');
  assert.equal(run(origin + '/سيارة%2Fجديدة').details.suggestedSlug, 'siara-jdida');
  assert.equal(run(origin + '/car?name=سيارة').status, 'pass');
  assert.equal(run(origin + '/' + 'a'.repeat(114)).status, 'pass');
  assert.equal(run(origin + '/' + 'a'.repeat(115)).status, 'fail');
  assert.equal(run(origin + '/' + 'س'.repeat(20)).details.encodedLength, 121);
  assert.equal(run(undefined, '<link rel=canonical href="/سيارة">').status, 'warn');
  assert.equal(run(origin + '/car', '<link rel=canonical href="/سيارة">').status, 'pass');
  assert.deepEqual(run(undefined).details, { skipped: true });
});

test('validates hreflang codes, URLs, self-references, and x-default', () => {
  const run = (html, url = origin + '/eg') => check('hreflang', html, url);
  const valid = alternate('ar-EG', origin + '/eg#top') + alternate('ar-SA', origin + '/sa') +
    alternate('ar-AE', origin + '/ae') + alternate('ar', origin + '/ar') + alternate('x-default', origin + '/');
  const passed = run(valid);
  assert.equal(passed.status, 'pass');
  assert.deepEqual(passed.details, { invalidCodes: [], duplicateCodes: [], invalidHrefs: [], missingSelf: false, missingDefault: false });
  const warning = run(alternate('ar-AE', origin + '/ae') + alternate('ar', origin + '/ar'));
  assert.equal(warning.status, 'warn');
  assert.equal(warning.details.missingSelf, true);
  assert.equal(warning.details.missingDefault, true);
  const failed = run(alternate('ar-UAE', '/ae') + alternate('ar_EG', '//example.test/eg') +
    alternate('eg', 'mailto:test@example.test') + alternate('ar-EG', origin + '/eg') +
    alternate('AR-eg', '') + alternate('x-default', origin + '/'));
  assert.equal(failed.status, 'fail');
  assert.deepEqual(failed.details, {
    invalidCodes: ['ar-UAE', 'ar_EG', 'eg'], duplicateCodes: ['ar-eg'],
    invalidHrefs: ['/ae', '//example.test/eg', 'mailto:test@example.test', ''],
    missingSelf: false, missingDefault: false
  });
  assert.deepEqual(run('').details, { skipped: true });
  assert.equal(check('hreflang', '<link rel=canonical href="' + origin + '/eg">' + alternate('ar-EG', origin + '/eg')).status, 'pass');
  assert.equal(check('hreflang', alternate('ar', origin)).details.missingSelf, false);
});

test('applies readability thresholds and sorts and truncates the longest sentences', () => {
  const run = text => check('readability-ar', '<p>' + text + '</p>');
  for (const [count, status] of [[20, 'pass'], [21, 'warn'], [30, 'warn'], [31, 'fail']]) {
    const outcome = run(words(count));
    assert.equal(outcome.status, status);
    assert.equal(outcome.details.averageWords, count);
  }
  const details = run('قصير؟ ' + words(40) + '؛ جملة ثانية!\nجملة ثالثة هنا.').details;
  assert.equal(details.averageWords, 11.5);
  assert.deepEqual(details.longestSentences, [words(20), 'جملة ثالثة هنا', 'جملة ثانية']);
  assert.deepEqual(run('؟!').details, { averageWords: 0, longestSentences: [] });
});

test('warns only for digit styles mixed in visible text', () => {
  assert.deepEqual(check('mixed-digits', '<p>سعر 123</p><script>٢٠٢٤</script>').details, { arabicIndic: false, ascii: true });
  assert.equal(check('mixed-digits', '<p>٢٠٢٤ و۱۲۳</p>').status, 'pass');
  assert.equal(check('mixed-digits', '<p>123 و&#1634;</p>').status, 'warn');
  assert.deepEqual(check('mixed-digits', '<p>4 و۴</p>').details, { arabicIndic: true, ascii: true });
  assert.deepEqual(check('mixed-digits', '<img alt="123 ٢٠٢٤">').details, { arabicIndic: false, ascii: false });
});

test('checks Open Graph completeness and locale', () => {
  const required = og('title', 'عنوان') + og('description', 'وصف') + og('image', '/car.jpg');
  assert.equal(check('og-tags', required + og('locale', 'ar_EG')).status, 'pass');
  assert.equal(check('og-tags', required).status, 'pass');
  assert.equal(check('og-tags', required + og('locale', 'ar-EG')).details.invalidLocale, true);
  assert.equal(check('og-tags', required + og('locale', 'ar-EG')).status, 'warn');
  assert.equal(check('og-tags', og('title', 'عنوان')).status, 'warn');
  assert.deepEqual(check('og-tags', og('title', 'عنوان') + og('image', '/car.jpg')).details.missing, ['og:description']);
  assert.equal(check('og-tags', og('title', '')).status, 'fail');
});

test('requires a viewport directive that sets the device width', () => {
  assert.equal(check('meta-viewport', '<meta name=viewport content="WIDTH = DEVICE-WIDTH, initial-scale=1">').status, 'pass');
  assert.equal(check('meta-viewport', '<meta name=viewport content="max-width=device-width">').status, 'warn');
  assert.equal(check('meta-viewport', '<meta name=viewport content="width=device-width-extra">').status, 'warn');
  assert.equal(check('meta-viewport', '<meta name=viewport content="initial-scale=1">').status, 'warn');
  assert.equal(check('meta-viewport', '').status, 'fail');
});

test('generates bidirectional spelling and dialect variants while preserving the original', () => {
  const original = 'أريد سيارة في القاهرة';
  const variants = keywordVariants(original);
  assert.equal(variants[0], original);
  assert.equal(new Set(variants).size, variants.length);
  for (const form of ['اريد سيارة في القاهرة', 'عايز سيارة في القاهرة', 'أبغى سيارة في القاهرة',
    'أريد سياره في القاهرة', 'أريد السيارة في القاهرة', 'أريد سيارة في قاهرة']) {
    assert.ok(variants.includes(form), form);
  }
  assert.ok(!variants.includes('الأريد سيارة في القاهرة'));
  assert.ok(keywordVariants('مدرسه فتى').includes('مدرسة فتى'));
  assert.ok(keywordVariants('مدرسه فتى').includes('مدرسه فتي'));
  assert.ok(keywordVariants('ارشاد').includes('إرشاد'));
  assert.ok(keywordVariants('اراء').includes('آراء'));
  assert.ok(keywordVariants('بكام السيارة؟').includes('كم سعر السيارة؟'));
  assert.ok(keywordVariants('كم سعر السيارة؟').includes('بكام السيارة؟'));
  assert.ok(keywordVariants('كيف أشتري').includes('شلون أشتري'));
  assert.ok(keywordVariants('فين المعرض').includes('أين المعرض'));
  assert.ok(keywordVariants('الحين').includes('دلوقتي'));
  assert.ok(keywordVariants('النهارده').includes('اليوم'));
  assert.deepEqual(keywordVariants('SEO 2024'), ['SEO 2024']);
  assert.equal(keywordVariants('أحمد إرشاد آراء إدارة أسعار أعمال ألعاب أدوات أخبار أعلام').length, 30);
});

test('transliterates Arabic into bounded ASCII slugs', () => {
  assert.equal(suggestSlug('أسعار الشقق في القاهرة'), 'asaar-shaqaq-fi-qahra');
  assert.equal(suggestSlug('  السَّيَّارة — Café ٢٠٢٤! '), 'siara-cafe-2024');
  assert.equal(suggestSlug('الشمس / القمر'), 'shamas-qamar');
  assert.equal(suggestSlug('الشاي البرتقال'), 'shai-brtqal');
  assert.equal(suggestSlug('🤔؟'), '');
  assert.equal(suggestSlug('ال'), 'al');
  assert.equal(suggestSlug('x'.repeat(59) + ' end'), 'x'.repeat(59));
  assert.equal(suggestSlug('x'.repeat(70)).length, 60);
});

test('recognizes Arabic stop words before stemming', () => {
  for (const word of ['فِي', 'إلى', 'الى', 'عَلَى', 'عن', 'التي', 'هذه', 'ثم']) {
    assert.equal(isStopWord(word), true, word);
  }
  for (const word of ['سيارة', 'مستعملة', 'القاهرة', 'SEO', '']) {
    assert.equal(isStopWord(word), false, word);
  }
});
