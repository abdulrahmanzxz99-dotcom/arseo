import assert from 'node:assert/strict';
import test from 'node:test';
import { extract } from '../src/index.js';

test('extracts HTML metadata and visible text, decoding entities once', () => {
  const page = extract(`<!doctype html><HTML LANG=ar-EG DIR=rtl><head>
<title>سيارات &amp; صيانة</title><meta content="دليل &quot;مختصر&quot;" name=description>
<link rel="alternate canonical" href="https://example.test/?a=1&amp;b=2">
<meta name=robots content="index, follow">
<script type="application/ld+json">{"name":"A &amp; B","count":2}</script>
<script type=application/ld+json>{broken}</script>
<style>.test { color: red }</style></head>
<body><h1>دليل &lt;السيارات&gt;</h1><h2>الصيانة</h2>
<p>موديل&nbsp;&#1634;&#x660; &amp;lt; &mdash; جديد</p>
<!-- مخفي --><script>const invisible = "<h3>fake</h3>";</script>
<noscript>غير ظاهر</noscript><img src="/photo?a=1&amp;b=2" alt="صورة &gt; واضحة">
<img src=/other><a href=guide><strong>دليل</strong> آخر</a>
<a href="//example.test/reference">مرجع</a> <a href="https://other.test">خارجي</a>
<a href="mailto:editor@example.test">بريد</a></body></HTML>`, { url: 'https://example.test/news/index.html' });
  assert.equal(page.lang, 'ar-EG');
  assert.equal(page.dir, 'rtl');
  assert.equal(page.title, 'سيارات & صيانة');
  assert.equal(page.metaDescription, 'دليل "مختصر"');
  assert.equal(page.canonical, 'https://example.test/?a=1&b=2');
  assert.equal(page.robots, 'index, follow');
  assert.deepEqual(page.headings, { h1: ['دليل <السيارات>'], h2: ['الصيانة'], h3: [], h4: [], h5: [], h6: [] });
  assert.deepEqual(page.paragraphs, ['موديل ٢٠ &lt; — جديد']);
  assert.deepEqual(page.images, [{ src: '/photo?a=1&b=2', alt: 'صورة > واضحة' }, { src: '/other', alt: '' }]);
  assert.deepEqual(page.links, [
    { href: 'guide', text: 'دليل آخر', internal: true },
    { href: '//example.test/reference', text: 'مرجع', internal: true },
    { href: 'https://other.test', text: 'خارجي', internal: false },
    { href: 'mailto:editor@example.test', text: 'بريد', internal: false }
  ]);
  assert.deepEqual(page.jsonLd, [{ name: 'A &amp; B', count: 2 }, { error: 'Invalid JSON-LD' }]);
  assert.equal(page.text, 'دليل <السيارات> الصيانة موديل ٢٠ &lt; — جديد دليل آخر مرجع خارجي بريد');
  assert.equal(page.wordCount, 12);
});

test('recovers text from unclosed headings, paragraphs, and links', () => {
  const page = extract('<h1>عنوان <b>عربي<h2>فصل<p>أول<p>ثاني <a href=/more>رابط');
  assert.deepEqual(page.headings.h1, ['عنوان عربي']);
  assert.deepEqual(page.headings.h2, ['فصل']);
  assert.deepEqual(page.paragraphs, ['أول', 'ثاني رابط']);
  assert.deepEqual(page.links, [{ href: '/more', text: 'رابط', internal: true }]);
  assert.equal(page.text, 'عنوان عربي فصل أول ثاني رابط');
  assert.deepEqual(extract('<h1>عنوان<br>فرعي</h1>').headings.h1, ['عنوان فرعي']);
  assert.equal(extract('<p>محتوى<style>غير مرئي').text, 'محتوى');
  assert.deepEqual(extract('<img alt="1 > 0">').images, [{ src: '', alt: '1 > 0' }]);
});

test('empty HTML has empty collections and no words', () => {
  assert.deepEqual(extract(''), {
    lang: '', dir: '', title: '', metaDescription: '', canonical: '', robots: '',
    hreflang: [], og: {}, viewport: '', sentences: [],
    headings: { h1: [], h2: [], h3: [], h4: [], h5: [], h6: [] },
    paragraphs: [], text: '', wordCount: 0, images: [], links: [], jsonLd: []
  });
});
