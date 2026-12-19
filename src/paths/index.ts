/**
 * Canonical board URL paths — the single source of truth for a board's
 * public URL structure. The sitemap generator (`src/sitemap/walker.ts`)
 * and every consumer (starter navigation, platform emails) build URLs
 * from these helpers, so the structure can never drift across surfaces.
 *
 * Each `*Path` returns an absolute path (leading slash, no origin);
 * `boardUrl(origin, path)` prefixes a board origin. Pure, isomorphic,
 * zero-dependency — safe to import in server runtimes, on the edge,
 * and in the browser.
 *
 * Dynamic path segments are percent-encoded (URI, not bare IRI) so
 * non-Latin board-language slugs (`SuggestionPathInput.canonicalSlug`)
 * are legal in sitemap `<loc>`, canonical/`og:url`, and email links.
 * Separators (`/`) are never encoded; already-encoded input is not
 * double-encoded.
 *
 * These paths mirror the hosted board's indexed URLs exactly (migration
 * parity). Do NOT change a pattern here without updating the hosted board
 * and the sitemap golden tests in lockstep — the structure is a locked
 * cross-surface contract.
 */

/**
 * Percent-encode one path segment for use in a URL path.
 * Round-trips already-encoded input so `%E6…` is not double-encoded.
 * Does not touch path separators — callers encode segments only.
 *
 * `:` is left unencoded so route-contract / well-known templates built via
 * `jobDetailPath(':companySlug', ':jobSlug')` stay RFC-6570-style. Real
 * board slugs are alphanumeric-plus-hyphen; non-ASCII is still encoded.
 */
