import { hasCrawlableCavunoBacklink } from './attribution';
import {
  apiBase,
  describeJobDetailTemplate,
  extractJobDetailLink,
  extractJobPostingJsonLd,
  jobRoutesFromManifest,
  parseSitemap,
  record,
  type CheckResult,
  type DoctorEnv,
} from './checks';
import { LOCALIZED_URLS, probeLocalizedUrls } from './localized-urls';
import { probe } from './probe';

import type { BoardSeo } from '../types/seo';

/**
 *  read probes against the tenant's frontend (`--frontend <url>`):
 * home renders, /jobs carries a job DETAIL link, that page has JobPosting
 * JSON-LD, sitemap parses and a sample page resolves, robots.txt is
 * present, platform SEO files match the dashboard snapshot, and home HTML
 * carries a crawlable Cavuno backlink when the board's branding flag is
 * on, and a board with translated URL words 308s English paths to them
 * (localized-urls.ts). Same run/skip module shape as writes.ts — every check always
 * appears in the results.
 */

export type BoardSeoSnapshot = Pick<
  BoardSeo,
  'canonicalBase' | 'adsTxt' | 'indexNowKey' | 'googleSiteVerification'
>;

// Single source for the tier-2 probe ids — the skip roster and every
// result construction go through these.
const READ = {
  home: record('read.home', 2),
  jobs: record('read.jobs', 2),
  jsonld: record('read.jsonld', 2),
  boardIdentity: record('read.boardIdentity', 2),
  sitemap: record('read.sitemap', 2),
  robots: record('read.robots', 2),
  adsTxt: record('read.adsTxt', 2),
  indexNow: record('read.indexNow', 2),
  googleVerification: record('read.googleVerification', 2),
  attribution: record('read.attribution', 2),
  oauthCallback: record('read.oauthCallback', 2),
  localizedUrls: LOCALIZED_URLS,
} as const;

/** Loud-skip roster for a tier that never ran (no --frontend given). */
export function skipReadProbes(reason: string): CheckResult[] {
  return Object.values(READ).map((make) => make('skip', reason));
}

/** Only an explicit, successful unfiltered API response can establish emptiness. */
async function confirmsNoPublishedJobs(
  fetchImpl: typeof fetch,
  env: DoctorEnv | undefined,
): Promise<boolean> {
  if (!env?.apiUrl || !env.boardKey) return false;
  const response = await probe(
    fetchImpl,
    `${apiBase(env.apiUrl)}/v1/boards/${encodeURIComponent(env.boardKey)}/jobs?limit=1`,
  );
  if (response.status !== 200) return false;
  try {
    const value: unknown = JSON.parse(response.body);
    if (typeof value !== 'object' || value === null) return false;
    const list = value as Record<string, unknown>;
    return (
      list.object === 'list' &&
      list.count === 0 &&
      Array.isArray(list.data) &&
      list.data.length === 0 &&
      list.hasMore === false &&
      list.nextCursor === null
    );
  } catch {
    return false;
  }
}

/**
 * The board's published route manifest, parsed; null when it is missing or
 * not JSON. Read once per run: job routes and localized URL words both come
 * from it, and a board without one gets the canonical English routes.
 */
async function readManifest(
  fetchImpl: typeof fetch,
  base: string,
): Promise<unknown> {
  const manifest = await probe(fetchImpl, `${base}/.well-known/cavuno.json`);
  if (!manifest.ok) return null;
  try {
    return JSON.parse(manifest.body) as unknown;
  } catch {
    return null;
  }
}

