import { result, skipped } from './result.js';

export default {
  id: 'keyword-first-paragraph',
  weight: 7,
  run({ keyword, words, matchWords }) {
    if (!keyword.length) return skipped();
    const { positions } = matchWords(words.slice(0, 100));
    const details = { position: positions[0] ?? null };
    if (positions.length) return result('pass', 'تظهر العبارة المفتاحية في أول 100 كلمة.', 'The keyword appears in the first 100 words.', details);
    return result('fail', 'أدرج العبارة المفتاحية في أول 100 كلمة.', 'Include the keyword in the first 100 words.', details);
  }
};
