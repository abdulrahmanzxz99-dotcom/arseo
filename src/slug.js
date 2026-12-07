import { normalize } from './normalize.js';

// Use a plain Latin spelling and insert a default "a" only in wholly unvowelled words.
const LETTERS = {
  ا: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'dh',
  ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a',
  غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w',
  ي: 'i', ة: 'a', ء: '', ؤ: 'w', ئ: 'i'
};

/** @param {string} text */
export function suggestSlug(text) {
  return normalize(text, { taMarbuta: false })
    .replace(/(?:(?=\p{L})\p{Script=Arabic})+/gu, word => {
      const base = word.startsWith('ال') && word.length > 2 ? word.slice(2) : word;
      const letters = [...base].map(letter => LETTERS[letter] ?? '-').filter(Boolean);
      const spelling = letters.join('');
      return /[aeiou-]/u.test(spelling) ? spelling : letters.join('a');
    })
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-|-$/gu, '')
    .slice(0, 60)
    .replace(/-$/u, '');
}
