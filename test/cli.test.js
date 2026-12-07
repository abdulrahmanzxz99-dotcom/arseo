import assert from 'node:assert/strict';
import { mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { run } from '../src/cli.js';
import { toHtml, toMarkdown } from '../src/report/index.js';

const fixture = 'test/fixtures/arabic-page.html';
const site = 'https://arabic.example';

async function call(args, { fetch = () => assert.fail('Unexpected fetch'), isTTY, env = {} } = {}) {
  let stdout = '';
  let stderr = '';
  const code = await run(args, {
    stdout: { isTTY, write: value => { stdout += value; } },
    stderr: { write: value => { stderr += value; } },
    env,
    fetch
  });
  return { code, stdout, stderr };
}

test('prints bilingual help, the package version, spelling variants and a slug', async () => {
  for (const flag of ['--help', '-h']) {
    const result = await call([flag]);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /Usage \/ الاستخدام/u);
    assert.match(result.stdout, /arseo site/u);
    assert.equal(result.stderr, '');
  }
  const { version } = JSON.parse(await readFile('package.json', 'utf8'));
  assert.deepEqual(await call(['--version']), { code: 0, stdout: version + '\n', stderr: '' });
  const variants = await call(['variants', 'أين']);
  assert.equal(variants.code, 0);
  assert.deepEqual(variants.stdout.trim().split('\n').slice(0, 4), ['أين', 'اين', 'فين', 'وين']);
  assert.deepEqual(await call(['slug', 'دليل السيارات ٢٠٢٦']), {
    code: 0, stdout: 'dlil-siarat-2026\n', stderr: ''
  });
});

test('audits a local file as JSON and sets the minimum score exit code', async () => {
  const args = ['audit', 'examples/arabic-page.html', '-k', 'سيارة مستعملة', '--lang', 'en', '--json'];
  const { code, stdout, stderr } = await call(args);
  assert.equal(code, 0);
  assert.equal(stderr, '');
  const result = JSON.parse(stdout);
  assert.equal(result.stats.lang, 'en');
  assert.ok(result.stats.keywordCount > 0);
  assert.ok(result.checks.some(check => check.id === 'title-keyword' && !check.details.skipped));
  assert.ok(result.score > 0 && result.score < 100);
  const below = await call([...args, '--min-score', String(result.score + 1)]);
  assert.equal(below.code, 1);
  assert.deepEqual(JSON.parse(below.stdout), result);
  assert.equal((await call([...args, '--min-score', String(result.score)])).code, 0);
});

test('audits a fetched URL using the final URL in page checks', async () => {
  const result = await call(['audit', site, '--json'], {
    fetch: async address => {
      assert.equal(address, site + '/');
      return { status: 200, url: site + '/سيارة', text: async () => '<html lang="ar" dir="rtl"></html>' };
    }
  });
  assert.equal(result.code, 0);
  const { checks } = JSON.parse(result.stdout);
  assert.equal(checks.find(check => check.id === 'arabic-url').details.decodedPath, '/سيارة');
});

