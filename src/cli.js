import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { audit, auditSite, keywordVariants, suggestSlug } from './index.js';
import { toHtml, toMarkdown } from './report/index.js';
import { labelsFor } from './report/labels.js';

const { version } = createRequire(import.meta.url)('../package.json');
const HELP = `arseo — تدقيق تحسين محركات البحث للمحتوى العربي / Arabic SEO auditing

Usage / الاستخدام
  arseo audit <url|file.html> [-k keyword] [--lang ar|en] [--json|--md|--html out.html] [--min-score N]
  arseo site <url> [--limit 50] [--concurrency 4] [--lang ar|en] [--json|--md|--html out.html]
  arseo variants "<keyword>"
  arseo slug "<arabic title>"
  arseo --help | -h | --version

audit       تدقيق صفحة واحدة / Audit one page
site        تدقيق عدة صفحات من موقع / Audit multiple pages on a site
variants    عرض الصيغ الإملائية للكلمة / Print spelling variants
slug        توليد مسار للرابط من العنوان / Generate a URL slug from a title

العربية هي لغة التقرير الافتراضية. يطبع --json و--md التقرير، ويحفظه --html في ملف.
Arabic is the default. --json and --md print the report. --html saves it to a file.
يُرجع --min-score الرمز 1 إذا انخفضت الدرجة عن الحد. أخطاء الاستخدام تُرجع الرمز 2.
--min-score exits 1 below the threshold. Usage errors exit 2.
`;

const formats = {
  json: { type: 'boolean' },
  md: { type: 'boolean' },
  html: { type: 'string' }
};
const reportOptions = { ...formats, lang: { type: 'string', default: 'ar' } };
const commands = {
  audit: {
    ...reportOptions,
    keyword: { type: 'string', short: 'k' },
    'min-score': { type: 'string' }
  },
  site: {
    ...reportOptions,
    limit: { type: 'string' },
    concurrency: { type: 'string' }
  },
  slug: {},
  variants: {}
};

function numberOption(value, name, min, max, integer) {
  if (value === undefined) return undefined;
  const number = Number(value);
  const valid = integer ? Number.isSafeInteger(number) : /^(?:\d+(?:\.\d+)?|\.\d+)$/u.test(value);
  if (!value.trim() || !valid || number < min || number > max) {
    throw new Error(`Invalid --${name}. Expected ${integer ? 'an integer' : 'a number'} from ${min} to ${max}.`);
  }
  return number;
}

function parseCommand(command, args) {
  if (!Object.hasOwn(commands, command)) throw new Error(`Unknown command: ${command ?? '(missing)'}`);
  const { values, positionals } = parseArgs({ args, options: commands[command], allowPositionals: true });
  if (positionals.length !== 1 || !positionals[0].trim()) {
    throw new Error(`The ${command} command requires exactly one input.`);
  }
  if (values.lang !== undefined && !['ar', 'en'].includes(values.lang)) {
    throw new Error('--lang must be ar or en.');
  }
  if (Object.keys(formats).filter(format => values[format] !== undefined).length > 1) {
    throw new Error('Choose only one of --json, --md, or --html.');
  }
  if (values.html !== undefined && !values.html.trim()) throw new Error('--html requires an output path.');
  return { input: positionals[0], values };
}

function readHttpUrl(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error('Expected an absolute HTTP(S) URL.');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Expected an absolute HTTP(S) URL without credentials.');
  }
  return url.href;
}

async function auditInput(input, options, fetchPage) {
  if (!/^[a-z][a-z\d+.-]*:/iu.test(input) || /^[a-z]:[/\\]/iu.test(input)) {
    return audit(await readFile(input, 'utf8'), options);
  }
  const url = readHttpUrl(input);
  const response = await fetchPage(url);
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`HTTP ${response.status} while fetching ${url}.`);
  }
  return audit(await response.text(), { ...options, url: response.url || url });
}

const statusColor = { pass: 32, warn: 33, fail: 31 };

function toTerminal(result, lang, color) {
  const labels = labelsFor(lang);
  function statusText(status) {
    const text = `[${labels[status]}]`;
    return color ? `\x1b[${statusColor[status]}m${text}\x1b[0m` : text;
  }
  function checkLines(checks) {
    return checks.map(check => `${statusText(check.status)} ${check.id} — ${check.message[lang]}`);
  }
  function pageLines(page) {
    const score = page.score === null
      ? `${labels.http} ${page.status ?? '—'} — ${labels.unscored}`
      : `${labels.score} ${page.score}/100 · ${labels.grade} ${page.grade}`;
    return [score, ...checkLines(page.checks)];
  }
  if (!result.pages) return pageLines(result).join('\n');
  return [
    result.site,
    `${labels.average} ${result.summary.avgScore}/100 · ${labels.pages} ${result.summary.pages}`,
    ...result.pages.flatMap(page => ['', page.url, ...pageLines(page)]),
    '',
    labels.findings,
    ...result.findings.flatMap(finding => [
      `${statusText(finding.severity === 'error' ? 'fail' : 'warn')} ${finding.id} — ${finding.message[lang]}`,
      ...finding.urls.map(url => `  ${url}`)
    ])
  ].join('\n');
}

export async function run(argv, {
  stdout = process.stdout,
  stderr = process.stderr,
  fetch: fetchPage = globalThis.fetch,
  env = process.env
} = {}) {
  const [command, ...args] = argv;
  if (argv.length === 1 && ['--help', '-h', '--version'].includes(command)) {
    stdout.write(command === '--version' ? version + '\n' : HELP);
    return 0;
  }
  if (Object.hasOwn(commands, command) && args.length === 1 && ['--help', '-h'].includes(args[0])) {
    stdout.write(HELP);
    return 0;
  }
  try {
    const { input, values } = parseCommand(command, args);
    if (command === 'variants' || command === 'slug') {
      const output = command === 'slug' ? suggestSlug(input) : keywordVariants(input).join('\n');
      stdout.write(output + '\n');
      return 0;
    }
    const lang = values.lang;
    const minScore = numberOption(values['min-score'], 'min-score', 0, 100, false);
    const result = command === 'audit'
      ? await auditInput(input, { keyword: values.keyword, lang }, fetchPage)
      : await auditSite(readHttpUrl(input), {
        limit: numberOption(values.limit, 'limit', 1, Number.MAX_SAFE_INTEGER, true),
        concurrency: numberOption(values.concurrency, 'concurrency', 1, Number.MAX_SAFE_INTEGER, true),
        fetch: fetchPage
      });

    if (values.html !== undefined) {
      await writeFile(values.html, toHtml(result, lang), 'utf8');
    } else if (values.md) {
      stdout.write(toMarkdown(result, lang));
    } else if (values.json) {
      stdout.write(JSON.stringify(result, null, 2) + '\n');
    } else {
      stdout.write(toTerminal(result, lang, stdout.isTTY && !Object.hasOwn(env, 'NO_COLOR')) + '\n');
    }
    return minScore !== undefined && result.score < minScore ? 1 : 0;
  } catch (error) {
    stderr.write(`arseo: ${error.message}\nUse arseo --help. للمساعدة استخدم arseo --help.\n`);
    return 2;
  }
}
