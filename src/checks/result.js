/**
 * @param {'pass'|'warn'|'fail'} status
 * @param {string} ar
 * @param {string} en
 * @param {Record<string, unknown>} details
 */
export function result(status, ar, en, details) {
  return { status, message: { ar, en }, details };
}

export function skipped() {
  return result('pass', 'لم تُحدّد عبارة مفتاحية.', 'No keyword was provided.', { skipped: true });
}
