import { result } from './result.js';

export default {
  id: 'canonical',
  weight: 5,
  run({ page }) {
    const canonical = page.canonical;
    const details = { canonical };
    if (!canonical) return result('fail', 'الرابط الأساسي للصفحة مفقود.', 'The canonical URL is missing.', details);
    try {
      if (/^https?:\/\//iu.test(canonical) && new URL(canonical).hostname) {
        return result('pass', 'الرابط الأساسي للصفحة مطلق.', 'The canonical URL is absolute.', details);
      }
    } catch {
      // Invalid absolute URLs receive the same result as relative URLs.
    }
    return result('fail', 'استخدم رابطًا أساسيًا مطلقًا وصالحًا.', 'Use a valid absolute canonical URL.', details);
  }
};
