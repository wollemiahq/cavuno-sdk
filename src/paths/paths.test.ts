import { describe, expect, it } from 'vitest';

import {
  BOARD_PATHS,
  blogAuthorPath,
  blogPostPath,
  blogTagPath,
  boardUrl,
  companyMarketPath,
  companyPath,
  companySalaryPath,
  encodePathSegment,
  goAlertsConfirmPath,
  goAlertsManagePath,
  goJobPath,
  isJobLocationInScope,
  jobDetailPath,
  jobsCategoryPath,
  jobsLocationCategoryPath,
  jobsLocationPath,
  jobsLocationSkillPath,
  jobsSkillPath,
  resolveJobLandingPage,
  salaryLocationPath,
  salarySkillPath,
  salaryTitlePath,
  suggestionPath,
  talentLocationPath,
  talentProfilePath,
} from './index';

describe('job location discovery', () => {
  const scope = { countries: ['CA', 'US'], subdivisions: ['US-CA'] };

  it('restricts only the selected country’s subdivisions', () => {
    expect(isJobLocationInScope(scope, { countryCode: 'CA' })).toBe(true);
    expect(isJobLocationInScope(scope, { countryCode: 'US' })).toBe(false);
    expect(
      isJobLocationInScope(scope, { countryCode: 'US', regionCode: 'US-CA' }),
    ).toBe(true);
    expect(
      isJobLocationInScope(scope, { countryCode: 'US', regionCode: 'US-TX' }),
    ).toBe(false);
    expect(isJobLocationInScope(scope, { countryCode: 'GB' })).toBe(false);
  });

  it('requires known ancestry only for boards with confirmed coverage', () => {
    expect(isJobLocationInScope(undefined, {})).toBe(true);
    expect(isJobLocationInScope(scope, {})).toBe(false);
  });
});

/**
 * These assertions pin the canonical URL structure — the hosted board's
 * indexed URLs. A change here is a migration-parity break across ~50
 * surfaces; it must be deliberate and paired with the hosted
 * board + the sitemap golden test.
 */
describe('canonical board paths', () => {
  it('builds the job-detail path from both slugs', () => {
    expect(jobDetailPath('acme-co', 'senior-engineer')).toBe(
      '/companies/acme-co/jobs/senior-engineer',
    );
  });

  it('builds taxonomy listing paths', () => {
    expect(jobsCategoryPath('engineering')).toBe('/jobs/engineering');
    expect(jobsSkillPath('react')).toBe('/jobs/skills/react');
    expect(jobsLocationPath('berlin')).toBe('/jobs/locations/berlin');
    expect(jobsLocationCategoryPath('berlin', 'engineering')).toBe(
      '/jobs/locations/berlin/engineering',
    );
    expect(jobsLocationSkillPath('berlin', 'react')).toBe(
      '/jobs/locations/berlin/skills/react',
    );
  });

  it('builds company + market paths', () => {
    expect(companyPath('acme-co')).toBe('/companies/acme-co');
    expect(companyMarketPath('fintech')).toBe('/companies/markets/fintech');
    expect(companySalaryPath('acme-co')).toBe('/companies/acme-co/salaries');
  });

  it('builds salary + blog paths', () => {
    expect(salaryTitlePath('engineer')).toBe('/salaries/titles/engineer');
    expect(salarySkillPath('react')).toBe('/salaries/skills/react');
    expect(salaryLocationPath('berlin')).toBe('/salaries/locations/berlin');
    expect(blogPostPath('hello')).toBe('/blog/hello');
    expect(blogTagPath('news')).toBe('/blog/tag/news');
    expect(blogAuthorPath('jane')).toBe('/blog/author/jane');
  });

  it('builds the candidate profile path, encoding only the handle', () => {
    expect(talentProfilePath('jane')).toBe('/p/jane');
    expect(talentProfilePath('jane doe')).toBe('/p/jane%20doe');
    // Already-encoded input is not double-encoded.
    expect(talentProfilePath('jane%20doe')).toBe('/p/jane%20doe');
    // Template form stays a route-contract token.
    expect(talentProfilePath(':handle')).toBe('/p/:handle');
  });

  it('builds the talent location path, encoding only the place slug', () => {
    expect(talentLocationPath('berlin')).toBe('/talent/locations/berlin');
    expect(talentLocationPath('münchen')).toBe(
      `/talent/locations/${encodeURIComponent('münchen')}`,
    );
    // Already-encoded input is not double-encoded.
    expect(talentLocationPath('m%C3%BCnchen')).toBe(
      '/talent/locations/m%C3%BCnchen',
    );
  });

  it('exposes the static chrome paths', () => {
    expect(BOARD_PATHS.jobs).toBe('/jobs');
    expect(BOARD_PATHS.salaryTitles).toBe('/salaries/titles');
    expect(BOARD_PATHS.talentLocations).toBe('/talent/locations');
    // alert-email surfaces ride the paths module.
    expect(BOARD_PATHS.alertsManage).toBe('/alerts/manage');
    expect(BOARD_PATHS.alertsConfirm).toBe('/alerts/confirm');
    expect(BOARD_PATHS.subscribeConfirm).toBe('/subscribe/confirm');
  });

  it('prefixes an origin, tolerating a trailing slash', () => {
    expect(boardUrl('https://x.com', jobDetailPath('a', 'b'))).toBe(
      'https://x.com/companies/a/jobs/b',
    );
    expect(boardUrl('https://x.com/', jobDetailPath('a', 'b'))).toBe(
      'https://x.com/companies/a/jobs/b',
    );
  });

  it('percent-encodes non-ASCII path segments (URI, not bare IRI)', () => {
    const company = '株式会社アクメ';
    const job = 'ソフトウェアエンジニア';
    const encodedCompany = encodeURIComponent(company);
    const encodedJob = encodeURIComponent(job);
    expect(jobDetailPath(company, job)).toBe(
      `/companies/${encodedCompany}/jobs/${encodedJob}`,
    );
    expect(boardUrl('https://board.example', jobDetailPath(company, job))).toBe(
      `https://board.example/companies/${encodedCompany}/jobs/${encodedJob}`,
    );
    // Separators stay unencoded; already-encoded input is not double-encoded.
    expect(encodePathSegment(encodedCompany)).toBe(encodedCompany);
    expect(jobsCategoryPath(company)).toBe(`/jobs/${encodedCompany}`);
  });
});

