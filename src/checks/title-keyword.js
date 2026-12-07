import { result, skipped } from './result.js';

export default {
  id: 'title-keyword',
  weight: 10,
  run({ page, keyword, match }) {
    if (!keyword.length) return skipped();
    const { positions } = match(page.title);
    const position = positions[0] ?? null;
    const details = { position };
    if (position === null) return result('fail', 'العبارة المفتاحية غائبة عن العنوان.', 'The keyword is missing from the title.', details);
    if (position >= 3) return result('warn', 'قرّب العبارة المفتاحية من بداية العنوان.', 'Move the keyword closer to the start of the title.', details);
    return result('pass', 'تظهر العبارة المفتاحية قرب بداية العنوان.', 'The keyword appears near the start of the title.', details);
  }
};
