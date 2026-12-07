import { result } from './result.js';

export default {
  id: 'content-length',
  weight: 8,
  run({ page }) {
    const wordCount = page.wordCount;
    const details = { wordCount };
    if (wordCount >= 300) return result('pass', 'يحتوي النص على 300 كلمة على الأقل.', 'The content contains at least 300 words.', details);
    if (wordCount >= 150) return result('warn', 'وسّع محتوى الصفحة ليبلغ 300 كلمة.', 'Expand the content to reach 300 words.', details);
    return result('fail', 'يحتوي النص على أقل من 150 كلمة.', 'The content contains fewer than 150 words.', details);
  }
};
