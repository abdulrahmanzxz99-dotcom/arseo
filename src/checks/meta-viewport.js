import { result } from './result.js';

export default {
  id: 'meta-viewport',
  weight: 5,
  run({ page }) {
    const { viewport } = page;
    const details = { viewport };
    if (!viewport) return result('fail', 'أضف وسم إعدادات العرض.', 'Add the viewport meta tag.', details);
    if (!viewport.split(/[,;]/u).some(part => /^\s*width\s*=\s*device-width\s*$/iu.test(part))) {
      return result('warn', 'اضبط عرض الصفحة ليتوافق مع عرض الجهاز.', 'Set the viewport width to device-width.', details);
    }
    return result('pass', 'عرض الصفحة مضبوط وفق عرض الجهاز.', 'The viewport width matches the device width.', details);
  }
};
