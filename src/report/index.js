import { labelsFor, statuses } from './labels.js';

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/gu, character => htmlEntities[character]);
}

function escapeMarkdown(value) {
  return String(value).replace(/[&<>]/gu, character => htmlEntities[character])
    .replace(/[\\`*_\[\]~|]/gu, '\\$&').replace(/[\r\n]+/gu, ' ');
}

function pageScore({ score, grade, status }, labels) {
  return score == null
    ? `${labels.http} ${status ?? '—'} · ${labels.unscored}`
    : `${labels.score} ${score}/100 · ${labels.grade} ${grade}`;
}

function siteScore({ summary }, labels) {
  return `${labels.average} ${summary.avgScore}/100 · ${labels.pages} ${summary.pages}`;
}

export function toMarkdown(result, lang = 'ar') {
  lang = lang === 'en' ? 'en' : 'ar';
  const labels = labelsFor(lang);
  const md = escapeMarkdown;

  function checksFor(page, level) {
    return statuses.flatMap(status => {
      const checks = page.checks.filter(check => check.status === status);
      if (!checks.length) return [];
      return [
        '', `${'#'.repeat(level)} ${labels[status]}`, '',
        ...checks.map(check => `- **${md(check.id)}** — ${md(check.message[lang])}`)
      ];
    });
  }

  if (!result.pages) {
    return [
      `# ${labels.pageReport}`, '', pageScore(result, labels), ...checksFor(result, 2), ''
    ].join('\n');
  }
  return [
    `# ${labels.siteReport}`, '', md(result.site), '', siteScore(result, labels),
    '', `## ${labels.findings}`, '',
    ...(result.findings.length ? result.findings.flatMap(finding => [
      `- **${labels[finding.severity]} · ${md(finding.id)}** — ${md(finding.message[lang])}`,
      ...finding.urls.map(url => `  - ${md(url)}`)
    ]) : [labels.noFindings]),
    '', `## ${labels.pages}`,
    ...result.pages.flatMap(page => [
      '', `### ${md(page.url)}`, '', pageScore(page, labels), ...checksFor(page, 4)
    ]), ''
  ].join('\n');
}

const css = `
* { box-sizing: border-box; }
body {
  margin: 0;
  background: #f0f4fa;
  color: #162439;
  font: 1rem/1.65 system-ui, sans-serif;
  overflow-wrap: anywhere;
}
main { max-width: 58rem; margin: auto; padding: clamp(1rem, 4vw, 3rem); }
header, .card {
  padding: clamp(1rem, 3vw, 1.75rem);
  margin-block-end: 1.25rem;
  border-radius: .8rem;
  background: white;
  border: 1px solid #d3dce9;
}
header { border-block-start: .3rem solid #146873; }
h1, h2, h3, p { margin: 0 0 .7rem; }
.badge {
  display: inline-block;
  border: 1px solid #146873;
  border-radius: 1rem;
  padding: .2rem .8rem;
  color: #084953;
  background: #e8f7f7;
  font-weight: 700;
}
.group { margin-block: 1.2rem; }
.group h2, .group h3, .group h4 { margin: 0; font-size: 1rem; }
.fail { color: #8f2035; }
.warn { color: #785200; }
.pass { color: #226041; }
ul { margin-block: .35rem 0; padding-inline-start: 1.5rem; }
li { margin-block: .3rem; }
.url { direction: ltr; unicode-bidi: isolate; }
@media print {
  body { background: white; }
  main { max-width: none; padding: 0; }
  header, .card { padding: .75rem; }
  h1, h2, h3, h4 { break-after: avoid; }
  li { break-inside: avoid; }
}
`;

export function toHtml(result, lang = 'ar') {
  lang = lang === 'en' ? 'en' : 'ar';
  const labels = labelsFor(lang);
  const h = escapeHtml;
  const urlText = url => `<bdi dir="ltr" class="url">${h(url)}</bdi>`;

  function checksFor(page, tag) {
    return statuses.map(status => {
      const checks = page.checks.filter(check => check.status === status);
      if (!checks.length) return '';
      const items = checks.map(check =>
        `<li><bdi dir="ltr"><strong>${h(check.id)}</strong></bdi> — ${h(check.message[lang])}</li>`
      ).join('\n');
      return `<section class="group">
<${tag} class="${status}">${labels[status]}</${tag}>
<ul>
${items}
</ul>
</section>`;
    }).filter(Boolean).join('\n');
  }

  function siteSections() {
    const items = result.findings.map(finding => {
      const status = finding.severity === 'error' ? 'fail' : 'warn';
      const urls = finding.urls.map(url => `<li>${urlText(url)}</li>`).join('\n');
      return `<li><strong class="${status}">${labels[finding.severity]}</strong> · <bdi dir="ltr">${h(finding.id)}</bdi> — ${h(finding.message[lang])}
<ul>
${urls}
</ul></li>`;
    }).join('\n');
    const findings = items ? `<ul>\n${items}\n</ul>` : `<p>${labels.noFindings}</p>`;
    const pages = result.pages.map(page => `<article class="card">
<h3>${urlText(page.url)}</h3>
<p class="badge">${h(pageScore(page, labels))}</p>
${checksFor(page, 'h4')}
</article>`).join('\n');
    return `<section class="card">
<h2>${labels.findings}</h2>
${findings}
</section>
<section>
<h2>${labels.pages}</h2>
${pages}
</section>`;
  }

  const site = Boolean(result.pages);
  const title = site ? labels.siteReport : labels.pageReport;
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${css}</style>
</head>
<body>
<main>
<header>
<h1>${title}</h1>
${site ? `<p>${urlText(result.site)}</p>\n` : ''}<p class="badge">${h(site ? siteScore(result, labels) : pageScore(result, labels))}</p>
</header>
${site ? siteSections() : `<div class="card">\n${checksFor(result, 'h2')}\n</div>`}
</main>
</body>
</html>
`;
}