/** : jobs listing carries a job DETAIL link, then that page's JSON-LD. */
async function probeJobsAndJsonLd(
  fetchImpl: typeof fetch,
  base: string,
  manifest: unknown,
  env: DoctorEnv | undefined,
): Promise<CheckResult[]> {
  const { jobsPath, jobDetailTemplates } = jobRoutesFromManifest(manifest);
  const jobs = await probe(fetchImpl, `${base}${jobsPath}`);
  const jobLink = jobs.ok
    ? extractJobDetailLink(jobs.body, jobDetailTemplates)
    : null;

  if (
    jobs.status === 200 &&
    !jobLink &&
    /<(html|body|main)[\s>]/i.test(jobs.body) &&
    (await confirmsNoPublishedJobs(fetchImpl, env))
  ) {
    return [
      READ.jobs('pass', 'listing renders; API confirms zero published jobs'),
      READ.jsonld('skip', 'not probed — API confirms zero published jobs'),
    ];
  }

  const jobsResult =
    jobs.ok && jobLink
      ? READ.jobs('pass', `listing renders with job detail links (${jobLink})`)
      : READ.jobs(
          'fail',
          jobs.ok
            ? `listing renders but contains no ${describeJobDetailTemplate(jobDetailTemplates[0]!)} detail links`
            : `listing HTTP ${jobs.status}`,
        );

  if (!jobLink) {
    return [
      jobsResult,
      READ.jsonld(
        'skip',
        jobs.ok
          ? 'not probed — the listing rendered no job detail link (see read.jobs failure)'
          : `not probed — the ${jobsPath} listing itself failed (see read.jobs failure)`,
      ),
    ];
  }

  const detail = await probe(fetchImpl, `${base}${jobLink}`);
  const posting = detail.ok ? extractJobPostingJsonLd(detail.body) : null;
  return [
    jobsResult,
    posting
      ? READ.jsonld(
          'pass',
          `JobPosting JSON-LD present (${String(posting.title ?? '')})`,
        )
      : READ.jsonld(
          'fail',
          detail.ok
            ? 'job detail page has no parseable JobPosting JSON-LD'
            : `job detail HTTP ${detail.status}`,
        ),
  ];
}

/**
 *the frontend is serving THIS board, not another one.
 *
 * Every other read probe asks whether the deployment works. None asks
 * WHICH board it is bound to. A frontend built with another tenant's
 * publishable key renders a complete, healthy job board — listing, detail
 * pages, JSON-LD, sitemap — and passes all of them. The key is the tenant
 * boundary, so a deployment bound to the wrong one publishes another
 * board's jobs, applications and branding under this domain.
 *
 * The signal: robots.txt's `Sitemap:` line carries the BOARD's canonical
 * host, not the host it is served from (the same property `onFrontend`
 * exists to work around). So a misbound deployment advertises the other
 * board's domain, and `GET /v1/boards/{key}` — the one board endpoint
 * that answers an anonymous publishable key, which is why tier 1 already
 * uses it — says which domain this key should have produced.
 *
 * A mismatch WARNS rather than fails: the two fields can legitimately
 * differ on a headless frontend, and a health check must not accuse a
 * correct deployment of serving another tenant.
 */
function scoreBoardIdentity(
  board: Awaited<ReturnType<typeof probe>> | null,
  robotsBody: string | null,
  env: DoctorEnv | undefined,
): CheckResult {
  if (!env?.apiUrl || !env.boardKey || board === null) {
    return READ.boardIdentity(
      'skip',
      'not probed — env checks failed (see the env.* failures)',
    );
  }
  const advertised = robotsBody?.match(/^Sitemap:\s*(\S+)/im)?.[1] ?? null;
  if (advertised === null) {
    return READ.boardIdentity(
      'skip',
      'not probed — robots.txt advertises no Sitemap: URL to compare (see read.robots)',
    );
  }
  let expected: string | null = null;
  try {
    const parsed = JSON.parse(board.body) as Record<string, unknown>;
    if (typeof parsed.primaryDomain === 'string')
      expected = parsed.primaryDomain;
  } catch {
    // fall through to the skip below
  }
  if (expected === null) {
    return READ.boardIdentity(
      'skip',
      `could not read this board's domain to compare (HTTP ${board.status})`,
    );
  }
  let served: string;
  try {
    served = new URL(advertised).host;
  } catch {
    return READ.boardIdentity(
      'skip',
      `robots.txt Sitemap: is not an absolute URL (${advertised})`,
    );
  }
  const bare = (host: string) => host.replace(/^www\./, '').toLowerCase();
  if (bare(served) === bare(expected)) {
    return READ.boardIdentity('pass', `serving this board (${expected})`);
  }
  // Warn, not fail. A mismatch is how a wrong-tenant deploy looks, but it
  // is also how a headless frontend on its own host looks: `primaryDomain`
  // is the active custom domain, while robots is built from the board's
  // canonical base, and an operator may legitimately set those apart.
  // Failing the run on that would accuse a correct deployment.
  return READ.boardIdentity(
    'warn',
    `robots.txt advertises ${served}, but board ${env.boardKey} is ${expected} — either this deployment is bound to a DIFFERENT board (check CAVUNO_BOARD in the deployed environment) or this board's canonical base and custom domain differ.`,
  );
}

