import { describe, expect, it, vi } from 'vitest';

import { runReadProbes } from './read';

const HOME_HTML = `<html><head></head><body><div>home</div>
  <a href="/companies/acme/jobs/eng">Eng</a>
</body></html>`;

const JOB_HTML = `<html><body>
  <a href="/companies/acme/jobs/eng">Eng</a>
  <script type="application/ld+json">{"@type":"JobPosting","title":"Eng"}</script>
</body></html>`;

const SITEMAP =
  '<urlset><url><loc>https://front.example/jobs</loc></url></urlset>';

const ROBOTS = `User-agent: *
Disallow: /go/
Sitemap: https://jobs.example.com/sitemap.xml
`;

const SEO = {
  canonicalBase: 'https://jobs.example.com',
  adsTxt: 'google.com, pub-1, DIRECT, f08c47fec0942fa0',
  indexNowKey: 'idx-key',
  googleSiteVerification: 'gsc-token',
};

function fetchMap(routes: Record<string, { status?: number; body?: string }>) {
  const keys = Object.keys(routes).sort((a, b) => b.length - a.length);
  return vi.fn(async (input: RequestInfo | URL) => {
    const href =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : String(input);
    let path = href;
    try {
      path = new URL(href).pathname;
    } catch {
      // keep the raw href
    }
    const key = keys.find((candidate) => path === candidate);
    const hit = key ? routes[key] : undefined;
    if (!hit) return new Response('', { status: 404 });
    return new Response(hit.body ?? '', { status: hit.status ?? 200 });
  });
}

function healthyRoutes(
  overrides: Record<string, { status?: number; body?: string }> = {},
) {
  return fetchMap({
    [BOARD_ROUTE]: {
      body: JSON.stringify({
        primaryDomain: 'jobs.example.com',
        showCavunoBranding: false,
      }),
    },
    '/': { body: HOME_HTML },
    '/jobs': { body: JOB_HTML },
    '/companies/acme/jobs/eng': { body: JOB_HTML },
    '/sitemap.xml': { body: SITEMAP },
    '/robots.txt': { body: ROBOTS },
    '/ads.txt': { body: SEO.adsTxt },
    '/api/board-auth/oauth/google/callback': {
      status: 400,
      body: '{"error":"Missing code or state"}',
    },
    '/api/board-auth/oauth/linkedin/callback': {
      status: 400,
      body: '{"error":"Missing code or state"}',
    },
    '/indexnow-key.txt': { body: SEO.indexNowKey },
    ...overrides,
  });
}

const ENV = {
  apiUrl: 'https://api.example.com',
  boardKey: 'pk_tenant',
};

const BOARD_ROUTE = '/v1/boards/pk_tenant';

/** robots.txt in the fixtures advertises https://jobs.example.com/sitemap.xml */
const OWN_BOARD = {
  [BOARD_ROUTE]: {
    body: '{"primaryDomain":"jobs.example.com","showCavunoBranding":false}',
  },
};

