import { suggestSlug } from '../slug.js';
import { result } from './result.js';

// Match encoded UTF-8 characters individually so an invalid byte cannot mask a valid neighbor.
const ESCAPED_CHARACTER = /%(?:[c-d][\da-f]%[89ab][\da-f]|e[\da-f](?:%[89ab][\da-f]){2}|f[0-4](?:%[89ab][\da-f]){3}|[0-7][\da-f])/giu;

function decodePath(path) {
  return path.replace(ESCAPED_CHARACTER, encoded => {
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  });
}

function pathOf(url) {
  if (!url) return;
  try {
    if (/^\/(?![\\/])/u.test(url)) return new URL(url, 'https://example.invalid').pathname;
    const target = new URL(url);
    if (['http:', 'https:'].includes(target.protocol)) return target.pathname;
  } catch {
    // An invalid URL has no path to audit.
  }
}

export default {
  id: 'arabic-url',
  weight: 4,
  run({ page, url }) {
    const path = pathOf(url) ?? pathOf(page.canonical);
    if (!path) return result('pass', 'رابط الصفحة غير معروف.', 'The page URL is unknown.', { skipped: true });
    const decodedPath = decodePath(path);
    const lastSegment = path.split('/').filter(Boolean).at(-1) ?? '';
    const details = { decodedPath, encodedLength: path.length, suggestedSlug: suggestSlug(decodePath(lastSegment)) };
    if (path.length > 115) {
      return result('fail', 'يتجاوز المسار المشفّر ١١٥ حرفًا.', 'The encoded path exceeds 115 characters.', details);
    }
    if (/\p{Script=Arabic}/u.test(decodedPath)) {
      return result('warn', 'يحتوي مسار الرابط على أحرف عربية تطيل الرابط عند مشاركته.', 'The path contains Arabic characters that lengthen the URL when shared.', details);
    }
    return result('pass', 'مسار الرابط قصير ولا يحتوي على أحرف عربية.', 'The path is short and contains no Arabic characters.', details);
  }
};
