# arseo

[![npm version](https://img.shields.io/npm/v/arabic-seo-audit)](https://www.npmjs.com/package/arabic-seo-audit)
[![CI](https://github.com/abdulrahmanzxz99-dotcom/arseo/actions/workflows/ci.yml/badge.svg)](https://github.com/abdulrahmanzxz99-dotcom/arseo/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[العربية](README.md)

arseo audits on-page SEO for Arabic content. A literal search for `سيارة` can miss `السيارات`, `وسيارته`, and `بالسيارة`. arseo normalizes spelling and uses light stemming to count those forms together. It also checks Arabic language and direction declarations, regional hreflang tags, percent-encoded paths, sentence length, and mixed numeral styles.

## Install

Use Node.js 18 or later. The CLI and library have zero runtime dependencies.

```sh
npx arabic-seo-audit --help
npm install -g arseo
npm install arabic-seo-audit
```

The global install makes `arseo` available on your PATH. Install `arseo` in your project to use the library. Run the local-file examples below from the repository root.

## Commands

### Audit a page

Pass an HTML file or an absolute HTTP(S) URL. Arabic is the default report language.

```sh
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --lang en
```

The output begins with these lines.

```text
Score 83/100 · Grade B
[Pass] html-lang-dir — The page declares Arabic and right-to-left direction.
```

```sh
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --json
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --md
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --html report.html
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --min-score 85
```

`--json` prints a JSON object with `score`, `grade`, `checks`, and `stats`. `--md` prints Markdown. `--html` writes a standalone, printable report to the given path. The last command still prints the report and exits with code 1 because the score is below 85. Usage and input errors exit with code 2. Terminal colors require a TTY and are disabled when `NO_COLOR` is set.

See the [sample HTML page](examples/arabic-page.html) and its generated [HTML report](examples/report.html) and [Markdown report](examples/report.md).

### Audit a site

```sh
npx arabic-seo-audit site https://example.com --limit 1 --concurrency 1 --lang en --md
```

The Markdown report begins with these lines.

```markdown
# Site audit report

https://example.com/
```

Site audits start from `/sitemap.xml` when available and otherwise follow internal links. They stay on the starting origin and honor matching `Disallow` rules in `robots.txt`. The defaults are 50 pages and 4 concurrent requests. Broken-link verification can make additional requests beyond the page limit. Use `--json`, `--md`, or `--html report.html` to export the results.

### Suggest spelling variants

```sh
npx arabic-seo-audit variants "أين"
```

```text
أين
اين
فين
وين
إين
آين
```

### Generate a slug

```sh
npx arabic-seo-audit slug "دليل السيارات ٢٠٢٦"
```

```text
dlil-siarat-2026
```

### Help and version

```sh
npx arabic-seo-audit -h
npx arabic-seo-audit --version
```

`-h` and `--help` print bilingual help. `--version` prints the installed package version, for example `0.1.0`.

## Library API

Use these examples in an ES module at the repository root.

```js
import { readFile } from 'node:fs/promises';
import { audit, auditSite, extract, matchesKeyword, normalize, tokenize,
  stem, keywordVariants, suggestSlug, CHECKS } from 'arabic-seo-audit';

const html = await readFile('examples/arabic-page.html', 'utf8');
const page = audit(html, {
  keyword: 'سيارة مستعملة',
  url: 'https://example.com/used-cars',
  lang: 'en'
});
console.log(page.score, page.grade);                       // 83 B
console.log(extract(html).lang);                            // ar-SA
console.log(matchesKeyword('بالسيارة وسيارته', 'سيارة'));    // { count: 2, positions: [0, 1] }

console.log(normalize('إِنجاز ٢٠٢٦'));                      // انجاز 2026
console.log(tokenize('مرحبًا SEO'));                         // ['مرحبا', 'seo']
console.log(stem('بالسيارة'));                              // سيار
console.log(keywordVariants('أين')[0]);                    // أين
console.log(suggestSlug('دليل السيارات ٢٠٢٦'));              // dlil-siarat-2026
console.log(CHECKS.length);                                 // 20

const site = await auditSite('https://example.com', {
  limit: 1,
  concurrency: 1,
  keywords: { 'https://example.com/': 'سيارة' }
});
console.log(site.summary);
```

- `audit(html, { keyword, url, lang })` returns a weighted score from 0 to 100, a letter grade, statistics, and checks. Each check includes `id`, `status`, `weight`, bilingual `message`, and `details`. Checks marked `details.skipped` are excluded from scoring.
- `extract(html, { url })` returns page metadata, headings, visible text, links, images, and JSON-LD. Supply `url` for URL resolution and origin comparisons.
- `normalize(text, options)`, `tokenize(text)`, and `stem(word)` support Arabic matching. `matchesKeyword(text, keyword)` returns the number of occurrences and their zero-based token offsets.
- `keywordVariants(keyword)` includes the original, spelling alternatives, and some dialect forms. `suggestSlug(text)` returns a Latin-script slug with a maximum length of 60 characters.
- `auditSite(url, options)` returns `site`, `pages`, `findings`, and `summary`. The optional `keywords` map sets target phrases by page URL. `timeoutMs`, `userAgent`, and `fetch` can override request defaults. Public types are included.

## Page checks

| Check | What it measures |
| --- | --- |
| `html-lang-dir` | Arabic language and right-to-left direction on the HTML element. |
| `title-length` | Presence of a title and a target length of 30–65 characters. |
| `title-keyword` | Whether the target phrase appears near the start of the title. |
| `meta-description` | Presence, target length of 70–160 characters, and phrase inclusion when supplied. |
| `h1` | Exactly one main heading, containing the target phrase when supplied. |
| `heading-structure` | Heading levels that progress without skipping a level. |
| `keyword-first-paragraph` | Whether the phrase occurs in the first 100 visible words. |
| `keyword-density` | Phrase occurrences relative to the word count, with a target of 0.5–3%. |
| `content-length` | Visible word count, with a target of at least 300 words. |
| `image-alt` | Images with missing or empty alternative text. |
| `links` | Presence of internal and external links. |
| `canonical` | An absolute HTTP(S) canonical URL. |
| `robots` | A robots meta tag that blocks indexing with `noindex` or `none`. |
| `structured-data` | Presence of parseable JSON-LD. |
| `arabic-url` | Arabic characters in the decoded path and an encoded path length above 115 characters. |
| `hreflang` | Language codes, absolute links, duplicate codes, self-reference, and `x-default` when alternates exist. |
| `readability-ar` | Average words per sentence, with a target of no more than 20. |
| `mixed-digits` | A mix of Western and Arabic-Indic digits in the visible text. |
| `og-tags` | Open Graph title, description, image, and locale format when present. |
| `meta-viewport` | A viewport declaration with `width=device-width`. |

## Site findings

| Finding | What it means |
| --- | --- |
| `duplicate-title` | Pages share the same normalized title. |
| `duplicate-description` | Pages share the same normalized meta description. |
| `keyword-cannibalization` | Pages share an inferred phrase, based on the first two non-stopwords from the title and H1 after stemming. |
| `broken-internal-links` | Internal link destinations return an HTTP error status. |
| `orphan-pages` | Sitemap URLs lack incoming links from audited pages. |
| `non-200-pages` | Pages failed to return HTTP 200 or could not be processed. |
| `redirect-chains` | Pages went through more than one redirect. |
| `missing-arabic-lang` | Audited pages do not declare an Arabic language code. |

## Limitations

The stemmer is a lightweight heuristic. It can miss irregular plurals and conflate distinct words. Audits use the HTML returned by the server and do not render JavaScript. Site findings reflect the crawl scope. Content thresholds and grades are editorial heuristics.

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md) for the check format and test instructions. arseo is released under the [MIT License](LICENSE).