describe('runReadProbes board identity', () => {
  // A frontend built with another tenant's key renders a complete, healthy
  // board and passes every other read probe. Only this one notices, because
  // robots.txt advertises the BOARD's canonical host, not the served host.
  it('warns when the advertised domain is not this board', async () => {
    const results = await runReadProbes(
      healthyRoutes({
        [BOARD_ROUTE]: { body: '{"primaryDomain":"other-board.example"}' },
      }),
      'https://front.example',
      SEO,
      ENV,
    );

    const identity = results.find((r) => r.id === 'read.boardIdentity');
    // Warn, not fail: the same shape as a headless frontend on its own host.
    expect(identity?.status).toBe('warn');
    expect(identity?.detail).toContain('DIFFERENT board');
    expect(identity?.detail).toContain('CAVUNO_BOARD');
    // The point of the check: everything else looked fine.
    expect(results.find((r) => r.id === 'read.jobs')?.status).toBe('pass');
    expect(results.find((r) => r.id === 'read.jsonld')?.status).toBe('pass');
    expect(results.find((r) => r.id === 'read.sitemap')?.status).toBe('pass');
  });

  it('passes when the advertised domain is this board', async () => {
    const results = await runReadProbes(
      healthyRoutes(OWN_BOARD),
      'https://front.example',
      SEO,
      ENV,
    );

    expect(results.find((r) => r.id === 'read.boardIdentity')?.status).toBe(
      'pass',
    );
  });

  it('ignores a www. prefix on either side', async () => {
    const results = await runReadProbes(
      healthyRoutes({
        [BOARD_ROUTE]: { body: '{"primaryDomain":"www.jobs.example.com"}' },
      }),
      'https://front.example',
      SEO,
      ENV,
    );

    expect(results.find((r) => r.id === 'read.boardIdentity')?.status).toBe(
      'pass',
    );
  });

  it('skips when the board endpoint cannot answer, rather than failing', async () => {
    const results = await runReadProbes(
      healthyRoutes({ [BOARD_ROUTE]: { status: 503, body: '{}' } }),
      'https://front.example',
      SEO,
      ENV,
    );

    expect(results.find((r) => r.id === 'read.boardIdentity')?.status).toBe(
      'skip',
    );
  });

  it('skips when robots.txt advertises no sitemap, and when env is absent', async () => {
    const noRobots = await runReadProbes(
      healthyRoutes({ ...OWN_BOARD, '/robots.txt': { body: 'User-agent: *' } }),
      'https://front.example',
      SEO,
      ENV,
    );
    expect(noRobots.find((r) => r.id === 'read.boardIdentity')?.status).toBe(
      'skip',
    );

    const noEnv = await runReadProbes(
      healthyRoutes(OWN_BOARD),
      'https://front.example',
      SEO,
    );
    expect(noEnv.find((r) => r.id === 'read.boardIdentity')?.status).toBe(
      'skip',
    );
  });
});

describe('runReadProbes empty sitemap', () => {
  const sitemapStatus = async (api: { status?: number; body?: string }) => {
    const results = await runReadProbes(
      healthyRoutes({
        '/sitemap.xml': { body: '<sitemapindex></sitemapindex>' },
        [`${BOARD_ROUTE}/sitemap`]: api,
      }),
      'https://front.example',
      SEO,
      ENV,
    );
    return results.find((r) => r.id === 'read.sitemap')?.status;
  };

  // A sandbox board is kept out of search, so its sitemap lists nothing.
  it('passes only when the Board API lists nothing either', async () => {
    const body = (buckets: unknown[]) =>
      JSON.stringify({ object: 'board_sitemap', buckets });
    expect(await sitemapStatus({ body: body([]) })).toBe('pass');
    expect(
      await sitemapStatus({ body: body([{ bucket: 'marketing', count: 4 }]) }),
    ).toBe('fail');
    expect(await sitemapStatus({ status: 503 })).toBe('fail');
  });
});

