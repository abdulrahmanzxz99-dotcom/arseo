import { result, skipped } from './result.js';

export default {
  id: 'keyword-density',
  weight: 7,
  run({ keyword, words, keywordMatches }) {
    if (!keyword.length) return skipped();
    const count = keywordMatches.count;
    const density = words.length ? count * 100 / words.length : 0;
    const details = { count, density };
    if (density > 3) return result('warn', 'تجاوزت كثافة العبارة المفتاحية 3٪. قلّل تكرارها.', 'Keyword density exceeds 3%. Reduce repetition.', details);
    if (density < 0.5) return result('fail', 'تقلّ كثافة العبارة المفتاحية عن 0.5٪.', 'Keyword density is below 0.5%.', details);
    return result('pass', 'كثافة العبارة المفتاحية ضمن النطاق المطلوب.', 'Keyword density is within the target range.', details);
  }
};
