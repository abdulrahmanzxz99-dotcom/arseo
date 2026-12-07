import { tokenize } from './tokenize.js';
import { stem } from './stem.js';

/** @param {string[]} words @param {string[]} phrase Normalized and stemmed keyword tokens. */
export function matchTokens(words, phrase) {
  const positions = [];
  if (phrase.length === 0) return { count: 0, positions };

  const stems = words.map(stem);
  for (let index = 0; index <= stems.length - phrase.length; index++) {
    if (phrase.every((word, offset) => word === stems[index + offset])) positions.push(index);
  }
  return { count: positions.length, positions };
}

/** @param {string} text @param {string} keyword */
export function matchesKeyword(text, keyword) {
  return matchTokens(tokenize(text), tokenize(keyword).map(stem));
}