describe('runReadProbes SEO file probes', () => {
  it('passes when robots, ads.txt, IndexNow, and GSC match the snapshot', async () => {
    const home = `<html><head><meta name="google-site-verification" content="gsc-token"></head><body><div>home</div>
      <a href="/companies/acme/jobs/eng">Eng</a></body></html>`;
    const results = await runReadProbes(
      healthyRoutes({ '/': { body: home } }),
      'https://front.example',
      SEO,
    );

    expect(results.find((r) => r.id === 'read.robots')?.status).toBe('pass');
    expect(results.find((r) => r.id === 'read.adsTxt')?.status).toBe('pass');
    expect(results.find((r) => r.id === 'read.indexNow')?.status).toBe('pass');
    expect(
      results.find((r) => r.id === 'read.googleVerification')?.status,
    ).toBe('pass');
  });

  it('fails ads.txt / IndexNow when the served body does not match', async () => {
    const results = await runReadProbes(
      healthyRoutes({
        '/ads.txt': { body: 'other-ads' },
        '/indexnow-key.txt': { body: 'other-key' },
      }),
      'https://front.example',
      SEO,
    );

    expect(results.find((r) => r.id === 'read.adsTxt')?.status).toBe('fail');
    expect(results.find((r) => r.id === 'read.indexNow')?.status).toBe('fail');
  });

  it('warns when ads.txt / IndexNow are served but the dashboard has none', async () => {
    const results = await runReadProbes(
      healthyRoutes(),
      'https://front.example',
      {
        ...SEO,
        adsTxt: null,
        indexNowKey: null,
      },
    );

    expect(results.find((r) => r.id === 'read.adsTxt')).toMatchObject({
      status: 'warn',
      detail: expect.stringContaining('clone leftover'),
    });
    expect(results.find((r) => r.id === 'read.indexNow')).toMatchObject({
      status: 'warn',
      detail: expect.stringContaining('clone leftover'),
    });
  });

  it('passes when unconfigured ads.txt / IndexNow 404', async () => {
    const results = await runReadProbes(
      healthyRoutes({
        '/ads.txt': { status: 404, body: '' },
        '/indexnow-key.txt': { status: 404, body: '' },
      }),
      'https://front.example',
      { ...SEO, adsTxt: null, indexNowKey: null },
    );

    expect(results.find((r) => r.id === 'read.adsTxt')).toMatchObject({
      status: 'pass',
      detail: 'unconfigured; 404 as expected',
    });
    expect(results.find((r) => r.id === 'read.indexNow')).toMatchObject({
      status: 'pass',
      detail: 'unconfigured; 404 as expected',
    });
  });

  it('warns robots when the Sitemap line is missing', async () => {
    const results = await runReadProbes(
      healthyRoutes({
        '/robots.txt': { body: 'User-agent: *\nDisallow: /go/\n' },
      }),
      'https://front.example',
      SEO,
    );

    const robots = results.find((r) => r.id === 'read.robots');
    expect(robots?.status).toBe('warn');
    expect(robots?.detail).toContain(
      'Sitemap: https://jobs.example.com/sitemap.xml',
    );
  });

  it('accepts GSC meta with reversed attributes and single quotes', async () => {
    const home = `<html><head><meta content='gsc-token' name='google-site-verification'></head><body><div>x</div></body></html>`;
    const results = await runReadProbes(
      healthyRoutes({ '/': { body: home } }),
      'https://front.example',
      SEO,
    );
    expect(
      results.find((r) => r.id === 'read.googleVerification')?.status,
    ).toBe('pass');
  });

  it('fails when the GSC token is configured but missing from home HTML', async () => {
    const results = await runReadProbes(
      healthyRoutes(),
      'https://front.example',
      SEO,
    );
    expect(
      results.find((r) => r.id === 'read.googleVerification')?.status,
    ).toBe('fail');
  });

  it('skips ads.txt, IndexNow, and GSC when seo was not fetched', async () => {
    const results = await runReadProbes(
      healthyRoutes(),
      'https://front.example',
      null,
    );

    expect(results.find((r) => r.id === 'read.adsTxt')).toMatchObject({
      status: 'skip',
      detail: 'board seo not fetched',
    });
    expect(results.find((r) => r.id === 'read.indexNow')).toMatchObject({
      status: 'skip',
      detail: 'board seo not fetched',
    });
    expect(
      results.find((r) => r.id === 'read.googleVerification'),
    ).toMatchObject({
      status: 'skip',
      detail: 'board seo not fetched',
    });
  });

  it('skips GSC when no token is configured', async () => {
    const results = await runReadProbes(
      healthyRoutes({
        '/ads.txt': { status: 404 },
        '/indexnow-key.txt': { status: 404 },
      }),
      'https://front.example',
      { ...SEO, adsTxt: null, indexNowKey: null, googleSiteVerification: null },
    );
    expect(
      results.find((r) => r.id === 'read.googleVerification'),
    ).toMatchObject({
      status: 'skip',
      detail: 'no token configured',
    });
  });
});

