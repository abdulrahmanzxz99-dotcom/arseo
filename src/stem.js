import { normalize } from './normalize.js';

const PREFIXES = ['وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'و', 'ف', 'ب', 'ك', 'ل'];
const SUFFIXES = ['ات', 'ون', 'ين', 'ان', 'ها', 'هم', 'هن', 'كم', 'نا', 'يه', 'ه', 'ي', 'ك'];
const POSSESSIVES = new Set(['ها', 'هم', 'هن', 'كم', 'نا', 'ه', 'ك']);

/**
 * Light matching heuristic. It does not resolve broken plurals or distinguish
 * every affix from an identical part of a lexical root.
 * @param {string} word
 */
export function stem(word) {
  let base = normalize(word);
  if (!/^(?:(?=\p{L})\p{Script=Arabic})+$/u.test(base)) return base;

  // One-letter prefixes (و ف ب ك ل) need a 3-letter remainder, so roots like بيت/كتب stay intact.
  const prefix = PREFIXES.find(part => base.startsWith(part) && base.length >= part.length + (part.length === 1 ? 3 : 2));
  if (prefix) base = base.slice(prefix.length);

  const suffix = SUFFIXES.find(part => base.endsWith(part) && base.length >= part.length + (part === 'ك' ? 3 : 2));
  if (!suffix) return base;

  base = base.slice(0, -suffix.length);
  // A feminine noun may expose a written ت before its possessive suffix.
  if (POSSESSIVES.has(suffix) && base.endsWith('ت') && base.length > 2) return base.slice(0, -1);
  return base;
}
