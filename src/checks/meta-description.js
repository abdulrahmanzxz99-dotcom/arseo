import { result } from './result.js';

export default {
  id: 'meta-description',
  weight: 10,
  run({ page, keyword, match }) {
    const length = [...page.metaDescription].length;
    const hasKeyword = keyword.length ? match(page.metaDescription).count > 0 : null;
    const details = { length, hasKeyword };
    if (!length) return result('fail', 'الوصف التعريفي مفقود.', 'The meta description is missing.', details);
    if (hasKeyword === false) return result('fail', 'أضف العبارة المفتاحية إلى الوصف التعريفي.', 'Include the keyword in the meta description.', details);
    if (length < 70 || length > 160) {
      return result('warn', 'اجعل الوصف التعريفي بين 70 و160 حرفًا.', 'Keep the meta description between 70 and 160 characters.', details);
    }
    return result('pass', 'يستوفي الوصف التعريفي المتطلبات.', 'The meta description meets the requirements.', details);
  }
};