/** The Board API lists no sitemap buckets: a sandbox board, kept out of search. */
async function confirmsEmptySitemap(
  fetchImpl: typeof fetch,
  env: DoctorEnv | undefined,
): Promise<boolean> {
  if (!env?.apiUrl || !env.boardKey) return false;
  const response = await probe(
    fetchImpl,
    `${apiBase(env.apiUrl)}/v1/boards/${encodeURIComponent(env.boardKey)}/sitemap`,
  );
  if (!response.ok) return false;
  try {
    const parsed = JSON.parse(response.body) as { buckets?: unknown } | null;
    return Array.isArray(parsed?.buckets) && parsed.buckets.length === 0;
  } catch {
    return false;
  }
}

/**
 * A sitemap <loc> carries the board's CANONICAL absolute URL (a localhost
 * starter still emits its production domain). Probe the equivalent path
 * on the frontend under test, never the canonical host.
 */
function onFrontend(base: string, locUrl: string): string | null {
  try {
    const frontend = new URL(base);
    const parsed = new URL(locUrl, frontend.origin + '/');
    if (
      (frontend.protocol !== 'http:' && frontend.protocol !== 'https:') ||
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
    ) {
      return null;
    }
    // Assign URL properties: resolving a pathname beginning with // as a
    // relative URL would interpret it as a different host.
    const rebased = new URL(frontend);
    rebased.pathname = frontend.pathname.replace(/\/$/, '') + parsed.pathname;
    rebased.search = parsed.search;
    rebased.hash = '';
    return rebased.origin === frontend.origin ? rebased.href : null;
  } catch {
    return null;
  }
}

/**
 *sitemap parses and a PAGE from it resolves — a sitemapindex is
 * descended one level so the sample is a real page, not a child sitemap.
 */
async function probeSitemap(
  fetchImpl: typeof fetch,
  base: string,
  env: DoctorEnv | undefined,
): Promise<CheckResult> {
  const sitemap = await probe(fetchImpl, `${base}/sitemap.xml`);
  if (!sitemap.ok) {
    return READ.sitemap('fail', `sitemap.xml HTTP ${sitemap.status}`);
  }
  const doc = parseSitemap(sitemap.body);
  if (!doc || doc.urls.length === 0) {
    if (doc && (await confirmsEmptySitemap(fetchImpl, env))) {
      return READ.sitemap('pass', 'empty, matching the board');
    }
    return READ.sitemap(
      'fail',
      doc ? 'sitemap.xml has no <loc> entries' : 'sitemap.xml is not a sitemap',
    );
  }

  let urls = doc.urls;
  if (doc.kind === 'index') {
    const childUrl = onFrontend(base, urls[0]!);
    if (childUrl === null) {
      return READ.sitemap('fail', 'child sitemap has an invalid HTTP(S) URL');
    }
    let child = await probe(fetchImpl, childUrl);
    // Concurrent SSR on one Worker isolate 503s the first child while
    // the index is still warm. Retry with capped exponential backoff and
    // equal jitter (3 attempts, 300ms base, 2s cap).
    for (
      let attempt = 1;
      attempt < 3 && !child.ok && (child.status === 503 || child.status === 0);
      attempt++
    ) {
      const cappedExp = Math.min(2_000, 300 * 2 ** (attempt - 1));
      const delayMs = Math.floor(cappedExp * (0.5 + 0.5 * Math.random()));
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      child = await probe(fetchImpl, childUrl);
    }
    const childDoc = child.ok ? parseSitemap(child.body) : null;
    if (!childDoc || childDoc.urls.length === 0) {
      return READ.sitemap(
        'fail',
        `child sitemap ${urls[0]} ${child.ok ? 'has no <loc> entries' : `HTTP ${child.status}`}`,
      );
    }
    urls = childDoc.urls;
  }

  const sampleUrl = onFrontend(base, urls[0]!);
  if (sampleUrl === null) {
    return READ.sitemap('fail', 'sitemap page has an invalid HTTP(S) URL');
  }
  const sample = await probe(fetchImpl, sampleUrl);
  return sample.ok
    ? READ.sitemap('pass', `${urls.length} entries; sample page resolves`)
    : READ.sitemap('fail', `sitemap page ${sampleUrl} → HTTP ${sample.status}`);
}

function scoreRobots(
  robots: { ok: boolean; status: number; body: string },
  seo: BoardSeoSnapshot | null | undefined,
): CheckResult {
  if (!robots.ok) {
    return READ.robots('fail', `robots.txt HTTP ${robots.status}`);
  }

  const missing: string[] = [];
  if (!/user-agent\s*:/i.test(robots.body)) missing.push('User-agent');
  if (!robots.body.includes('Disallow: /go/')) missing.push('Disallow: /go/');
  if (seo) {
    const canonicalBase = seo.canonicalBase.replace(/\/+$/, '');
    const sitemapLine = `Sitemap: ${canonicalBase}/sitemap.xml`;
    if (!robots.body.includes(sitemapLine)) missing.push(sitemapLine);
  }

  if (missing.includes('User-agent')) {
    return READ.robots(
      'fail',
      'robots.txt returned 200 but has no User-agent directive',
    );
  }
  // Hosted-parity lines are advice for BYO frontends, not a gate: a
  // hand-written robots.txt that predates them must not turn CI red.
  return missing.length === 0
    ? READ.robots('pass', 'present')
    : READ.robots(
        'warn',
        `robots.txt is missing ${missing.join(', ')} (hosted boards emit it)`,
      );
}

