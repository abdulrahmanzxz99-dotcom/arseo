import { parse } from './html.js';
import { tokenize } from './tokenize.js';
import { stem } from './stem.js';
import { matchTokens } from './keyword.js';
import htmlLangDir from './checks/html-lang-dir.js';
import titleLength from './checks/title-length.js';
import titleKeyword from './checks/title-keyword.js';
import metaDescription from './checks/meta-description.js';
import h1 from './checks/h1.js';
import headingStructure from './checks/heading-structure.js';
import keywordFirstParagraph from './checks/keyword-first-paragraph.js';
import keywordDensity from './checks/keyword-density.js';
import contentLength from './checks/content-length.js';
import imageAlt from './checks/image-alt.js';
import links from './checks/links.js';
import canonical from './checks/canonical.js';
import robots from './checks/robots.js';
import structuredData from './checks/structured-data.js';
import arabicUrl from './checks/arabic-url.js';
import hreflang from './checks/hreflang.js';
import readabilityAr from './checks/readability-ar.js';
import mixedDigits from './checks/mixed-digits.js';
import ogTags from './checks/og-tags.js';
import metaViewport from './checks/meta-viewport.js';

export const CHECKS = Object.freeze([
  htmlLangDir,
  titleLength,
  titleKeyword,
  metaDescription,
  h1,
  headingStructure,
  keywordFirstParagraph,
  keywordDensity,
  contentLength,
  imageAlt,
  links,
  canonical,
  robots,
  structuredData,
  arabicUrl,
  hreflang,
  readabilityAr,
  mixedDigits,
  ogTags,
  metaViewport
].map(Object.freeze));

const CREDIT = { pass: 1, warn: 0.5, fail: 0 };

/** @param {string} html @param {{keyword?: string, url?: string, lang?: string}} [options] */
export function audit(html, { keyword: input = '', url, lang = 'ar' } = {}) {
  const parsed = parse(html, { url });
  const words = tokenize(parsed.page.text);
  const keyword = tokenize(input).map(stem);
  const matchWords = tokens => matchTokens(tokens, keyword);
  const keywordMatches = matchWords(words);
  const context = { ...parsed, url, words, keyword, matchWords, keywordMatches, match: text => matchWords(tokenize(text)) };

  let maximum = 0;
  let earned = 0;
  const checks = CHECKS.map(({ id, weight, run }) => {
    const outcome = run(context);
    if (outcome.details.skipped !== true) {
      maximum += weight;
      earned += weight * CREDIT[outcome.status];
    }
    return { id, weight, ...outcome };
  });

  const score = Math.round(100 * earned / maximum);
  const grade = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
  const stats = {
    wordCount: words.length,
    keywordCount: keywordMatches.count,
    keywordDensity: words.length ? 100 * keywordMatches.count / words.length : 0,
    lang
  };
  return { score, grade, checks, stats };
}
