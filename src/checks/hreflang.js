import { result } from './result.js';

const languages = new Intl.DisplayNames('en', { type: 'language', fallback: 'none' });

function validCode(code) {
  if (code === 'x-default') return true;
  if (!/^[a-z]{2,3}(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?$/u.test(code)) return false;
  return languages.of(code.split('-')[0]) !== undefined;
}

function absoluteUrl(value) {
  if (!/^https?:\/\//iu.test(value ?? '')) return;
  try {
    const url = new URL(value);
    url.hash = '';
    return url.href.replace(/%[\da-f]{2}/giu, escape => escape.toUpperCase());
  } catch {
    // The alternate must point to a valid absolute HTTP URL.
  }
}

export default {
  id: 'hreflang',
  weight: 5,
  run({ page, url }) {
    if (!page.hreflang.length) {
      return result('pass', 'لا توجد روابط بديلة محددة حسب اللغة.', 'No hreflang alternates are declared.', { skipped: true });
    }
    const current = absoluteUrl(url) ?? absoluteUrl(page.canonical);
    const invalidCodes = new Set();
    const duplicateCodes = new Set();
    const invalidHrefs = new Set();
    const seen = new Set();
    let self = false;
    for (const { lang, href } of page.hreflang) {
      const code = lang.toLowerCase();
      const target = absoluteUrl(href);
      if (!validCode(code)) invalidCodes.add(lang);
      else if (code !== 'x-default' && target && target === current) self = true;
      if (seen.has(code)) duplicateCodes.add(code);
      if (!target) invalidHrefs.add(href);
      seen.add(code);
    }
    const details = {
      invalidCodes: [...invalidCodes],
      duplicateCodes: [...duplicateCodes],
      invalidHrefs: [...invalidHrefs],
      missingSelf: Boolean(current && !self),
      missingDefault: page.hreflang.length >= 2 && !seen.has('x-default')
    };
    if (invalidCodes.size || duplicateCodes.size || invalidHrefs.size) {
      return result('fail', 'صحّح رموز اللغات والروابط البديلة وأزل الرموز المكررة.', 'Fix invalid language codes and URLs, and remove duplicate codes.', details);
    }
    if (details.missingSelf || details.missingDefault) {
      return result('warn', 'أكمل الإشارة إلى الصفحة الحالية والرابط الافتراضي عند الحاجة.', 'Add the self-reference and x-default alternate where required.', details);
    }
    return result('pass', 'الروابط البديلة حسب اللغة صالحة.', 'The hreflang alternates are valid.', details);
  }
};