describe('read.robots hard failures', () => {
  it('fails when /robots.txt is a 200 with no User-agent (SPA catch-all)', async () => {
    const results = await runReadProbes(
      healthyRoutes({
        '/robots.txt': { body: '<html><body>app</body></html>' },
      }),
      'https://front.example',
      SEO,
    );
    const robots = results.find((r) => r.id === 'read.robots');
    expect(robots?.status).toBe('fail');
    expect(robots?.detail).toContain('no User-agent');
  });
});

describe('read.oauthCallback', () => {
  it('passes when the hosted callback answers a bare GET with 400', async () => {
    const results = await runReadProbes(
      healthyRoutes(),
      'https://board.test',
      SEO,
    );
    expect(results.find((r) => r.id === 'read.oauthCallback')?.status).toBe(
      'pass',
    );
  });

  it('warns when the frontend does not forward the callback path', async () => {
    const results = await runReadProbes(
      healthyRoutes({
        '/api/board-auth/oauth/linkedin/callback': { status: 404, body: '' },
      }),
      'https://board.test',
      SEO,
    );
    const result = results.find((r) => r.id === 'read.oauthCallback');
    expect(result?.status).toBe('warn');
    expect(result?.detail).toContain('linkedin/callback → HTTP 404');
    expect(result?.detail).toContain('cavuno.com/api/board-auth');
  });
});

describe('empty board job probes', () => {
  const env = { apiUrl: 'https://api.example', boardKey: 'pk_empty' };
  const empty = {
    object: 'list',
    count: 0,
    data: [],
    hasMore: false,
    nextCursor: null,
  };
  async function check(
    body: string,
    status = 200,
    html = '<html><body><main>No jobs found</main></body></html>',
  ) {
    const fetchImpl = healthyRoutes({
      '/jobs': { body: html },
      '/v1/boards/pk_empty/jobs': { body, status },
    });
    const results = await runReadProbes(
      fetchImpl,
      'https://front.example',
      SEO,
      env,
    );
    return {
      jobs: results.find((r) => r.id === 'read.jobs'),
      jsonld: results.find((r) => r.id === 'read.jsonld'),
      fetchImpl,
    };
  }
  it('accepts an API-confirmed empty board and skips job detail checks', async () => {
    const { jobs, jsonld, fetchImpl } = await check(JSON.stringify(empty));
    expect(jobs?.status).toBe('pass');
    expect(jsonld?.status).toBe('skip');
    expect(jsonld?.detail).toContain('zero published jobs');
    expect(
      fetchImpl.mock.calls
        .map(([url]) => String(url))
        .filter((url) => url.includes('/v1/boards/pk_empty/jobs')),
    ).toEqual(['https://api.example/v1/boards/pk_empty/jobs?limit=1']);
  });
  it.each([
    ['outage', JSON.stringify(empty), 503],
    ['null', 'null', 200],
    ['array', '[]', 200],
    [
      'missing pagination',
      JSON.stringify({ object: 'list', count: 0, data: [] }),
      200,
    ],
    ['cursor present', JSON.stringify({ ...empty, nextCursor: 'next' }), 200],
    ['invalid JSON', '<html>error</html>', 200],
    ['missing count', JSON.stringify({ ...empty, count: undefined }), 200],
    ['string count', JSON.stringify({ ...empty, count: '0' }), 200],
    ['jobs exist', JSON.stringify({ ...empty, count: 1 }), 200],
    [
      'contradictory data',
      JSON.stringify({ ...empty, data: [{ id: 'job' }] }),
      200,
    ],
    ['more results', JSON.stringify({ ...empty, hasMore: true }), 200],
    ['not a list', JSON.stringify({ ...empty, object: 'error' }), 200],
  ])('fails closed for %s', async (_name, body, status) => {
    expect((await check(body, status)).jobs?.status).toBe('fail');
  });
  it('fails closed on a jobs API timeout', async () => {
    const healthy = healthyRoutes({
      '/jobs': { body: '<html><body>No jobs</body></html>' },
    });
    const fetchImpl: typeof fetch = (input) => {
      if (String(input).includes('/v1/boards/pk_empty/jobs'))
        throw new DOMException('Timed out', 'TimeoutError');
      return healthy(input);
    };
    const results = await runReadProbes(
      fetchImpl,
      'https://front.example',
      SEO,
      env,
    );
    expect(results.find((r) => r.id === 'read.jobs')?.status).toBe('fail');
  });
  it('fails without board API configuration', async () => {
    const results = await runReadProbes(
      healthyRoutes({ '/jobs': { body: '<html><body>No jobs</body></html>' } }),
      'https://front.example',
      SEO,
    );
    expect(results.find((r) => r.id === 'read.jobs')?.status).toBe('fail');
  });
  it('does not accept a blank frontend even when the API is empty', async () => {
    expect((await check(JSON.stringify(empty), 200, '')).jobs?.status).toBe(
      'fail',
    );
  });
  it('does not accept a failed frontend when the API is empty', async () => {
    const fetchImpl = healthyRoutes({
      '/jobs': { status: 503, body: '<html><body>Unavailable</body></html>' },
      '/v1/boards/pk_empty/jobs': { body: JSON.stringify(empty) },
    });
    const results = await runReadProbes(
      fetchImpl,
      'https://front.example',
      SEO,
      env,
    );
    expect(results.find((r) => r.id === 'read.jobs')?.status).toBe('fail');
    expect(
      fetchImpl.mock.calls.some(([url]) =>
        String(url).includes('/v1/boards/pk_empty/jobs'),
      ),
    ).toBe(false);
  });
  it('does not query emptiness when a job link is present', async () => {
    const { jobs, fetchImpl } = await check(
      JSON.stringify(empty),
      200,
      JOB_HTML,
    );
    expect(jobs?.status).toBe('pass');
    expect(
      fetchImpl.mock.calls.some(([url]) =>
        String(url).includes('/v1/boards/pk_empty/jobs'),
      ),
    ).toBe(false);
  });
});