/**
 *  /   — email composers build /go paths via pure helpers
 * (not @cavuno/board/go). Shapes must match the hosted handler + SDK
 * createGoHandler contracts; no encodeURIComponent on ids.
 */
describe('go path builders', () => {
  it('builds /go/job/<id> without encoding the id', () => {
    expect(goJobPath('jh7abc123')).toBe('/go/job/jh7abc123');
    // Resource ids are opaque path segments — pass through verbatim.
    const rawId = 'nd784sm0h3rpffnvp67jhqnf7h842z7p';
    expect(goJobPath(rawId)).toBe(`/go/job/${rawId}`);
    expect(goJobPath('job_abc-XYZ')).toBe('/go/job/job_abc-XYZ');
  });

  it('builds static alerts role paths matching the /go handler roles', () => {
    expect(goAlertsManagePath()).toBe('/go/alerts-manage');
    expect(goAlertsConfirmPath()).toBe('/go/alerts-confirm');
  });

  it('boardUrl prefixes go paths the same way as canonical paths', () => {
    expect(boardUrl('https://x.com', goJobPath('j1'))).toBe(
      'https://x.com/go/job/j1',
    );
    expect(boardUrl('https://x.com/', goAlertsManagePath())).toBe(
      'https://x.com/go/alerts-manage',
    );
  });
});

/**
 *  — scope-aware suggestion routing. Pins the starter's
 * submitHeaderSearch table so consumers inherit it rather than re-derive it.
 */
describe('suggestionPath', () => {
  const skill = {
    type: 'term' as const,
    termType: 'skill' as const,
    canonicalSlug: 'react',
  };
  const category = {
    type: 'term' as const,
    termType: 'category' as const,
    canonicalSlug: 'engineering',
  };
  const company = { type: 'company' as const, slug: 'acme-co' };
  const market = { type: 'market' as const, slug: 'fintech' };

  it('routes jobs-scope terms, with and without location', () => {
    expect(suggestionPath(skill, { scope: 'jobs' })).toBe('/jobs/skills/react');
    expect(suggestionPath(category, { scope: 'jobs' })).toBe(
      '/jobs/engineering',
    );
    expect(suggestionPath(skill, { scope: 'jobs', location: 'berlin' })).toBe(
      '/jobs/locations/berlin/skills/react',
    );
    expect(
      suggestionPath(category, { scope: 'jobs', location: 'berlin' }),
    ).toBe('/jobs/locations/berlin/engineering');
  });

  it('returns null for jobs-scope company (filter, not navigate)', () => {
    expect(suggestionPath(company, { scope: 'jobs' })).toBeNull();
    expect(
      suggestionPath(company, { scope: 'jobs', location: 'berlin' }),
    ).toBeNull();
  });

  it('returns null for jobs-scope market and companies-scope terms', () => {
    expect(suggestionPath(market, { scope: 'jobs' })).toBeNull();
    expect(suggestionPath(skill, { scope: 'companies' })).toBeNull();
    expect(suggestionPath(category, { scope: 'companies' })).toBeNull();
  });

  it('routes a market suggestion to its board-language page', () => {
    expect(
      suggestionPath(
        { type: 'market', slug: 'robotics', canonicalSlug: 'robotik' },
        { scope: 'companies' },
      ),
    ).toBe('/companies/markets/robotik');
  });

  it('routes companies-scope company and market', () => {
    expect(suggestionPath(company, { scope: 'companies' })).toBe(
      '/companies/acme-co',
    );
    expect(suggestionPath(market, { scope: 'companies' })).toBe(
      '/companies/markets/fintech',
    );
  });

  it('routes blog-scope post and tag via blog path helpers', () => {
    const post = { type: 'post' as const, slug: 'hiring-playbook' };
    const tag = { type: 'tag' as const, slug: 'remote' };
    expect(suggestionPath(post, { scope: 'blog' })).toBe(
      '/blog/hiring-playbook',
    );
    expect(suggestionPath(tag, { scope: 'blog' })).toBe('/blog/tag/remote');
    expect(suggestionPath(company, { scope: 'blog' })).toBeNull();
    expect(suggestionPath(skill, { scope: 'blog' })).toBeNull();
    expect(suggestionPath(post, { scope: 'jobs' })).toBeNull();
    expect(suggestionPath(tag, { scope: 'companies' })).toBeNull();
  });
});

