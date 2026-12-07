import { normalize } from './normalize.js';

const STOP_WORDS = new Set(
  'في من إلى على عن مع بين خلال حتى منذ عند قبل بعد ضمن لدى إن أن أنّ كان كانت يكون هو هي هم هن نحن أنا أنت هذا هذه ذلك تلك هؤلاء الذي التي الذين اللاتي ما ماذا كيف أين متى لماذا هل كم لا لم لن ثم أو و ف كل أي غير بعض'.split(' ').map(word => normalize(word))
);

export function isStopWord(word) {
  return STOP_WORDS.has(normalize(word));
}
