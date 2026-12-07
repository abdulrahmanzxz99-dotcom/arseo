# arseo

[![إصدار npm](https://img.shields.io/npm/v/arabic-seo-audit)](https://www.npmjs.com/package/arabic-seo-audit)
[![الاختبارات](https://github.com/abdulrahmanzxz99-dotcom/arseo/actions/workflows/ci.yml/badge.svg)](https://github.com/abdulrahmanzxz99-dotcom/arseo/actions/workflows/ci.yml)
[![رخصة MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.en.md)

تدقّق أداة arseo صفحات الويب العربية وتعرض تحسينات عملية لمحركات البحث. قد يفوّت البحث الحرفي عن «سيارة» صيغًا مثل «السيارات» و«وسيارته» و«بالسيارة». توحّد الأداة الاختلافات الإملائية وتستخدم تجذيرًا خفيفًا لاحتساب هذه الصيغ معًا. كما تفحص اتجاه الصفحة، وروابط اللغات والمناطق البديلة، وترميز الأحرف العربية في عناوين الصفحات، وطول الجمل، والخلط بين أشكال الأرقام.

## التثبيت

تتطلب الأداة Node.js 18 أو أحدث. تعمل الواجهة والمكتبة دون اعتماديات تشغيلية.

```sh
npx arabic-seo-audit --help
npm install -g arseo
npm install arabic-seo-audit
```

يتيح التثبيت العام استخدام الأمر `arseo` مباشرةً. ثبّت الحزمة داخل مشروعك لاستخدام المكتبة. شغّل أمثلة الملفات المحلية من المجلد الرئيسي للمستودع.

## الأوامر

### تدقيق صفحة

مرّر ملف HTML أو عنوان HTTP(S) كاملًا. تعرض الأداة التقرير بالعربية افتراضيًا.

```sh
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة"
```

تبدأ نتيجة المثال بهذه الأسطر.

```text
الدرجة 83/100 · التقدير B
[ناجح] html-lang-dir — اللغة عربية واتجاه الصفحة من اليمين إلى اليسار.
```

```sh
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --lang en --json
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --md
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --html report.html
npx arabic-seo-audit audit examples/arabic-page.html -k "سيارة مستعملة" --min-score 85
```

يطبع `--json` كائنًا يحتوي على `score` و`grade` و`checks` و`stats`. يطبع `--md` تقرير Markdown، ويحفظ `--html` تقريرًا مستقلًا قابلًا للطباعة في الملف المحدد. يظل التقرير ظاهرًا مع `--min-score`، وتكون قيمة الخروج 1 إن انخفضت الدرجة عن الحد. تُرجع أخطاء الاستخدام والمدخلات القيمة 2. تظهر الألوان في الطرفية التفاعلية، ويمكن تعطيلها بتعيين `NO_COLOR`.

جرّب [صفحة المثال](examples/arabic-page.html) واطّلع على تقريرها بصيغة [HTML](examples/report.html) أو [Markdown](examples/report.md).

### تدقيق موقع

```sh
npx arabic-seo-audit site https://example.com --limit 1 --concurrency 1 --md
```

يبدأ تقرير Markdown هكذا.

```markdown
# تقرير تدقيق الموقع

https://example.com/
```

يبدأ التدقيق من `/sitemap.xml` عند توفره، وإلا يتتبّع الروابط الداخلية. يلتزم الزحف بأصل عنوان البداية وقواعد `Disallow` المطابقة في `robots.txt`. الإعداد الافتراضي هو 50 صفحة و4 طلبات متزامنة. قد يرسل فحص الروابط المعطّلة طلبات إضافية تتجاوز حدّ الصفحات. صدّر التقرير باستخدام `--json` أو `--md` أو `--html report.html`.

### اقتراح الصيغ الإملائية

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

### توليد مسار مختصر للرابط

```sh
npx arabic-seo-audit slug "دليل السيارات ٢٠٢٦"
```

```text
dlil-siarat-2026
```

### المساعدة والإصدار

```sh
npx arabic-seo-audit -h
npx arabic-seo-audit --version
```

يعرض `-h` أو `--help` المساعدة بالعربية والإنجليزية. يطبع `--version` رقم الإصدار المثبّت، مثل `0.1.0`.

## استخدام المكتبة

شغّل المثال في وحدة ES من المجلد الرئيسي للمستودع.

```js
import { readFile } from 'node:fs/promises';
import { audit, auditSite, extract, matchesKeyword, normalize, tokenize,
  stem, keywordVariants, suggestSlug, CHECKS } from 'arabic-seo-audit';

const html = await readFile('examples/arabic-page.html', 'utf8');
const page = audit(html, {
  keyword: 'سيارة مستعملة',
  url: 'https://example.com/used-cars',
  lang: 'ar'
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

- تعيد `audit(html, { keyword, url, lang })` درجةً موزونة من 0 إلى 100، وتقديرًا حرفيًا، وإحصاءات، ونتائج الفحوص. تتضمن نتيجة كل فحص المعرّف `id` والحالة `status` والوزن `weight` والرسالة باللغتين `message` والتفاصيل `details`. تستبعد الدرجة الفحوص التي تحتوي على `details.skipped`.
- تعيد `extract(html, { url })` بيانات الصفحة الوصفية والعناوين والنص الظاهر والروابط والصور وبيانات JSON-LD. مرّر عنوان الصفحة لحل الروابط النسبية ومقارنة أصولها.
- تُستخدم `normalize(text, options)` و`tokenize(text)` و`stem(word)` لتوحيد الصيغ وتقسيم النص وتجذير الكلمات. تعيد `matchesKeyword(text, keyword)` عدد التطابقات ومواضعها ابتداءً من الصفر.
- تعيد `keywordVariants(keyword)` الصيغة الأصلية وصيغًا إملائية وبعض البدائل اللهجية. تولّد `suggestSlug(text)` مسارًا بأحرف لاتينية لا يتجاوز 60 محرفًا.
- تعيد `auditSite(url, options)` عنوان الموقع `site` والصفحات `pages` والنتائج `findings` والملخص `summary`. يربط الخيار `keywords` كل عبارة مستهدفة بعنوان صفحتها. يمكن ضبط مهلة الطلب `timeoutMs` ووكيل المستخدم `userAgent` ودالة الجلب `fetch`. تتضمن الحزمة تعريفات TypeScript للواجهة العامة.

## فحوص الصفحة

| الفحص | ما يقيسه |
| --- | --- |
| `html-lang-dir` | تحديد العربية واتجاه اليمين إلى اليسار في عنصر HTML الرئيسي. |
| `title-length` | وجود عنوان وطوله ضمن النطاق المستهدف من 30 إلى 65 محرفًا. |
| `title-keyword` | ظهور العبارة المستهدفة قرب بداية العنوان. |
| `meta-description` | وجود الوصف، وطوله المستهدف من 70 إلى 160 محرفًا، واحتواؤه على العبارة إن حُدّدت. |
| `h1` | وجود عنوان رئيسي واحد يضم العبارة المستهدفة إن حُدّدت. |
| `heading-structure` | تدرّج العناوين دون تخطّي أي مستوى. |
| `keyword-first-paragraph` | ظهور العبارة في أول 100 كلمة من النص الظاهر. |
| `keyword-density` | نسبة عدد مرات ظهور العبارة إلى عدد الكلمات، والنطاق المستهدف من 0.5٪ إلى 3٪. |
| `content-length` | عدد الكلمات الظاهرة، والحد المستهدف 300 كلمة. |
| `image-alt` | الصور التي ينقصها نص بديل أو يكون نصها البديل فارغًا. |
| `links` | وجود روابط داخلية وخارجية. |
| `canonical` | وجود رابط أساسي مطلق ببروتوكول HTTP أو HTTPS. |
| `robots` | وجود توجيه `noindex` أو `none` في وسم robots يمنع الفهرسة. |
| `structured-data` | وجود بيانات JSON-LD قابلة للتحليل. |
| `arabic-url` | الأحرف العربية في المسار بعد فك ترميزه، وتجاوز طول المسار المرمّز 115 محرفًا. |
| `hreflang` | رموز اللغات والروابط المطلقة والرموز المكررة والرابط الذاتي و`x-default` عند وجود روابط بديلة. |
| `readability-ar` | متوسط عدد الكلمات في الجملة، والحد المستهدف 20 كلمة. |
| `mixed-digits` | خلط الأرقام الغربية مثل 123 والأرقام العربية الهندية مثل ١٢٣ في النص الظاهر. |
| `og-tags` | عنوان المشاركة ووصفها وصورتها وصيغة رمز اللغة والمنطقة عند وجوده. |
| `meta-viewport` | وجود إعداد عرض يتضمن `width=device-width`. |

## نتائج تدقيق الموقع

| النتيجة | معناها |
| --- | --- |
| `duplicate-title` | صفحات تتشارك العنوان نفسه بعد توحيد صيغته. |
| `duplicate-description` | صفحات تتشارك الوصف التعريفي نفسه بعد توحيد صيغته. |
| `keyword-cannibalization` | صفحات تتشارك عبارة مستنتجة من أول كلمتين مهمتين في عنوان الصفحة وعنوان H1 بعد التجذير. |
| `broken-internal-links` | روابط داخلية تؤدي إلى عناوين تُرجع رمز خطأ HTTP. |
| `orphan-pages` | عناوين في خريطة الموقع بلا روابط واردة من الصفحات التي شملها التدقيق. |
| `non-200-pages` | صفحات تعذّر الحصول منها على استجابة HTTP 200 أو تعذّرت معالجتها. |
| `redirect-chains` | صفحات تمرّ بأكثر من إعادة توجيه. |
| `missing-arabic-lang` | صفحات مدقّقة لم تحدّد رمز لغة عربيًا. |

## حدود التدقيق

التجذير خفيف، وقد يفوّت بعض جموع التكسير أو يطابق كلمات مختلفة. تفحص الأداة HTML الذي يعيده الخادم دون تنفيذ JavaScript. تقتصر النتائج على نطاق الزحف، وتُستخدم الحدود والدرجات مؤشراتٍ لتحسين المحتوى.

## المساهمة والرخصة

يوضّح [دليل المساهمة](CONTRIBUTING.md) طريقة إضافة الفحوص وتشغيل الاختبارات. تُوزّع الأداة بموجب [رخصة MIT](LICENSE).