describe('translated board job probes', () => {
  const DUTCH_MANIFEST = JSON.stringify({
    version: 1,
    roles: {
      home: '/',
      jobs: '/vacatures',
      companies: '/bedrijven',
      company: '/bedrijven/:companySlug',
    },
  });
  const DUTCH_JOB_HTML = `<html><body>
  <a href="/bedrijven/acme/vacatures/eng">Eng</a>
  <script type="application/ld+json">{"@type":"JobPosting","title":"Eng"}</script>
</body></html>`;

  async function jobChecks(
    overrides: Record<string, { status?: number; body?: string }>,
  ) {
    const results = await runReadProbes(
      healthyRoutes(overrides),
      'https://front.example',
      SEO,
      ENV,
    );
    return {
      jobs: results.find((r) => r.id === 'read.jobs'),
      jsonld: results.find((r) => r.id === 'read.jsonld'),
    };
  }

  it('follows the manifest to the translated listing and detail links', async () => {
    const { jobs, jsonld } = await jobChecks({
      '/.well-known/cavuno.json': { body: DUTCH_MANIFEST },
      '/jobs': { status: 404 },
      '/vacatures': { body: DUTCH_JOB_HTML },
      '/bedrijven/acme/vacatures/eng': { body: DUTCH_JOB_HTML },
    });
    expect(jobs?.status).toBe('pass');
    expect(jobs?.detail).toContain('/bedrijven/acme/vacatures/eng');
    expect(jsonld?.status).toBe('pass');
  });

  it('names the translated pattern when only English-shaped non-job links render', async () => {
    const { jobs } = await jobChecks({
      '/.well-known/cavuno.json': { body: DUTCH_MANIFEST },
      '/vacatures': {
        body: '<html><body><a href="/companies/acme">A</a><a href="/jobs/eng">E</a></body></html>',
      },
    });
    expect(jobs?.status).toBe('fail');
    expect(jobs?.detail).toContain('no /bedrijven/{c}/vacatures/{s} detail');
  });

  it.each([
    ['no manifest', undefined],
    ['invalid JSON', { body: '<html>not json</html>' }],
    ['server error', { status: 500, body: DUTCH_MANIFEST }],
  ])('keeps English behaviour with %s', async (_name, manifest) => {
    const { jobs } = await jobChecks(
      manifest ? { '/.well-known/cavuno.json': manifest } : {},
    );
    expect(jobs?.status).toBe('pass');
    expect(jobs?.detail).toContain('/companies/acme/jobs/eng');

    const empty = await jobChecks({
      ...(manifest ? { '/.well-known/cavuno.json': manifest } : {}),
      '/jobs': { body: DUTCH_JOB_HTML },
    });
    expect(empty.jobs?.detail).toContain('no /companies/{c}/jobs/{s} detail');
  });
});

