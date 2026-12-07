import { result } from './result.js';

export default {
  id: 'h1',
  weight: 10,
  run({ page, keyword, match }) {
    const headings = page.headings.h1;
    const count = headings.length;
    const hasKeyword = keyword.length ? headings.some(heading => match(heading).count > 0) : null;
    const details = { count, hasKeyword };
    if (count !== 1) return result('fail', 'استخدم عنوانًا رئيسيًا واحدًا من المستوى الأول.', 'Use exactly one H1 heading.', details);
    if (hasKeyword === false) return result('fail', 'أضف العبارة المفتاحية إلى العنوان الرئيسي.', 'Include the keyword in the H1 heading.', details);
    return result('pass', 'يستوفي العنوان الرئيسي المتطلبات.', 'The H1 heading meets the requirements.', details);
  }
};
