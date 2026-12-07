import assert from 'node:assert/strict';
import test from 'node:test';
import { normalize, tokenize, stem, matchesKeyword } from '../src/index.js';

test('normalizes Arabic forms, marks, digits, and Latin case', () => {
  assert.equal(normalize('  أإآٱ   فَتَـى\nمَدْرَسَة  '), 'اااا فتي مدرسه');
  assert.equal(normalize('مَدْرَسَة', { taMarbuta: false }), 'مدرسة');
  assert.equal(normalize('ه\u0670\u065fذا'), 'هذا');
  assert.equal(normalize('٠١٢٣٤٥٦٧٨٩ ۰۱۲۳۴۵۶۷۸۹'), '0123456789 0123456789');
  assert.equal(normalize(' CAFÉ\t SEO '), 'café seo');
  assert.equal(normalize(' \n '), '');
});

test('tokenizes Arabic and Latin letters and digits across punctuation', () => {
  assert.deepEqual(tokenize('سَيَّارَة، موديل ٢٠٢٤؛ جديد؟ Café-SEO_3'), ['سياره', 'موديل', '2024', 'جديد', 'café', 'seo', '3']);
  assert.deepEqual(tokenize('🤔 ،؟'), []);
  assert.deepEqual(tokenize('Latinαالعربية'), ['latin', 'العربيه']);
});

test('stems inflected forms and preserves a minimum of two letters', () => {
  for (const form of ['السيارات', 'سياره', 'بالسياره', 'وسيارته', 'سيارة', 'كالسيارات', 'للسيارات']) {
    assert.equal(stem(form), 'سيار');
  }
  assert.equal(stem('بي'), 'بي');
  assert.equal(stem('فيه'), 'في');
  assert.equal(stem('بيت'), 'بيت');
  assert.equal(stem('كتب'), 'كتب');
  assert.equal(stem('SEO'), 'seo');
  assert.notEqual(stem('كتب'), stem('كتاب'));
  assert.equal(stem('سيارتك'), stem('سيارة'));
  assert.equal(stem('جمالك'), 'جمال');
  assert.equal(stem('كتابك'), stem('كتاب'));
  assert.equal(stem('ملك'), 'ملك');
  assert.deepEqual(matchesKeyword('افحص سيارتك قبل السفر', 'سيارة'), { count: 1, positions: [1] });
});

test('matches consecutive tokens and reports zero-based positions', () => {
  assert.deepEqual(matchesKeyword('أفضل السيارات المستعملة، ثم بالسيارة المستعملة', 'سيارة مستعملة'), { count: 2, positions: [1, 4] });
  assert.deepEqual(matchesKeyword('سيارة اقتصادية مستعملة', 'سيارة مستعملة'), { count: 0, positions: [] });
  assert.deepEqual(matchesKeyword('SEO seo SEO', 'seo seo'), { count: 2, positions: [0, 1] });
  assert.deepEqual(matchesKeyword('سيارة', '؟'), { count: 0, positions: [] });
  assert.deepEqual(matchesKeyword('عام ٢٠٢٤', '2024'), { count: 1, positions: [1] });
});