describe('read.attribution', () => {
  function brandingBoard(showCavunoBranding: boolean | undefined) {
    const body =
      showCavunoBranding === undefined
        ? '{"primaryDomain":"jobs.example.com"}'
        : JSON.stringify({
            primaryDomain: 'jobs.example.com',
            showCavunoBranding,
          });
    return { [BOARD_ROUTE]: { body } };
  }

  const withLink = `<html><body><div>home</div>
    <a href="https://cavuno.com">Powered by Cavuno</a>
    <a href="/companies/acme/jobs/eng">Eng</a></body></html>`;

  it.each([
    '<html>home</html>',
    '<html><div data-cavuno-attribution></div></html>',
    '<html><a hidden href="https://cavuno.com">Cavuno</a></html>',
  ])(
    'fails when branding is on without an actual visible link: %s',
    async (body) => {
      const results = await runReadProbes(
        healthyRoutes({ ...brandingBoard(true), '/': { body } }),
        'https://front.example',
        SEO,
        ENV,
      );
      const attribution = results.find((r) => r.id === 'read.attribution');
      expect(attribution?.status).toBe('fail');
      expect(attribution?.detail).toContain(
        'missing a crawlable Cavuno backlink',
      );
    },
  );

  it('passes with a backlink and shares the board fetch with the identity check', async () => {
    const fetchImpl = healthyRoutes({
      ...brandingBoard(true),
      '/': { body: withLink },
    });
    const results = await runReadProbes(
      fetchImpl,
      'https://front.example',
      SEO,
      ENV,
    );
    expect(results.find((r) => r.id === 'read.attribution')?.status).toBe(
      'pass',
    );
    expect(
      fetchImpl.mock.calls.filter(([url]) => String(url).endsWith(BOARD_ROUTE)),
    ).toHaveLength(1);
  });

  it('passes when branding is off even if the backlink is absent', async () => {
    const results = await runReadProbes(
      healthyRoutes(brandingBoard(false)),
      'https://front.example',
      SEO,
      ENV,
    );
    const attribution = results.find((r) => r.id === 'read.attribution');
    expect(attribution?.status).toBe('pass');
    expect(attribution?.detail).toContain('branding is off');
  });

  it('fails when the board endpoint cannot answer', async () => {
    const results = await runReadProbes(
      healthyRoutes({ [BOARD_ROUTE]: { status: 503, body: '{}' } }),
      'https://front.example',
      SEO,
      ENV,
    );
    expect(results.find((r) => r.id === 'read.attribution')?.status).toBe(
      'fail',
    );
  });

  it('fails when the branding flag is absent from the board payload', async () => {
    const results = await runReadProbes(
      healthyRoutes(brandingBoard(undefined)),
      'https://front.example',
      SEO,
      ENV,
    );
    expect(results.find((r) => r.id === 'read.attribution')?.status).toBe(
      'fail',
    );
  });

  it('skips when env is absent', async () => {
    const results = await runReadProbes(
      healthyRoutes(),
      'https://front.example',
      SEO,
    );
    expect(results.find((r) => r.id === 'read.attribution')?.status).toBe(
      'skip',
    );
  });
});
