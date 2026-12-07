import { tokenize } from '../tokenize.js';
import { result } from './result.js';

export default {
  id: 'readability-ar',
  weight: 4,
  run({ page }) {
    const sentences = page.sentences.map(text => ({ text, words: tokenize(text).length })).filter(sentence => sentence.words);
    const averageWords = sentences.length ? sentences.reduce((sum, sentence) => sum + sentence.words, 0) / sentences.length : 0;
    const longestSentences = sentences.sort((a, b) => b.words - a.words).slice(0, 3)
      .map(({ text }) => [...text].slice(0, 120).join('').trimEnd());
    const details = { averageWords, longestSentences };
    if (averageWords > 30) {
      return result('fail', 'يتجاوز متوسط طول الجملة ٣٠ كلمة.', 'The average sentence exceeds 30 words.', details);
    }
    if (averageWords > 20) {
      return result('warn', 'اختصر الجمل ليصبح متوسط طولها ٢٠ كلمة أو أقل.', 'Shorten sentences to an average of 20 words or fewer.', details);
    }
    return result('pass', 'متوسط طول الجملة ٢٠ كلمة أو أقل.', 'The average sentence has 20 words or fewer.', details);
  }
};
