import { result } from './result.js';

export default {
  id: 'robots',
  weight: 5,
  run({ page }) {
    const noindex = page.robots.split(/[\s,]+/u).some(value => /^(?:noindex|none)$/iu.test(value));
    const details = { noindex };
    if (noindex) return result('fail', 'تمنع توجيهات برامج الزحف فهرسة الصفحة.', 'The robots directives prevent indexing.', details);
    return result('pass', 'لا تمنع توجيهات برامج الزحف فهرسة الصفحة.', 'The robots directives allow indexing.', details);
  }
};
