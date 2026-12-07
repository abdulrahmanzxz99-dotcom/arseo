export interface NormalizeOptions {
  taMarbuta?: boolean;
}

export interface KeywordMatches {
  count: number;
  /** Zero-based token offsets. */
  positions: number[];
}

export interface ExtractOptions {
  /** Page URL used to resolve links and compare their origins. */
  url?: string;
}

export type Heading = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface ExtractedPage {
  lang: string;
  dir: string;
  title: string;
  metaDescription: string;
  canonical: string;
  robots: string;
  hreflang: { lang: string; href: string }[];
  og: Record<string, string>;
  viewport: string;
  sentences: string[];
  headings: Record<Heading, string[]>;
  paragraphs: string[];
  text: string;
  wordCount: number;
  images: { src: string; alt: string }[];
  links: { href: string; text: string; internal: boolean }[];
  jsonLd: (JsonValue | { error: string })[];
}

export interface AuditOptions extends ExtractOptions {
  keyword?: string;
  /** Preferred report language. Each check still returns both translations. */
  lang?: string;
}

export type CheckId =
  | 'html-lang-dir'
  | 'title-length'
  | 'title-keyword'
  | 'meta-description'
  | 'h1'
  | 'heading-structure'
  | 'keyword-first-paragraph'
  | 'keyword-density'
  | 'content-length'
  | 'image-alt'
  | 'links'
  | 'canonical'
  | 'robots'
  | 'structured-data'
  | 'arabic-url'
  | 'hreflang'
  | 'readability-ar'
  | 'mixed-digits'
  | 'og-tags'
  | 'meta-viewport';

export interface CheckOutcome {
  status: 'pass' | 'warn' | 'fail';
  message: { ar: string; en: string };
  details: Record<string, unknown>;
}

export interface CheckResult extends CheckOutcome {
  id: CheckId;
  weight: number;
}

export interface CheckContext {
  page: ExtractedPage;
  url?: string;
  headingLevels: number[];
  jsonLdValidCount: number;
  linkType(href: string): boolean | null;
  words: string[];
  keyword: string[];
  keywordMatches: KeywordMatches;
  matchWords(words: string[]): KeywordMatches;
  match(text: string): KeywordMatches;
}

export interface CheckDefinition {
  readonly id: CheckId;
  readonly weight: number;
  run(context: CheckContext): CheckOutcome;
}

export interface AuditResult {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  checks: CheckResult[];
  stats: {
    wordCount: number;
    keywordCount: number;
    keywordDensity: number;
    lang: string;
  };
}

export interface SiteFetchResponse {
  status: number;
  url?: string;
  headers?: Pick<Headers, 'get'>;
  body?: Response['body'];
  text(): Promise<string>;
}

export interface SiteAuditOptions {
  limit?: number;
  concurrency?: number;
  timeoutMs?: number;
  userAgent?: string;
  keywords?: Record<string, string>;
  fetch?: (url: string, init: RequestInit) => Promise<SiteFetchResponse>;
}

export type SiteFindingId =
  | 'duplicate-title'
  | 'duplicate-description'
  | 'keyword-cannibalization'
  | 'broken-internal-links'
  | 'orphan-pages'
  | 'non-200-pages'
  | 'redirect-chains'
  | 'missing-arabic-lang';

export interface SiteFinding {
  id: SiteFindingId;
  severity: 'error' | 'warning';
  message: { ar: string; en: string };
  urls: string[];
}

export interface SitePage {
  url: string;
  status: number | null;
  finalUrl: string;
  /** Destination URLs in the order they were followed. */
  redirects: string[];
  responseTimeMs: number;
  score: number | null;
  grade: AuditResult['grade'] | null;
  checks: CheckResult[];
  error?: string;
}

export interface SiteAuditResult {
  site: string;
  pages: SitePage[];
  findings: SiteFinding[];
  summary: { pages: number; avgScore: number; errors: number; warnings: number };
}

export function normalize(text: string, opts?: NormalizeOptions): string;
export function tokenize(text: string): string[];
/** Light matching heuristic with no support for broken plurals. */
export function stem(word: string): string;
export function matchesKeyword(text: string, keyword: string): KeywordMatches;
export function extract(html: string, options?: ExtractOptions): ExtractedPage;
export function audit(html: string, options?: AuditOptions): AuditResult;
export function keywordVariants(keyword: string): string[];
export function suggestSlug(text: string): string;
export function auditSite(input: string, options?: SiteAuditOptions): Promise<SiteAuditResult>;
export const CHECKS: readonly Readonly<CheckDefinition>[];