const SAFE_PATH_SEGMENT_RE = /^[A-Za-z0-9\-_.!~*'():]+$/;

export function encodePathSegment(segment: string): string {
  if (SAFE_PATH_SEGMENT_RE.test(segment)) {
    return segment;
  }
  let raw = segment;
  if (segment.includes('%')) {
    try {
      raw = decodeURIComponent(segment);
    } catch {
      // Malformed % sequences — encode the raw string once.
      raw = segment;
    }
  }
  const encoded = encodeURIComponent(raw);
  return encoded.includes('%3A') ? encoded.replace(/%3A/g, ':') : encoded;
}

/**
 * Canonical reserved company slug used in confidential job detail URLs
 * (`/companies/confidential/jobs/<jobSlug>`). No real company may claim this
 * slug, and `/companies/confidential` is never a public company page.
 */
export const CONFIDENTIAL_COMPANY_SLUG = 'confidential' as const;

/**
 * Localized confidential company slugs by board language code. Non-Latin
 * scripts default to the ASCII canonical `'confidential'` so URLs stay safe
 * across sitemaps, redirects, and email links.
 */
export const CONFIDENTIAL_COMPANY_SLUGS_BY_LANGUAGE: Readonly<
  Record<string, string>
> = {
  en: 'confidential',
  de: 'vertraulich',
  fr: 'confidentiel',
  es: 'confidencial',
  pt: 'confidencial',
  nl: 'vertrouwelijk',
  it: 'riservato',
  sv: 'konfidentiell',
  da: 'fortrolig',
  nb: 'konfidensiell',
  fi: 'luottamuksellinen',
  pl: 'poufne',
  cs: 'duverne',
  tr: 'gizli',
  ja: 'confidential',
  ko: 'confidential',
  zh: 'confidential',
  hi: 'confidential',
  ru: 'confidential',
};

/** Full set of reserved confidential slugs across all supported board languages. */
export const RESERVED_CONFIDENTIAL_COMPANY_SLUGS: ReadonlySet<string> = new Set(
  Object.values(CONFIDENTIAL_COMPANY_SLUGS_BY_LANGUAGE),
);

/** Resolve the board-language confidential company slug sentinel. */
export function confidentialCompanySlug(boardLanguage?: string | null): string {
  const normalized = boardLanguage?.trim().toLowerCase().split(/[-_]/)[0];
  if (!normalized) return CONFIDENTIAL_COMPANY_SLUG;
  return (
    CONFIDENTIAL_COMPANY_SLUGS_BY_LANGUAGE[normalized] ??
    CONFIDENTIAL_COMPANY_SLUG
  );
}

/** True when `slug` matches any reserved confidential sentinel slug. */
export function isConfidentialCompanySlug(
  slug: string | null | undefined,
): boolean {
  if (!slug) return false;
  return RESERVED_CONFIDENTIAL_COMPANY_SLUGS.has(slug.trim().toLowerCase());
}

/** Job detail — the canonical, indexed job URL. Requires BOTH slugs. */
export function jobDetailPath(companySlug: string, jobSlug: string): string {
  return `/companies/${encodePathSegment(companySlug)}/jobs/${encodePathSegment(jobSlug)}`;
}

/**
 * Resolve the board-relative detail path for a public job, handling
 * confidential jobs cleanly via `detailCompanySlug` or
 * `confidentialCompanySlug(boardLanguage)`. Returns `null` when unlinkable.
 */
export function resolveJobDetailPath(
  job: {
    slug?: string | null;
    isConfidential?: boolean | null;
    detailCompanySlug?: string | null;
    company?: { slug?: string | null } | null;
  },
  boardLanguage?: string | null,
): string | null {
  if (!job.slug) return null;
  const companySlug =
    job.detailCompanySlug ??
    (job.isConfidential === true
      ? confidentialCompanySlug(boardLanguage)
      : (job.company?.slug ?? null));
  if (!companySlug) return null;
  return jobDetailPath(companySlug, job.slug);
}

/** Category (keyword) job listing. */
export function jobsCategoryPath(categorySlug: string): string {
  return `/jobs/${encodePathSegment(categorySlug)}`;
}

/** Skill job listing. */
export function jobsSkillPath(skillSlug: string): string {
  return `/jobs/skills/${encodePathSegment(skillSlug)}`;
}

/** Location job listing. */
export function jobsLocationPath(placeSlug: string): string {
  return `/jobs/locations/${encodePathSegment(placeSlug)}`;
}

/**
 * Location + category combination job listing
 * (`/jobs/locations/<place>/<category>`).
 */
export function jobsLocationCategoryPath(
  placeSlug: string,
  categorySlug: string,
): string {
  return `${jobsLocationPath(placeSlug)}/${encodePathSegment(categorySlug)}`;
}

/**
 * Location + skill combination job listing
 * (`/jobs/locations/<place>/skills/<skill>`).
 */
export function jobsLocationSkillPath(
  placeSlug: string,
  skillSlug: string,
): string {
  return `${jobsLocationPath(placeSlug)}/skills/${encodePathSegment(skillSlug)}`;
}

/** Company profile. */
export function companyPath(companySlug: string): string {
  return `/companies/${encodePathSegment(companySlug)}`;
}

/** Company market (sector) listing. */
export function companyMarketPath(marketSlug: string): string {
  return `/companies/markets/${encodePathSegment(marketSlug)}`;
}

/**
 * Suggestion kinds `suggestionPath` understands. Mirrors the wire
 * `SuggestionItem` discriminators (and `termType` for terms) without
 * importing generated OpenAPI types into the paths entry.
 */
export type SuggestionPathInput =
  | { type: 'company'; slug: string }
  | {
      type: 'market';
      slug: string;
      /** The market page's slug in the board language; routed when present. */
      canonicalSlug?: string;
    }
  | { type: 'post'; slug: string }
  | { type: 'tag'; slug: string }
  | {
      type: 'term';
      termType: 'category' | 'skill';
      /** Board-language URL slug — use `canonicalSlug` from the wire item. */
      canonicalSlug: string;
    };

/** Search scopes that own different destinations for the same suggestion. */
export type SuggestionPathScope = 'jobs' | 'companies' | 'blog';

export type SuggestionPathOptions = {
  scope: SuggestionPathScope;
  /**
   * Active place slug. When set on the `jobs` scope with a category or
   * skill term, routes into the location combination pages.
   */
  location?: string;
};

/**
 * Resolve a suggestion to a board-relative path for the given search scope
 * The API never returns an `href` because the same
 * `CompanySuggestion` means "navigate to the company page" under companies
 * scope and "apply a `companySlug` filter" under jobs scope — only the app
 * knows which.
 *
 * Returns `null` when the selection is not a navigation (jobs-scope company
 * → filter, or a kind that has no path under the active scope). Compose from
 * the existing `*Path` helpers; never string-build at the call site.
 *
 * | scope | suggestion | result |
 * | --- | --- | --- |
 * | jobs | skill | `/jobs/skills/<slug>` |
 * | jobs | category | `/jobs/<slug>` |
 * | jobs | skill + location | `/jobs/locations/<loc>/skills/<slug>` |
 * | jobs | category + location | `/jobs/locations/<loc>/<slug>` |
 * | jobs | company | `null` (apply `companySlug` filter) |
 * | jobs | market | `null` |
 * | jobs | post / tag | `null` |
 * | companies | company | `/companies/<slug>` |
 * | companies | market | `/companies/markets/<canonicalSlug ?? slug>` |
 * | companies | term / post / tag | `null` |
 * | blog | post | `/blog/<slug>` |
 * | blog | tag | `/blog/tag/<slug>` |
 * | blog | other | `null` |
 */
export function suggestionPath(
  suggestion: SuggestionPathInput,
  options: SuggestionPathOptions,
): string | null {
  const location = options.location?.trim() || undefined;

  if (options.scope === 'blog') {
    if (suggestion.type === 'post') {
      return blogPostPath(suggestion.slug);
    }
    if (suggestion.type === 'tag') {
      return blogTagPath(suggestion.slug);
    }
    return null;
  }

  if (options.scope === 'jobs') {
    if (
      suggestion.type === 'company' ||
      suggestion.type === 'market' ||
      suggestion.type === 'post' ||
      suggestion.type === 'tag'
    ) {
      return null;
    }
    if (suggestion.termType === 'skill') {
      return location
        ? jobsLocationSkillPath(location, suggestion.canonicalSlug)
        : jobsSkillPath(suggestion.canonicalSlug);
    }
    // category
    return location
      ? jobsLocationCategoryPath(location, suggestion.canonicalSlug)
      : jobsCategoryPath(suggestion.canonicalSlug);
  }

  // companies scope
  if (suggestion.type === 'company') {
    return companyPath(suggestion.slug);
  }
  if (suggestion.type === 'market') {
    return companyMarketPath(suggestion.canonicalSlug ?? suggestion.slug);
  }
  return null;
}

/** A company's salary overview. */
export function companySalaryPath(companySlug: string): string {
  return `/companies/${encodePathSegment(companySlug)}/salaries`;
}

/** Salary page for a job title. */
export function salaryTitlePath(titleSlug: string): string {
  return `/salaries/titles/${encodePathSegment(titleSlug)}`;
}

/** Salary page for a skill. */
export function salarySkillPath(skillSlug: string): string {
  return `/salaries/skills/${encodePathSegment(skillSlug)}`;
}

/** Salary page for a location. */
export function salaryLocationPath(placeSlug: string): string {
  return `/salaries/locations/${encodePathSegment(placeSlug)}`;
}

/** Blog post. */
export function blogPostPath(postSlug: string): string {
  return `/blog/${encodePathSegment(postSlug)}`;
}

/** Blog tag archive. */
export function blogTagPath(tagSlug: string): string {
  return `/blog/tag/${encodePathSegment(tagSlug)}`;
}

/** Blog author archive. */
export function blogAuthorPath(authorSlug: string): string {
  return `/blog/author/${encodePathSegment(authorSlug)}`;
}

/**
 * Candidate public profile (`/p/<handle>`). Always the default shape: a board
 * that serves profiles elsewhere (e.g. `/@<handle>`, declared through the
 * `talentProfile` route role) builds its links with its own helper, not this.
 * Only the handle is encoded.
 */
export function talentProfilePath(handle: string): string {
  return `/p/${encodePathSegment(handle)}`;
}

/**
 * Talent location page (`/talent/locations/<place>`): the candidates who live
 * in a place. Pass the place's `canonicalSlug` from the talent place list.
 */
export function talentLocationPath(placeSlug: string): string {
  return `/talent/locations/${encodePathSegment(placeSlug)}`;
}

/**
 * A digital product's page (`/products/<slug>`). Unlisted products are
 * reachable here by their exact slug.
 */
export function productPath(productSlug: string): string {
  return `/products/${encodePathSegment(productSlug)}`;
}

/**
 * A purchase's download page (`/purchases/<token>`). The token is the
 * buyer's secret: never put this path in a sitemap, analytics or a
 * shared-cache key.
 */
export function purchasePath(purchaseToken: string): string {
  return `/purchases/${encodePathSegment(purchaseToken)}`;
}

/**
 * A help center category (`/help/categories/<slug>`): the published
 * articles of one category.
 */
export function helpCategoryPath(categorySlug: string): string {
  return `/help/categories/${encodePathSegment(categorySlug)}`;
}

/** A help center article (`/help/articles/<slug>`). */
export function helpArticlePath(articleSlug: string): string {
  return `/help/articles/${encodePathSegment(articleSlug)}`;
}

/**
 * Static top-level board paths (indexed marketing + index surfaces). Kept
 * here so the sitemap and consumers share one definition of the chrome
 * routes too.
 */
export const BOARD_PATHS = {
  home: '/',
  jobs: '/jobs',
  companies: '/companies',
  salaries: '/salaries',
  salaryCompanies: '/salaries/companies',
  salaryTitles: '/salaries/titles',
  salarySkills: '/salaries/skills',
  salaryLocations: '/salaries/locations',
  blog: '/blog',
  about: '/about',
  privacyPolicy: '/privacy-policy',
  termsOfService: '/terms-of-service',
  cookiePolicy: '/cookie-policy',
  impressum: '/impressum',
  talent: '/talent',
  talentLocations: '/talent/locations',
  employers: '/employers',
  /**
   * Alert-email surfaces. Promoted out of raw literals in
   * the job-alerts composer so /go indirection and email composition share
   * one definition.
   */
  alertsManage: '/alerts/manage',
  /**
   * @deprecated Use `subscribeConfirm`. The confirmation page for job alerts
   * and newsletter sign-ups alike. Links already sent point here, so a site
   * that served this path keeps serving it.
   */
  alertsConfirm: '/alerts/confirm',
  /**
   * The confirmation page for a job alert or newsletter sign-up: the person
   * lands here from the confirmation email (`?token=…`) and the page
   * completes the sign-up with `board.jobAlerts.confirm({ token })`.
   */
  subscribeConfirm: '/subscribe/confirm',
  /** The digital product catalogue. */
  products: '/products',
  /** A signed-in board user's purchased products. */
  mePurchases: '/me/purchases',
  /** The tip page: visitors tip the board through its tip jar. */
  tip: '/tip',
  /** The help center home: the board's help categories and articles. */
  help: '/help',
  /** A job seeker creates an account. */
  signUp: '/auth/sign-up',
  /** A signed-in job seeker's job matches, picked from their profile. */
  matches: '/matches',
  /**
   * The person's email preferences (job alerts, job matches, marketing and
   * its topics), opened from every email footer with a preferences token.
   */
  emailPreferences: '/email-preferences',
  /**
   * Where a person approves or declines an AI assistant connecting to their
   * account on the board's MCP server. The board's `/oauth/authorize` sends
   * the browser here with the sign-in request in the query.
   */
  assistantConsent: '/authorize',
} as const;

/** Check a geographic landing page, never a job's applicant eligibility. */
export function isJobLocationInScope(
  scope: import('../types/board').PublicBoard['jobLocationScope'],
  place: { countryCode?: string | null; regionCode?: string | null },
): boolean {
  if (!scope) return true;
  const country = place.countryCode?.toUpperCase();
  if (!country || !scope.countries.includes(country)) return false;
  if (!scope.subdivisions.some((code) => code.startsWith(`${country}-`)))
    return true;
  const region = place.regionCode?.toUpperCase();
  if (!region) return false;
  const code = region.includes('-') ? region : `${country}-${region}`;
  return code.startsWith(`${country}-`) && scope.subdivisions.includes(code);
}

/**
 * A board's consolidation map for place job landing pages. Each key in
 * `places` is a place slug as it appears in public URLs. Its value is the
 * place whose pages this place's pages duplicate, or `null` when they
 * duplicate the same page with no place (for example `/jobs` for
 * `/jobs/locations/<place>`). Each entry holds one step; the target may
 * have its own entry, and `resolveJobLandingPage` follows them to the end.
 */
export type JobLandingConsolidationMap = {
  places: Record<string, string | null>;
};

/**
 * A place job landing page: a place, with at most one category or skill.
 */
export type JobLandingPageInput =
  | { placeSlug: string; categorySlug?: string; skillSlug?: never }
  | { placeSlug: string; skillSlug?: string; categorySlug?: never };

/** Where a place job landing page resolves to. */
export type ResolvedJobLandingPage = {
  /** The resolved place slug, or `null` for the page with no place. */
  placeSlug: string | null;
  /** The resolved page's path, built by the `*Path` helpers above. */
  path: string;
};

function nextPlace(
  places: Record<string, string | null>,
  placeSlug: string,
): string | null | undefined {
  if (!Object.prototype.hasOwnProperty.call(places, placeSlug)) {
    return undefined;
  }
  const target = places[placeSlug];
  if (target === null) return null;
  return typeof target === 'string' && target !== '' ? target : undefined;
}

/**
 * Resolve a place job landing page through a consolidation map: the page
 * whose results this page duplicates, followed to the end of the chain.
 *
 * With no map, or no entry for the place, the page resolves to itself. A
 * place resolving to `null` gives the same page with no place: the category
 * or skill listing, or `BOARD_PATHS.jobs` for a bare place. If the chain
 * comes back to a place it already passed, it stops at the last place
 * before the repeat.
 *
 * Compare `path` with the page's own path to decide whether to link to,
 * or name as canonical, another page.
 *
 * | page | map | result |
 * | --- | --- | --- |
 * | `{ placeSlug: 'a' }` | none | `/jobs/locations/a` |
 * | `{ placeSlug: 'a' }` | `a → b`, `b → c` | `/jobs/locations/c` |
 * | `{ placeSlug: 'a', categorySlug: 'x' }` | `a → b` | `/jobs/locations/b/x` |
 * | `{ placeSlug: 'a', skillSlug: 'y' }` | `a → null` | `/jobs/skills/y` |
 * | `{ placeSlug: 'a' }` | `a → null` | `/jobs` |
 */
export function resolveJobLandingPage(
  page: JobLandingPageInput,
  map?: JobLandingConsolidationMap | null,
): ResolvedJobLandingPage {
  const places = map?.places;
  let placeSlug: string | null = page.placeSlug;

  if (places && typeof places === 'object') {
    const first = nextPlace(places, page.placeSlug);
    if (first === null) {
      placeSlug = null;
    } else if (first !== undefined && first !== page.placeSlug) {
      placeSlug = first;
      const second = nextPlace(places, first);
      if (second === null) {
        placeSlug = null;
      } else if (
        second !== undefined &&
        second !== page.placeSlug &&
        second !== first
      ) {
        const seen = new Set<string>([page.placeSlug, first, second]);
        let current = second;
        placeSlug = second;
        for (;;) {
          const next = nextPlace(places, current);
          if (next === undefined) break;
          if (next === null) {
            placeSlug = null;
            break;
          }
          if (seen.has(next)) break;
          seen.add(next);
          current = next;
          placeSlug = next;
        }
      }
    }
  }

  return { placeSlug, path: jobLandingPagePath(page, placeSlug) };
}

function jobLandingPagePath(
  page: JobLandingPageInput,
  placeSlug: string | null,
): string {
  if (page.categorySlug) {
    return placeSlug === null
      ? jobsCategoryPath(page.categorySlug)
      : jobsLocationCategoryPath(placeSlug, page.categorySlug);
  }
  if (page.skillSlug) {
    return placeSlug === null
      ? jobsSkillPath(page.skillSlug)
      : jobsLocationSkillPath(placeSlug, page.skillSlug);
  }
  return placeSlug === null ? BOARD_PATHS.jobs : jobsLocationPath(placeSlug);
}

/**
 * Email `/go` indirection paths. Pure builders so
 * Server-side email composers can emit structure-independent links without
 * importing `@cavuno/board/go` (handler code is not safe in that runtime).
 *
 * Shapes match the hosted handler + SDK `createGoHandler` contracts:
 *   /go/job/<immutableId>
 *   /go/alerts-manage
 *   /go/alerts-confirm
 *   /go/email-preferences
 *
 * No encoding — callers pass opaque Cavuno ids / static role segments that
 * are already URL-safe path segments. Query strings are composed by the
 * caller (tokens must ride through verbatim).
 */
export function goJobPath(jobId: string): string {
  return `/go/job/${jobId}`;
}

export function goAlertsManagePath(): string {
  return '/go/alerts-manage';
}

export function goAlertsConfirmPath(): string {
  return '/go/alerts-confirm';
}

export function goEmailPreferencesPath(): string {
  return '/go/email-preferences';
}

/**
 * Prefix a board-relative path with the board origin. A trailing slash on
 * the origin is tolerated (stripped) so callers need not normalise first.
 * Paths from `*Path` helpers already percent-encode dynamic segments.
 */
export function boardUrl(origin: string, path: string): string {
  return `${origin.replace(/\/+$/, '')}${path}`;
}
