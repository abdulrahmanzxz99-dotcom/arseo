import { result } from './result.js';

export default {
  id: 'mixed-digits',
  weight: 3,
  run({ page }) {
    const details = { arabicIndic: /[٠-٩۰-۹]/u.test(page.text), ascii: /[0-9]/u.test(page.text) };
    if (details.arabicIndic && details.ascii) {
      return result('warn', 'وحّد شكل الأرقام في النص الظاهر.', 'Use a consistent digit style in visible text.', details);
    }
    return result('pass', 'النص الظاهر لا يخلط بين أشكال الأرقام.', 'Visible text does not mix digit styles.', details);
  }
};