test('prints localized terminal fixes and respects TTY and NO_COLOR', async () => {
  const args = ['audit', fixture];
  const ar = await call(args);
  assert.match(ar.stdout, /الدرجة 100\/100 · التقدير A/u);
  assert.match(ar.stdout, /\[ناجح\] html-lang-dir/u);
  assert.ok(!ar.stdout.includes('\x1b['));
  const enArgs = [...args, '-k', 'unmatched', '--lang', 'en'];
  const en = await call(enArgs, { isTTY: true });
  assert.match(en.stdout, /\x1b\[31m\[Fail\]\x1b\[0m title-keyword — The keyword is missing from the title./u);
  const noColor = await call(enArgs, { isTTY: true, env: { NO_COLOR: '' } });
  assert.match(noColor.stdout, /\[Fail\] title-keyword — The keyword is missing from the title./u);
  assert.ok(!noColor.stdout.includes('\x1b['));
});

test('site CLI and renderers include pages and finding URLs', async () => {
  const fetch = async address => {
    const path = new URL(address).pathname;
    if (path === '/robots.txt') return new Response(null, { status: 404 });
    if (path === '/sitemap.xml') return new Response('<urlset><url><loc>/first</loc></url><url><loc>/next</loc></url></urlset>');
    assert.equal(path, '/first');
    return new Response('<html lang="en" dir="ltr"><title>A page</title></html>');
  };
  const args = ['site', site, '--limit', '1', '--concurrency', '1', '--lang', 'en'];
  const json = await call([...args, '--json'], { fetch });
  assert.equal(json.code, 0);
  const result = JSON.parse(json.stdout);
  assert.equal(result.summary.pages, 1);
  assert.deepEqual(result.findings.find(finding => finding.id === 'missing-arabic-lang').urls, [site + '/first']);
  const terminal = await call(args, { fetch });
  assert.equal(terminal.code, 0);
  assert.match(terminal.stdout, /\[Warning\] missing-arabic-lang — Some pages do not declare Arabic/u);
  const markdown = await call([...args, '--md'], { fetch });
  assert.equal(markdown.code, 0);
  assert.match(markdown.stdout, /## Site findings/u);
  assert.match(markdown.stdout, /  - https:\/\/arabic\.example\/first/u);
  assert.match(markdown.stdout, /#### Fail/u);
  const html = toHtml(result, 'en');
  assert.match(html, /<html lang="en" dir="ltr">/u);
  assert.match(html, /<h2>Site findings<\/h2>/u);
  assert.match(html, /<li><bdi dir="ltr" class="url">https:\/\/arabic\.example\/first<\/bdi><\/li>/u);
});

test('exports page reports and escapes markup in report text', async t => {
  const markdown = await call(['audit', fixture, '--md', '--lang', 'en']);
  assert.equal(markdown.code, 0);
  assert.match(markdown.stdout, /^# Page audit report\n\nScore 100\/100/u);
  assert.match(markdown.stdout, /## Pass/u);
  const dir = await mkdtemp(join('test', 'cli-output-'));
  const output = join(dir, 'report.html');
  t.after(async () => {
    await unlink(output).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(dir);
  });
  assert.deepEqual(await call(['audit', fixture, '--html', output]), { code: 0, stdout: '', stderr: '' });
  const html = await readFile(output, 'utf8');
  assert.match(html, /<html lang="ar" dir="rtl">/u);
  assert.match(html, /<style>/u);
  assert.match(html, /class="badge">الدرجة 100\/100/u);

  const markup = '<em title="quoted">A & B</em>';
  const page = {
    score: 10, grade: 'F', checks: [{ id: 'h1', status: 'fail', message: { en: markup } }]
  };
  const fakeSite = {
    site: markup, pages: [{ ...page, url: markup }], summary: { pages: 1, avgScore: 10 },
    findings: [{ id: 'broken-internal-links', severity: 'error', message: { en: markup }, urls: [markup] }]
  };
  const safe = toHtml(fakeSite, 'en');
  assert.ok(!safe.includes('<em'));
  assert.equal(safe.split('&lt;em title=&quot;quoted&quot;&gt;A &amp; B&lt;/em&gt;').length - 1, 5);
  assert.ok(toMarkdown(page, 'en').includes('&lt;em'));
  assert.ok(!toMarkdown(page, 'en').includes('<em'));
});

test('invalid arguments produce errors and exit code 2', async () => {
  for (const args of [
    [], ['unknown'], ['audit'], ['audit', fixture, 'extra'], ['audit', fixture, '--other'],
    ['audit', fixture, '--lang', 'fr'], ['audit', fixture, '--json', '--md'],
    ['audit', fixture, '--html'], ['audit', fixture, '--min-score', '101'],
    ['audit', fixture, '--min-score', 'Infinity'], ['site', site, '--limit', '0'],
    ['site', site, '--concurrency', '1.5'], ['site', 'file.html'], ['site', 'ftp://example.com'],
    ['variants'], ['slug', '']
  ]) {
    const result = await call(args);
    assert.equal(result.code, 2, args.join(' '));
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^arseo: .+/u);
  }
});
