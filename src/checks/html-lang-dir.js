import { result } from './result.js';

export default {
  id: 'html-lang-dir',
  weight: 7,
  run({ page }) {
    const { lang, dir } = page;
    const details = { lang, dir };
    if (/^ar/iu.test(lang) && /^rtl$/iu.test(dir)) {
      return result('pass', 'اللغة عربية واتجاه الصفحة من اليمين إلى اليسار.', 'The page declares Arabic and right-to-left direction.', details);
    }
    return result('fail', 'حدّد اللغة العربية واضبط اتجاه الصفحة من اليمين إلى اليسار.', 'Declare Arabic and set the page direction to right-to-left.', details);
  }
};
