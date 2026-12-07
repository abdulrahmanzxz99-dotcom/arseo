/** @param {string} text @param {{taMarbuta?: boolean}} [opts] */
export function normalize(text, { taMarbuta = true } = {}) {
  const normalized = text
    .replace(/[\u0640\u064B-\u065F\u0670]/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/ى/gu, 'ي')
    .replace(/[٠-٩۰-۹]/gu, digit => String(digit.charCodeAt(0) & 15))
    .toLowerCase()
    .trim()
    .replace(/\s+/gu, ' ');
  return taMarbuta === false ? normalized : normalized.replace(/ة/gu, 'ه');
}