function configuredText(value: string | null | undefined): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function scoreOptionalTextFile(options: {
  make: (typeof READ)['adsTxt'] | (typeof READ)['indexNow'];
  label: string;
  path: string;
  seo: BoardSeoSnapshot | null | undefined;
  configured: string | null | undefined;
  probed: { ok: boolean; status: number; body: string } | null;
}): CheckResult {
  const { make, label, path, seo, probed } = options;
  if (seo == null || probed == null) {
    return make('skip', 'board seo not fetched');
  }

  const expected = configuredText(options.configured);
  if (expected !== null) {
    if (!probed.ok) {
      return make('fail', `${path} HTTP ${probed.status}`);
    }
    if (probed.body.trimEnd() === expected.trimEnd()) {
      return make('pass', `${label} matches dashboard`);
    }
    return make('fail', `${path} body does not match dashboard ${label}`);
  }

  if (probed.status === 404) {
    return make('pass', 'unconfigured; 404 as expected');
  }
  if (probed.status === 200) {
    return make(
      'warn',
      `${label} served but not configured in dashboard — clone leftover?`,
    );
  }
  return make('fail', `${path} HTTP ${probed.status}`);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseShowCavunoBranding(body: string): boolean | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const flag = (parsed as Record<string, unknown>).showCavunoBranding;
    return typeof flag === 'boolean' ? flag : null;
  } catch {
    return null;
  }
}

/**
 * When the board context says branding is on, home HTML must carry a
 * crawlable Cavuno backlink. When the flag is off, absence is a pass.
 * An unreadable flag fails verification; markup cannot assert its own exemption.
 */
function scoreAttribution(
  board: Awaited<ReturnType<typeof probe>> | null,
  homeHtml: string,
  homeOk: boolean,
  env: DoctorEnv | undefined,
): CheckResult {
  if (!homeOk) {
    return READ.attribution(
      'skip',
      'not probed — home did not render (see read.home)',
    );
  }
  if (!env?.apiUrl || !env.boardKey || board === null) {
    return READ.attribution(
      'skip',
      'not probed — env checks failed (see the env.* failures)',
    );
  }

  const showCavunoBranding = board.ok
    ? parseShowCavunoBranding(board.body)
    : null;
  if (showCavunoBranding === null) {
    return READ.attribution(
      'fail',
      `could not verify this board's branding requirement (HTTP ${board.status})`,
    );
  }
  if (!showCavunoBranding) {
    return READ.attribution(
      'pass',
      'board branding is off; no Cavuno backlink required',
    );
  }
  return hasCrawlableCavunoBacklink(homeHtml)
    ? READ.attribution('pass', 'home HTML has a crawlable Cavuno backlink')
    : READ.attribution(
        'fail',
        'home HTML is missing a crawlable Cavuno backlink (visible link to cavuno.com) while the board requires branding',
      );
}

function hasGoogleSiteVerificationMeta(html: string, token: string): boolean {
  const escaped = escapeRegExp(token);
  const quoted = `["']${escaped}["']`;
  const name = `name\\s*=\\s*["']google-site-verification["']`;
  const content = `content\\s*=\\s*${quoted}`;
  return (
    new RegExp(`<meta\\b[^>]*\\b${name}[^>]*\\b${content}`, 'i').test(html) ||
    new RegExp(`<meta\\b[^>]*\\b${content}[^>]*\\b${name}`, 'i').test(html)
  );
}

function scoreGoogleVerification(
  homeHtml: string,
  seo: BoardSeoSnapshot | null | undefined,
): CheckResult {
  if (seo == null) {
    return READ.googleVerification('skip', 'board seo not fetched');
  }
  const token = configuredText(seo.googleSiteVerification);
  if (token === null) {
    return READ.googleVerification('skip', 'no token configured');
  }
  return hasGoogleSiteVerificationMeta(homeHtml, token)
    ? READ.googleVerification('pass', 'google-site-verification meta present')
    : READ.googleVerification(
        'fail',
        'home HTML is missing the google-site-verification meta tag',
      );
}

