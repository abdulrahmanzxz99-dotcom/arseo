import { normalize } from './normalize.js';

/** @param {string} text */
export function tokenize(text) {
  return normalize(text).match(/(?:[0-9]|(?=\p{L})[\p{Script=Arabic}\p{Script=Latin}])+/gu) ?? [];
}
