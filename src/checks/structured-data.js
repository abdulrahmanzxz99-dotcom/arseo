import { result } from './result.js';

export default {
  id: 'structured-data',
  weight: 4,
  run({ page, jsonLdValidCount }) {
    const details = { valid: jsonLdValidCount, invalid: page.jsonLd.length - jsonLdValidCount };
    if (jsonLdValidCount) return result('pass', 'تتضمّن الصفحة بيانات منظّمة صالحة بصيغة JSON-LD.', 'The page contains valid JSON-LD structured data.', details);
    return result('fail', 'أضف بيانات منظّمة صالحة بصيغة JSON-LD.', 'Add valid JSON-LD structured data.', details);
  }
};