const OAUTH_PROVIDERS = ['google', 'linkedin'] as const;

/**
 * The dashboard's "Authorized redirect URL" is `{primary domain}/api/board-auth/
 * oauth/{provider}/callback`, served by the hosted app. A frontend
 * on that domain must forward the path or operators register a dead URL with
 * Google/LinkedIn. The hosted handler answers a bare GET with 400 "Missing
 * code or state"; anything else means the path is not forwarded. Only a
 * warning: it matters solely when the board registered its own domain.
 */
function scoreOAuthCallback(
  probed: Record<
    (typeof OAUTH_PROVIDERS)[number],
    { ok: boolean; status: number; body: string }
  >,
): CheckResult {
  const broken = OAUTH_PROVIDERS.filter(
    (provider) =>
      !(
        probed[provider].status === 400 &&
        /missing code or state/i.test(probed[provider].body)
      ),
  );
  return broken.length === 0
    ? READ.oauthCallback('pass', 'callback paths reach the hosted app')
    : READ.oauthCallback(
        'warn',
        `${broken.map((p) => `/api/board-auth/oauth/${p}/callback → HTTP ${probed[p].status}`).join(', ')} — only matters if you registered this domain's callback with the provider: forward the path to cavuno.com, or register https://cavuno.com/api/board-auth/oauth/{provider}/callback instead`,
      );
}

export async function runReadProbes(
  fetchImpl: typeof fetch,
  frontendUrl: string,
  seo?: BoardSeoSnapshot | null,
  env?: DoctorEnv,
  prefetchedBoard?: { ok: boolean; status: number; body: string } | null,
): Promise<CheckResult[]> {
  const base = frontendUrl.replace(/\/$/, '');

  // Serial on the same isolate the candidate Worker uses. Concurrent
  // home+jobs+sitemap+robots 503 the first child sitemap. ads.txt and
  // indexnow-key.txt follow robots for the same reason.
  const home = await probe(fetchImpl, base);
  const manifest = await readManifest(fetchImpl, base);
  const jobsAndJsonLd = await probeJobsAndJsonLd(
    fetchImpl,
    base,
    manifest,
    env,
  );
  const sitemap = await probeSitemap(fetchImpl, base, env);
  const robots = await probe(fetchImpl, `${base}/robots.txt`);
  const adsTxt = seo != null ? await probe(fetchImpl, `${base}/ads.txt`) : null;
  const indexNow =
    seo != null ? await probe(fetchImpl, `${base}/indexnow-key.txt`) : null;
  const oauthCallback = {
    google: await probe(
      fetchImpl,
      `${base}/api/board-auth/oauth/google/callback`,
    ),
    linkedin: await probe(
      fetchImpl,
      `${base}/api/board-auth/oauth/linkedin/callback`,
    ),
  };
  const localizedUrls = await probeLocalizedUrls(fetchImpl, base, manifest);

  // Reuse the tier-1 board probe when available; both checks use the same
  // board response, so adding attribution adds no API round trip.
  const board =
    prefetchedBoard ??
    (env?.apiUrl && env.boardKey
      ? await probe(
          fetchImpl,
          `${apiBase(env.apiUrl)}/v1/boards/${encodeURIComponent(env.boardKey)}`,
        )
      : null);
  const boardIdentity = scoreBoardIdentity(
    board,
    robots.ok ? robots.body : null,
    env,
  );

  const homeOk = home.ok && /<(html|body|div|main)[\s>]/i.test(home.body);
  const attribution = scoreAttribution(board, home.body, homeOk, env);

  return [
    homeOk
      ? READ.home('pass', 'home renders')
      : READ.home(
          'fail',
          home.ok
            ? 'home returned 200 but no HTML document — captive portal or empty shell?'
            : `home HTTP ${home.status}`,
        ),
    ...jobsAndJsonLd,
    boardIdentity,
    sitemap,
    scoreRobots(robots, seo),
    scoreOptionalTextFile({
      make: READ.adsTxt,
      label: 'ads.txt',
      path: '/ads.txt',
      seo,
      configured: seo?.adsTxt,
      probed: adsTxt,
    }),
    scoreOptionalTextFile({
      make: READ.indexNow,
      label: 'indexnow-key.txt',
      path: '/indexnow-key.txt',
      seo,
      configured: seo?.indexNowKey,
      probed: indexNow,
    }),
    scoreGoogleVerification(home.body, seo),
    attribution,
    scoreOAuthCallback(oauthCallback),
    localizedUrls,
  ];
}
