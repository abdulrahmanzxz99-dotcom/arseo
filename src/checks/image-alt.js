import { result } from './result.js';

export default {
  id: 'image-alt',
  weight: 7,
  run({ page }) {
    const missing = page.images.filter(image => !image.alt).length;
    const details = { total: page.images.length, missing };
    if (missing) return result('fail', 'أضف نصًا بديلًا للصور التي تفتقر إليه.', 'Add alternative text to images that are missing it.', details);
    return result('pass', 'لا توجد صور تفتقر إلى نص بديل.', 'No images are missing alternative text.', details);
  }
};
