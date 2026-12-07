import { result } from './result.js';

export default {
  id: 'title-length',
  weight: 8,
  run({ page }) {
    const length = [...page.title].length;
    const details = { length };
    if (!length) return result('fail', 'عنوان الصفحة مفقود.', 'The page title is missing.', details);
    if (length < 30 || length > 65) {
      return result('warn', 'اجعل عنوان الصفحة بين 30 و65 حرفًا.', 'Keep the page title between 30 and 65 characters.', details);
    }
    return result('pass', 'طول عنوان الصفحة ضمن النطاق المطلوب.', 'The page title is within the target length.', details);
  }
};
