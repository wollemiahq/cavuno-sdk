/**
 * `@cavuno/board/filters` — the canonical listing-filter vocabulary and URL
 * search-param parsing for jobs-listing routes.
 *
 * One greppable convention across every tenant frontend: the vocabulary
 * arrays mirror the hosted board; seniority URL parsing follows the hosted
 * semantics exactly (trim, lowercase, dedupe — hand-typed URLs are messy).
 *
 * Map parsed filters onto the wire like:
 * ```
 * companySlug: filters.company,
 * seniority: filters.seniority,
 * remoteOption: filters.remoteOption ? [filters.remoteOption] : undefined,
 * ```
 * Category is a `jobs.search` filter only: pass `filters.category` as
 * `filters.categories` in the search body.
 * Company slugs are the URL identity; the API accepts them directly via
 * `companySlug` — never resolve slug→id client-side.
 *
 * Display labels for seniority / sort / remote options are application-owned
 * chrome words — this entry only ships the wire vocabulary and
 * parsers.
 */
import type {
  EmploymentType,
  JobSort,
  RemoteOption,
  Seniority,
} from '../types/jobs';

export const REMOTE_OPTIONS: readonly RemoteOption[] = [
  'on_site',
  'hybrid',
  'remote',
];

/**
 * The employment types the listing FILTER offers (the hosted filter UI's
 * set) — `volunteer`/`other` exist on the wire but are not filter options.
 */
export const EMPLOYMENT_TYPES: readonly EmploymentType[] = [
  'full_time',
  'part_time',
  'contract',
  'internship',
  'temporary',
];

/** All 8 platform seniority levels — the hosted filter renders the full set as a multi-select. */
export const SENIORITIES: readonly Seniority[] = [
  'entry_level',
  'associate',
  'mid_level',
  'senior',
  'lead',
  'principal',
  'director',
  'executive',
];

// Candidate-facing result ordering. `relevance` is the default
// featured-ranked browse; the explicit sorts order by the field. `oldest` is
// deliberately absent.
export const JOB_SORTS: readonly JobSort[] = [
  'relevance',
  'newest',
  'salary_high',
  'distance',
];

export const DEFAULT_SORT: JobSort = 'relevance';

/** Wire max for `companySlug` / company multi-select. Keep the FIRST N. */
const COMPANY_SLUG_MAX = 10;

/** Wire max for the `jobs.search` `categories` filter. Keep the FIRST N. */
const CATEGORY_SLUG_MAX = 10;

export interface ListingFilters {
  q?: string;
  remoteOption?: RemoteOption;
  employmentType?: EmploymentType;
  /** Multi-select (parity with the hosted board's seniority checkboxes). */
  seniority?: Seniority[];
  /**
   * Company filter as PUBLIC SLUGS (the URL identity). Multi-select tolerated
   * in URLs (comma-joined); the hosted UI applies single-replace. Map to the
   * wire as `companySlug` (`jobs.list` query / `jobs.search` filters).
   */
  company?: string[];
  /**
   * Category filter as category SLUGS (a term's `sourceSlug` or
   * `canonicalSlug`). Multi-select, comma-joined in URLs, matched as any-of.
   * Map to the wire as `categories` in `jobs.search` filters.
   */
  category?: string[];
  /** Result ordering; absent ⇒ `relevance`. */
  sort?: JobSort;
}

const SENIORITY_LOOKUP: ReadonlySet<string> = new Set(SENIORITIES);

const NON_ASCII_RE = /[^\x00-\x7f]/;

function normalizeFilterToken(value: string): string {
  const lowered = value.trim().toLowerCase();
  return NON_ASCII_RE.test(lowered) ? lowered.normalize('NFC') : lowered;
}

/**
 * Parse a small bounded token list (`max <= 10`) from an array or
 * comma-string: trim, lowercase, optional NFC, drop empties/unknowns,
 * dedupe preserving order. Because `max <= 10`, linear `includes` avoids
 * allocating a `Set` at any length.
 */
function parseTokenList<T extends string>(
  raw: unknown,
  max: number,
  allow?: ReadonlySet<string>,
): T[] | undefined {
  if (typeof raw === 'string') {
    if (!raw) return undefined;
    if (!raw.includes(',')) {
      const normalized = normalizeFilterToken(raw);
      return normalized && (!allow || allow.has(normalized))
        ? [normalized as T]
        : undefined;
    }
  } else if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }

  const values = Array.isArray(raw) ? raw : raw.split(',');
  const result: T[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const value = values[i];
    if (typeof value !== 'string') continue;
    // NFC so café (NFC) and café (NFD) dedupe to one key. toLowerCase (not
    // toLocaleLowerCase) is correct — these are identifiers, not display.
    const normalized = normalizeFilterToken(value);
    if (!normalized) continue;
    if (allow && !allow.has(normalized)) continue;
    if (result.includes(normalized as T)) continue;
    result.push(normalized as T);
    if (result.length >= max) break;
  }

  return result.length > 0 ? result : undefined;
}

/**
 * Normalise raw seniority input — an array (repeated params) or a
 * comma-string (hand-typed URL) — to valid levels, with the hosted
 * semantics: trim, lowercase, drop unknowns, dedupe preserving order.
 */
export function parseSeniority(raw: unknown): Seniority[] | undefined {
  return parseTokenList<Seniority>(raw, SENIORITIES.length, SENIORITY_LOOKUP);
}

/**
 * Normalise raw company-slug input — an array (repeated params) or a
 * comma-string (hand-typed URL) — with the hosted semantics: trim,
 * lowercase, drop empties, dedupe preserving order, then cap at 10
 * (the wire max; keep FIRST 10). Open value set (no vocabulary).
 */
export function parseCompany(raw: unknown): string[] | undefined {
  return parseTokenList(raw, COMPANY_SLUG_MAX);
}

/**
 * Normalise raw category-slug input with the same semantics as
 * {@link parseCompany}: an array or comma-string; trim, lowercase, drop
 * empties, dedupe preserving order, cap at 10 (the wire max; keep FIRST 10).
 */
export function parseCategory(raw: unknown): string[] | undefined {
  return parseTokenList(raw, CATEGORY_SLUG_MAX);
}

/**
 * Validate raw URL search params into the supported listing filters,
 * dropping unknown values (never throwing — listing URLs are public input).
 *
 * @example
 * parseListingFilters({ seniority: 'senior,lead', company: 'acme', sort: 'newest' });
 * // { seniority: ['senior', 'lead'], company: ['acme'], sort: 'newest' }
 * parseListingFilters({ category: 'engineering,design' });
 * // { category: ['engineering', 'design'] }
 */
export function parseListingFilters(
  search: Record<string, unknown>,
): ListingFilters {
  return {
    q: typeof search.q === 'string' && search.q ? search.q : undefined,
    remoteOption: REMOTE_OPTIONS.includes(search.remoteOption as RemoteOption)
      ? (search.remoteOption as RemoteOption)
      : undefined,
    employmentType: EMPLOYMENT_TYPES.includes(
      search.employmentType as EmploymentType,
    )
      ? (search.employmentType as EmploymentType)
      : undefined,
    seniority: parseSeniority(search.seniority),
    company: parseCompany(search.company),
    category: parseCategory(search.category),
    sort: JOB_SORTS.includes(search.sort as JobSort)
      ? (search.sort as JobSort)
      : undefined,
  };
}
