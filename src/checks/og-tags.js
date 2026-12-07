import { result } from './result.js';

export default {
  id: 'og-tags',
  weight: 5,
  run({ page }) {
    const missing = ['og:title', 'og:description', 'og:image'].filter(property => !page.og[property]);
    const locale = page.og['og:locale'] ?? null;
    const invalidLocale = locale !== null && !/^[a-z]{2,3}_[A-Z]{2}$/u.test(locale);
    const details = { missing, locale, invalidLocale };
    if (missing.length === 3) {
      return result('fail', 'أضف العنوان والوصف والصورة للمشاركة عبر Open Graph.', 'Add the Open Graph title, description, and image.', details);
    }
    if (missing.length || invalidLocale) {
      return result('warn', 'أكمل وسوم Open Graph وتحقّق من صيغة اللغة والمنطقة مثل ar_EG.', 'Complete the Open Graph tags and use a locale format such as ar_EG.', details);
    }
    return result('pass', 'وسوم Open Graph المطلوبة مكتملة.', 'The required Open Graph tags are present.', details);
  }
};
