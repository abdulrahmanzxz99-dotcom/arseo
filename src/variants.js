import { normalize } from './normalize.js';
import { isStopWord } from './stopwords.js';

const DIALECTS = [
  ['كيف', 'ازاي', 'إزاي', 'شلون', 'وشلون'],
  ['أين', 'فين', 'وين'],
  ['أريد', 'عايز', 'عاوز', 'أبي', 'أبغى'],
  ['كم سعر', 'بكام', 'بكم'],
  ['اليوم', 'النهارده', 'النهاردة'],
  ['الآن', 'دلوقتي', 'الحين']
];
const ALEFS = 'اأإآ';
const DIALECT_WORDS = new Set(DIALECTS.flat().map(word => normalize(word)));

/** @param {string} keyword */
export function keywordVariants(keyword) {
  const variants = new Set([keyword]);
  const add = value => {
    if (variants.size < 30) variants.add(value);
  };
  const words = [...keyword.matchAll(/(?:(?=\p{L})\p{Script=Arabic}|\p{M})+/gu)];
  const plainAlefs = keyword.replace(/[أإآ]/gu, 'ا');
  add(plainAlefs);
  add(plainAlefs.replace(/ة(?!\p{L})/gu, 'ه').replace(/ى(?!\p{L})/gu, 'ي'));

  for (const dialect of DIALECTS) {
    for (const form of dialect) {
      const formWords = form.split(' ').map(word => normalize(word));
      for (const [index, word] of words.entries()) {
        const last = words[index + formWords.length - 1];
        if (!last) break;
        const phrase = keyword.slice(word.index, last.index + last[0].length);
        if (normalize(phrase) !== formWords.join(' ')) continue;
        for (const replacement of dialect) {
          add(keyword.slice(0, word.index) + replacement + keyword.slice(last.index + last[0].length));
        }
      }
    }
  }

  for (const { 0: word, index } of words) {
    const replace = value => add(keyword.slice(0, index) + value + keyword.slice(index + word.length));
    if (word.length >= 3 && !isStopWord(word) && !DIALECT_WORDS.has(normalize(word))) {
      const withArticle = word.startsWith('ال') ? word.slice(2) : 'ال' + word;
      if (withArticle.length >= 2) replace(withArticle);
    }
    const spelling = { ة: 'ه', ه: 'ة', ى: 'ي', ي: 'ى' }[word.at(-1)];
    if (spelling && word.length >= 3 && !isStopWord(word)) replace(word.slice(0, -1) + spelling);
    const initial = word.startsWith('ال') ? 2 : 0;
    for (let offset = initial; offset < word.length; offset++) {
      const letter = word[offset];
      if (!ALEFS.includes(letter) || (letter === 'ا' && offset !== initial)) continue;
      for (const alternative of ALEFS) replace(word.slice(0, offset) + alternative + word.slice(offset + 1));
    }
  }
  return [...variants];
}