describe('resolveJobLandingPage', () => {
  const map = (places: Record<string, string | null>) => ({ places });

  it('returns the page itself with no map or an empty map', () => {
    expect(resolveJobLandingPage({ placeSlug: 'berlin' })).toEqual({
      placeSlug: 'berlin',
      path: '/jobs/locations/berlin',
    });
    expect(resolveJobLandingPage({ placeSlug: 'berlin' }, null).path).toBe(
      '/jobs/locations/berlin',
    );
    expect(
      resolveJobLandingPage(
        { placeSlug: 'berlin', categorySlug: 'design' },
        map({}),
      ).path,
    ).toBe('/jobs/locations/berlin/design');
  });

  it('returns the page itself when the place has no entry', () => {
    expect(
      resolveJobLandingPage(
        { placeSlug: 'berlin' },
        map({ germany: 'berlin' }),
      ),
    ).toEqual({ placeSlug: 'berlin', path: '/jobs/locations/berlin' });
  });

  it('ignores inherited object keys', () => {
    expect(
      resolveJobLandingPage({ placeSlug: 'constructor' }, map({})).path,
    ).toBe('/jobs/locations/constructor');
  });

  it('follows one hop', () => {
    expect(
      resolveJobLandingPage(
        { placeSlug: 'noord-holland' },
        map({ 'noord-holland': 'amsterdam' }),
      ),
    ).toEqual({ placeSlug: 'amsterdam', path: '/jobs/locations/amsterdam' });
  });

  it('follows a chain to the end', () => {
    const chain = map({
      netherlands: 'noord-holland',
      'noord-holland': 'amsterdam',
    });
    expect(resolveJobLandingPage({ placeSlug: 'netherlands' }, chain)).toEqual({
      placeSlug: 'amsterdam',
      path: '/jobs/locations/amsterdam',
    });
  });

  it('resolves place x category and place x skill pages', () => {
    const chain = map({
      netherlands: 'noord-holland',
      'noord-holland': 'amsterdam',
    });
    expect(
      resolveJobLandingPage(
        { placeSlug: 'netherlands', categorySlug: 'design' },
        chain,
      ).path,
    ).toBe('/jobs/locations/amsterdam/design');
    expect(
      resolveJobLandingPage(
        { placeSlug: 'noord-holland', skillSlug: 'react' },
        chain,
      ).path,
    ).toBe('/jobs/locations/amsterdam/skills/react');
  });

  it('resolves a null target to the page with no place', () => {
    const toNoPlace = map({ germany: null });
    expect(resolveJobLandingPage({ placeSlug: 'germany' }, toNoPlace)).toEqual({
      placeSlug: null,
      path: BOARD_PATHS.jobs,
    });
    expect(
      resolveJobLandingPage(
        { placeSlug: 'germany', categorySlug: 'design' },
        toNoPlace,
      ),
    ).toEqual({ placeSlug: null, path: '/jobs/design' });
    expect(
      resolveJobLandingPage(
        { placeSlug: 'germany', skillSlug: 'react' },
        toNoPlace,
      ).path,
    ).toBe('/jobs/skills/react');
  });

  it('follows a chain that ends in a null target', () => {
    expect(
      resolveJobLandingPage(
        { placeSlug: 'bavaria', categorySlug: 'design' },
        map({ bavaria: 'germany', germany: null }),
      ).path,
    ).toBe('/jobs/design');
  });

  it('stops at the last place before a repeat in a cycle', () => {
    const cycle = map({ a: 'b', b: 'c', c: 'a' });
    expect(resolveJobLandingPage({ placeSlug: 'a' }, cycle)).toEqual({
      placeSlug: 'c',
      path: '/jobs/locations/c',
    });
    expect(
      resolveJobLandingPage({ placeSlug: 'a' }, map({ a: 'a' })).path,
    ).toBe('/jobs/locations/a');
  });

  it('encodes resolved slugs like the path builders', () => {
    expect(
      resolveJobLandingPage({ placeSlug: 'a' }, map({ a: 'zürich' })).path,
    ).toBe('/jobs/locations/z%C3%BCrich');
  });
});
