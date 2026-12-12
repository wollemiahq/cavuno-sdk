import { afterEach, describe, expect, it, vi } from 'vitest';

import { BoardApiError } from '../errors';
import {
  MIN_JOBS_PER_INDEXED_PAGE,
  buildBucketEntries,
  buildBucketUrls,
  listedBucketEntries,
  listedBuckets,
} from './walker';
import {
  SITEMAP_BUCKETS,
  bucketFilename,
  chunk,
  parseBucketFilename,
  renderSitemapIndex,
  renderUrlset,
  xmlEscape,
} from './xml';

import type { BoardSdk } from '../index';

describe('xmlEscape', () => {
  it('escapes the five XML-significant characters so a slug cannot break the document', () => {
    expect(xmlEscape(`a&b<c>d"e'f`)).toBe('a&amp;b&lt;c&gt;d&quot;e&apos;f');
  });
});

describe('bucketFilename / parseBucketFilename', () => {
  it('maps chunk 0 to the bare bucket name (cleanest URL for the common case)', () => {
    expect(bucketFilename('jobs-details', 0)).toBe('jobs-details.xml');
    expect(bucketFilename('marketing')).toBe('marketing.xml');
  });

  it('numbers chunk N (>0) as -(N+1) so humans see -2, -3, …', () => {
    expect(bucketFilename('jobs-details', 1)).toBe('jobs-details-2.xml');
    expect(bucketFilename('jobs-details', 2)).toBe('jobs-details-3.xml');
  });

  it('round-trips a filename back to bucket + chunk index', () => {
    expect(parseBucketFilename('jobs-details.xml')).toEqual({
      bucket: 'jobs-details',
      chunkIndex: 0,
    });
    expect(parseBucketFilename('jobs-details-2.xml')).toEqual({
      bucket: 'jobs-details',
      chunkIndex: 1,
    });
  });

  it('round-trips every bucket at chunk 0..3', () => {
    for (const bucket of SITEMAP_BUCKETS) {
      for (const chunkIndex of [0, 1, 2, 3]) {
        expect(parseBucketFilename(bucketFilename(bucket, chunkIndex))).toEqual(
          { bucket, chunkIndex },
        );
      }
    }
  });

  it('rejects unknown buckets and non-xml filenames (a 404, not a guess)', () => {
    expect(parseBucketFilename('unknown.xml')).toBeNull();
    expect(parseBucketFilename('marketing')).toBeNull();
    expect(parseBucketFilename('marketing-1.xml')).toBeNull(); // -1 is not a valid 2+ chunk
  });
});

describe('chunk', () => {
  it('splits into fixed-size slices, last slice shorter', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('returns a single chunk when under the limit', () => {
    expect(chunk([1, 2, 3], 45_000)).toEqual([[1, 2, 3]]);
  });

  it('returns no chunks for an empty list (an empty bucket is not listed)', () => {
    expect(chunk([], 45_000)).toEqual([]);
  });

  it('splits exactly at the boundary (45k + 1 → two chunks)', () => {
    const items = Array.from({ length: 45_001 }, (_, i) => i);
    const chunks = chunk(items, 45_000);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(45_000);
    expect(chunks[1]).toEqual([45_000]);
  });
});

describe('renderUrlset', () => {
  it('wraps each URL in <url>/<loc> and escapes it', () => {
    const xml = renderUrlset(['https://b.com/a', 'https://b.com/x?y=1&z=2']);
    expect(xml).toContain('<urlset');
    expect(xml).toContain('<loc>https://b.com/a</loc>');
    expect(xml).toContain('<loc>https://b.com/x?y=1&amp;z=2</loc>');
  });

  it('serializes lastModified — Date as ISO 8601, string as-is', () => {
    const xml = renderUrlset([
      {
        url: 'https://b.com/a',
        lastModified: new Date('2026-01-02T03:04:05Z'),
      },
      { url: 'https://b.com/b', lastModified: '2026-06-01' },
    ]);
    expect(xml).toContain('<lastmod>2026-01-02T03:04:05.000Z</lastmod>');
    expect(xml).toContain('<lastmod>2026-06-01</lastmod>');
  });

  it('adds the image namespace + image:loc only when an entry carries images', () => {
    const bare = renderUrlset([{ url: 'https://b.com/a' }]);
    expect(bare).not.toContain('xmlns:image');

    const withImage = renderUrlset([
      { url: 'https://b.com/a', images: ['https://cdn.b.com/logo.png'] },
    ]);
    expect(withImage).toContain(
      'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"',
    );
    expect(withImage).toContain(
      '<image:loc>https://cdn.b.com/logo.png</image:loc>',
    );
  });
});

describe('renderSitemapIndex', () => {
  it('wraps each sub-sitemap URL in <sitemap>/<loc>', () => {
    const xml = renderSitemapIndex(['https://b.com/sitemap/marketing.xml']);
    expect(xml).toContain('<sitemapindex');
    expect(xml).toContain('<loc>https://b.com/sitemap/marketing.xml</loc>');
  });

  it('serializes lastModified on index entries', () => {
    const xml = renderSitemapIndex([
      {
        url: 'https://b.com/sitemap/blog.xml',
        lastModified: new Date('2026-01-02T03:04:05Z'),
      },
    ]);
    expect(xml).toContain('<lastmod>2026-01-02T03:04:05.000Z</lastmod>');
  });
});

// --- walker ---

const ORIGIN = 'https://board.example';

interface StubOverrides {
  features?: Partial<{
    jobAlerts: boolean;
    candidates: boolean;
    employers: boolean;
    blog: boolean;
    talentDirectory: 'off' | 'public' | 'employers_only';
    registrationWall: boolean;
    passwordProtected: boolean;
    publicJobSubmission: boolean;
    candidatePaywall: boolean;
    impressum: boolean;
  }>;
  language?: string;
  jobLocationScope?: { countries: string[]; subdivisions: string[] };
  jobLandingConsolidation?: { places: Record<string, string | null> };
  places?: unknown[];
  jobs?: unknown[];
  companies?: unknown[];
  markets?: unknown[];
  salaryCompanies?: unknown[];
  salaryTitles?: unknown[];
  salarySkills?: unknown[];
  salaryLocations?: unknown[];
  blogPosts?: unknown[];
  /** Full override of jobs.list for pagination-behavior tests. */
  jobsList?: (query?: Record<string, unknown>) => Promise<unknown>;
  /** Full override of companies.markets for markets-pagination tests. */
  marketsList?: (query?: Record<string, unknown>) => Promise<unknown>;
  /**
   * The mirror surface. Absent (the default) means an API without the sitemap
   * endpoints: both calls 404 and the walker takes the legacy path, which is
   * what every legacy-path assertion below relies on.
   */
  sitemapIndex?: () => Promise<unknown>;
  sitemapEntries?: (
    bucket: string,
    query?: Record<string, unknown>,
  ) => Promise<unknown>;
}

/** The 404 an API without the sitemap endpoints answers with. */
function notFound() {
  return new BoardApiError({
    status: 404,
    code: 'board_not_found',
    message: 'Not found',
    raw: null,
  });
}

function envelope(data: unknown[], extra: Record<string, unknown> = {}) {
  return {
    object: 'list',
    url: '/v1/x',
    hasMore: false,
    nextCursor: null,
    data,
    ...extra,
  };
}

/** Single-page envelope with `count` so offset enumeration stops after page 0. */
function singlePage(data: unknown[]) {
  return envelope(data, { count: data.length });
}

function stubBoard(overrides: StubOverrides = {}): BoardSdk {
  const features = {
    jobAlerts: false,
    candidates: false,
    employers: false,
    blog: true,
    talentDirectory: 'off' as const,
    registrationWall: false,
    passwordProtected: false,
    publicJobSubmission: false,
    candidatePaywall: false,
    impressum: false,
    ...overrides.features,
  };
  const board = {
    context: async () => ({
      language: overrides.language ?? 'en',
      jobLocationScope: overrides.jobLocationScope,
      jobLandingConsolidation: overrides.jobLandingConsolidation,
      features,
    }),
    taxonomy: {
      places: { list: async () => envelope(overrides.places ?? []) },
    },
    jobs: {
      list:
        overrides.jobsList ?? (async () => singlePage(overrides.jobs ?? [])),
    },
    companies: {
      list: async () => singlePage(overrides.companies ?? []),
      markets:
        overrides.marketsList ??
        (async () => envelope(overrides.markets ?? [])),
    },
    sitemap: Object.assign(
      overrides.sitemapIndex ??
        (async () => {
          throw notFound();
        }),
      {
        entries:
          overrides.sitemapEntries ??
          (async () => {
            throw notFound();
          }),
      },
    ),
    salaries: {
      companies: {
        list: async () => envelope(overrides.salaryCompanies ?? []),
      },
      titles: {
        list: async (_q?: unknown) => envelope(overrides.salaryTitles ?? []),
      },
      skills: {
        list: async (_q?: unknown) => envelope(overrides.salarySkills ?? []),
      },
      locations: {
        list: async (_q?: unknown) => envelope(overrides.salaryLocations ?? []),
      },
    },
    blog: {
      posts: { list: async () => envelope(overrides.blogPosts ?? []) },
    },
  };
  return board as unknown as BoardSdk;
}

function job(
  slug: string,
  companySlug: string | null,
  categories: string[] = [],
  skills: string[] = [],
) {
  return {
    slug,
    company: companySlug
      ? { slug: companySlug, name: companySlug, logoUrl: null }
      : null,
    categories: categories.map((s) => ({ slug: s, name: s, canonicalSlug: s })),
    skills: skills.map((s) => ({ slug: s, name: s, canonicalSlug: s })),
  };
}

/** A company list row; only the fields the walker reads. */
function company(slug: string, publishedJobCount: number) {
  return { slug, jobCount: publishedJobCount, publishedJobCount };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('listedBuckets', () => {
  // stubBoard's default `sitemap` 404s (an older API), which has no help
  // center, so the fallback never lists the help bucket.
  it('lists every bucket but help, in the canonical order, when blog is enabled', async () => {
    const buckets = await listedBuckets(
      stubBoard({ features: { blog: true } }),
    );
    expect(buckets).toEqual(SITEMAP_BUCKETS.filter((b) => b !== 'help'));
  });

  it('also drops the blog bucket when the blog feature is off', async () => {
    const buckets = await listedBuckets(
      stubBoard({ features: { blog: false } }),
    );
    expect(buckets).toEqual(
      SITEMAP_BUCKETS.filter((b) => b !== 'blog' && b !== 'help'),
    );
  });
});

describe('marketing bucket', () => {
  it('emits the fixed page list, gating impressum/talent/employers by feature', async () => {
    const base = await buildBucketUrls(stubBoard(), ORIGIN, 'marketing');
    expect(base).toEqual([
      `${ORIGIN}/`,
      `${ORIGIN}/jobs`,
      `${ORIGIN}/about`,
      `${ORIGIN}/privacy-policy`,
      `${ORIGIN}/terms-of-service`,
      `${ORIGIN}/cookie-policy`,
    ]);

    // `employers_only` is deliberately absent from the sitemap: the page is
    // gated behind an approved employer session, so advertising it to crawlers
    // points them at the gate rather than the directory.
    const employersOnly = await buildBucketUrls(
      stubBoard({
        features: {
          impressum: false,
          talentDirectory: 'employers_only',
          employers: false,
        },
      }),
      ORIGIN,
      'marketing',
    );
    expect(employersOnly).not.toContain(`${ORIGIN}/talent`);

    const gated = await buildBucketUrls(
      stubBoard({
        features: {
          impressum: true,
          talentDirectory: 'public',
          employers: true,
        },
      }),
      ORIGIN,
      'marketing',
    );
    expect(gated).toEqual([
      ...base,
      `${ORIGIN}/impressum`,
      `${ORIGIN}/talent`,
      `${ORIGIN}/employers`,
    ]);
  });

  it('lets the caller decide /impressum with the impressum option', async () => {
    const flagged = stubBoard({ features: { impressum: true } });
    const off = await buildBucketUrls(flagged, ORIGIN, 'marketing', {
      impressum: false,
    });
    expect(off).not.toContain(`${ORIGIN}/impressum`);

    const on = await buildBucketUrls(stubBoard(), ORIGIN, 'marketing', {
      impressum: true,
    });
    expect(on.filter((url) => url === `${ORIGIN}/impressum`)).toHaveLength(1);
  });

  it('applies the impressum option to the board-published sitemap too', async () => {
    const board = stubBoard({
      sitemapEntries: async () =>
        envelope([
          { object: 'sitemap_entry', path: '/' },
          { object: 'sitemap_entry', path: '/impressum' },
        ]),
    });
    expect(
      await buildBucketUrls(board, ORIGIN, 'marketing', { impressum: false }),
    ).toEqual([`${ORIGIN}/`]);
    expect(
      await buildBucketUrls(board, ORIGIN, 'marketing', { impressum: true }),
    ).toEqual([`${ORIGIN}/`, `${ORIGIN}/impressum`]);
    // Without the option the board's own list stands.
    expect(await buildBucketUrls(board, ORIGIN, 'marketing')).toEqual([
      `${ORIGIN}/`,
      `${ORIGIN}/impressum`,
    ]);
  });
});

describe('jobs taxonomy buckets', () => {
  it('applies the ≥5-job thin-content floor per category', async () => {
    const jobs = [
      ...Array.from({ length: MIN_JOBS_PER_INDEXED_PAGE }, (_, i) =>
        job(`j${i}`, 'acme', ['engineering']),
      ),
      ...Array.from({ length: MIN_JOBS_PER_INDEXED_PAGE - 1 }, (_, i) =>
        job(`k${i}`, 'acme', ['design']),
      ),
    ];
    const urls = await buildBucketUrls(
      stubBoard({ jobs }),
      ORIGIN,
      'jobs-categories',
    );
    expect(urls).toEqual([`${ORIGIN}/jobs/engineering`]);
  });

  it('counts a job once per slug even when tagged twice (Set dedupe within a job)', async () => {
    // 4 distinct jobs, one of them tagged 'sales' twice — still below the floor.
    const twice = job('dup', 'acme', ['sales', 'sales']);
    const jobs = [
      twice,
      ...Array.from({ length: 3 }, (_, i) => job(`j${i}`, 'acme', ['sales'])),
    ];
    const urls = await buildBucketUrls(
      stubBoard({ jobs }),
      ORIGIN,
      'jobs-categories',
    );
    expect(urls).toEqual([]);
  });

  it('emits skills under /jobs/skills, sorted', async () => {
    const jobs = Array.from({ length: 5 }, (_, i) =>
      job(`j${i}`, 'acme', [], ['zig', 'ada']),
    );
    const urls = await buildBucketUrls(
      stubBoard({ jobs }),
      ORIGIN,
      'jobs-skills',
    );
    expect(urls).toEqual([
      `${ORIGIN}/jobs/skills/ada`,
      `${ORIGIN}/jobs/skills/zig`,
    ]);
  });

  it('links categories with the board-language canonicalSlug, not the source slug', async () => {
    const jobs = Array.from({ length: 5 }, (_, i) => ({
      ...job(`j${i}`, 'acme'),
      categories: [
        {
          slug: 'engineering',
          name: 'Engineering',
          canonicalSlug: 'ingenieurwesen',
        },
      ],
    }));
    const urls = await buildBucketUrls(
      stubBoard({ jobs }),
      ORIGIN,
      'jobs-categories',
    );
    expect(urls).toEqual([`${ORIGIN}/jobs/ingenieurwesen`]);
  });
});

describe('jobs-locations bucket', () => {
  it('uses scoped inventory including synthetic places and only lists canonical pages once', async () => {
    const city = { countryCode: 'DE', jobCount: 5 };
    const board = stubBoard({
      language: 'de',
      jobLocationScope: {
        countries: ['DE', 'AT', 'US'],
        subdivisions: ['US-CA'],
      },
      jobLandingConsolidation: {
        places: { bayern: 'muenchen', deutschland: null },
      },
      places: [
        { ...city, slug: 'munich', canonicalSlug: 'muenchen' },
        { ...city, slug: 'muenchen' },
        { ...city, slug: 'bavaria', canonicalSlug: 'bayern' },
        { ...city, slug: 'germany', canonicalSlug: 'deutschland' },
        { ...city, slug: 'kiel', jobCount: 4 },
        { ...city, slug: null, canonicalSlug: null },
        { ...city, slug: 'paris', countryCode: 'FR' },
        {
          id: 'synthetic-country:AT',
          slug: 'austria',
          countryCode: 'AT',
          jobCount: 7,
        },
        {
          id: 'synthetic-subdivision:US-CA',
          slug: 'california',
          countryCode: 'US',
          regionCode: 'US-CA',
          jobCount: 5,
        },
      ],
    });
    const salaries = vi.spyOn(board.salaries.locations, 'list');
    const places = vi.spyOn(board.taxonomy.places, 'list');
    expect(await buildBucketUrls(board, ORIGIN, 'jobs-locations')).toEqual([
      `${ORIGIN}/jobs/locations/austria`,
      `${ORIGIN}/jobs/locations/california`,
      `${ORIGIN}/jobs/locations/muenchen`,
    ]);
    expect(places).toHaveBeenCalledWith();
    expect(salaries).not.toHaveBeenCalled();
  });

  it.each([
    [4, 0, false],
    [5, 0, true],
    [2, 2, false],
    [2, 3, true],
  ] as const)(
    'checks Remote separately from place scope with %i visible and %i gated jobs',
    async (count, gatedCount, indexed) => {
      const board = stubBoard({
        jobLocationScope: { countries: ['DE'], subdivisions: [] },
        places: [{ slug: 'remote', countryCode: 'DE', jobCount: 12 }],
        jobsList: async (query) => {
          expect(query?.remoteOption).toEqual(['remote']);
          return { ...envelope([{}], { count }), gatedCount };
        },
      });
      expect(await buildBucketUrls(board, ORIGIN, 'jobs-locations')).toEqual(
        indexed ? [`${ORIGIN}/jobs/locations/remote`] : [],
      );
    },
  );

  it('sources place slugs from the salary-location index, floored and sorted, passing the board language', async () => {
    let seenQuery: unknown;
    const board = stubBoard({ language: 'de', salaryLocations: [] });
    (board.salaries.locations.list as unknown) = async (q: unknown) => {
      seenQuery = q;
      return envelope([
        { placeSlug: 'berlin', jobCount: 12 },
        { placeSlug: 'aachen', jobCount: 5 },
        { placeSlug: 'kiel', jobCount: 4 },
      ]);
    };

    const urls = await buildBucketUrls(board, ORIGIN, 'jobs-locations');
    expect(urls).toEqual([
      `${ORIGIN}/jobs/locations/aachen`,
      `${ORIGIN}/jobs/locations/berlin`,
    ]);
    expect(seenQuery).toEqual({ locale: 'de' });
  });
});

describe('jobs-details bucket', () => {
  it('emits company-scoped job URLs, deduped and sorted, skipping jobs without a company or slug', async () => {
    const jobs = [
      job('zeta', 'acme'),
      job('alpha', 'acme'),
      job('alpha', 'acme'), // duplicate URL → deduped
      job('orphan', null), // no company → skipped
      { ...job('noslug', 'acme'), slug: null }, // no slug → skipped
    ];
    const urls = await buildBucketUrls(
      stubBoard({ jobs }),
      ORIGIN,
      'jobs-details',
    );
    expect(urls).toEqual([
      `${ORIGIN}/companies/acme/jobs/alpha`,
      `${ORIGIN}/companies/acme/jobs/zeta`,
    ]);
  });
});

describe('companies bucket', () => {
  it('emits the hub, every company with a published job, and every market', async () => {
    const urls = await buildBucketUrls(
      stubBoard({
        companies: [company('acme', 1), company('globex', 4)],
        markets: [{ slug: 'robotics', canonicalSlug: 'robotics' }],
      }),
      ORIGIN,
      'companies',
    );
    expect(urls).toEqual([
      `${ORIGIN}/companies`,
      `${ORIGIN}/companies/acme`,
      `${ORIGIN}/companies/globex`,
      `${ORIGIN}/companies/markets/robotics`,
    ]);
  });

  it('omits companies with no published jobs, but keeps markets and the hub', async () => {
    const urls = await buildBucketUrls(
      stubBoard({
        companies: [company('acme', 2), company('quiet', 0)],
        // Market pages carry company counts, not job counts, so they stay.
        markets: [{ slug: 'robotics', canonicalSlug: 'robotics' }],
      }),
      ORIGIN,
      'companies',
    );
    expect(urls).toEqual([
      `${ORIGIN}/companies`,
      `${ORIGIN}/companies/acme`,
      `${ORIGIN}/companies/markets/robotics`,
    ]);
  });

  it('links markets with the board-language canonicalSlug, not the source slug', async () => {
    const urls = await buildBucketUrls(
      stubBoard({
        companies: [],
        markets: [{ slug: 'robotics', canonicalSlug: 'robotik' }],
      }),
      ORIGIN,
      'companies',
    );
    expect(urls).toEqual([
      `${ORIGIN}/companies`,
      `${ORIGIN}/companies/markets/robotik`,
    ]);
  });

  it('falls back to the source slug for a market without canonicalSlug', async () => {
    const urls = await buildBucketUrls(
      stubBoard({
        companies: [],
        // A response cached before markets carried `canonicalSlug`.
        markets: [{ slug: 'robotics' } as never],
      }),
      ORIGIN,
      'companies',
    );
    expect(urls).toEqual([
      `${ORIGIN}/companies`,
      `${ORIGIN}/companies/markets/robotics`,
    ]);
  });
});

describe('salaries bucket', () => {
  it('emits nothing when every salary axis is empty (no thin hub page)', async () => {
    const urls = await buildBucketUrls(stubBoard(), ORIGIN, 'salaries');
    expect(urls).toEqual([]);
  });

  it('emits the hub plus only the axes that have data', async () => {
    const urls = await buildBucketUrls(
      stubBoard({
        salaryCompanies: [{ companySlug: 'acme' }],
        salaryTitles: [{ slug: 'engineer' }],
        salarySkills: [],
        salaryLocations: [{ placeSlug: 'berlin', jobCount: 9 }],
      }),
      ORIGIN,
      'salaries',
    );
    expect(urls).toEqual([
      `${ORIGIN}/salaries`,
      `${ORIGIN}/salaries/companies`,
      `${ORIGIN}/companies/acme/salaries`,
      `${ORIGIN}/salaries/titles`,
      `${ORIGIN}/salaries/titles/engineer`,
      `${ORIGIN}/salaries/locations`,
      `${ORIGIN}/salaries/locations/berlin`,
    ]);
  });
});

describe('blog bucket', () => {
  it('emits the index, every post, and tag/author pages derived from post embeds', async () => {
    const urls = await buildBucketUrls(
      stubBoard({
        blogPosts: [
          {
            slug: 'hello',
            tags: [{ slug: 'news' }],
            authors: [{ slug: 'ada' }],
          },
          {
            slug: 'world',
            tags: [{ slug: 'news' }, { slug: 'ai' }],
            authors: [],
          },
        ],
      }),
      ORIGIN,
      'blog',
    );
    expect(urls).toEqual([
      `${ORIGIN}/blog`,
      `${ORIGIN}/blog/hello`,
      `${ORIGIN}/blog/world`,
      `${ORIGIN}/blog/tag/ai`,
      `${ORIGIN}/blog/tag/news`,
      `${ORIGIN}/blog/author/ada`,
    ]);
  });

  it('follows the cursor across pages', async () => {
    let calls = 0;
    const board = stubBoard();
    (board.blog.posts.list as unknown) = async (q?: { cursor?: string }) => {
      calls += 1;
      if (!q?.cursor) {
        return envelope([{ slug: 'one', tags: [], authors: [] }], {
          hasMore: true,
          nextCursor: 'c1',
        });
      }
      expect(q.cursor).toBe('c1');
      return envelope([{ slug: 'two', tags: [], authors: [] }]);
    };
    const urls = await buildBucketUrls(board, ORIGIN, 'blog');
    expect(calls).toBe(2);
    expect(urls).toEqual([
      `${ORIGIN}/blog`,
      `${ORIGIN}/blog/one`,
      `${ORIGIN}/blog/two`,
    ]);
  });
});

describe('help bucket', () => {
  it('lists the bucket and mirrors its entries when the board publishes it', async () => {
    const board = stubBoard({
      sitemapIndex: async () => ({
        object: 'board_sitemap',
        buckets: [
          { bucket: 'help', count: 3 },
          { bucket: 'marketing', count: 6 },
        ],
      }),
      sitemapEntries: async () =>
        envelope([
          { path: '/help' },
          { path: '/help/categories/applying' },
          {
            path: '/help/articles/how-to-apply',
            lastModified: '2026-11-20T09:30:00.000Z',
          },
        ]),
    });

    expect(await listedBuckets(board)).toEqual(['marketing', 'help']);
    expect(await buildBucketEntries(board, ORIGIN, 'help')).toEqual([
      { url: `${ORIGIN}/help` },
      { url: `${ORIGIN}/help/categories/applying` },
      {
        url: `${ORIGIN}/help/articles/how-to-apply`,
        lastModified: '2026-11-20T09:30:00.000Z',
      },
    ]);
  });

  it('is empty against an API without the sitemap endpoints', async () => {
    expect(await buildBucketUrls(stubBoard(), ORIGIN, 'help')).toEqual([]);
  });
});

describe('pagination behavior', () => {
  it('enumerates jobs by parallel offsets when the envelope carries count', async () => {
    const offsets: number[] = [];
    const board = stubBoard({
      jobsList: async (q) => {
        const offset = (q?.offset as number) ?? 0;
        offsets.push(offset);
        return envelope([job(`j${offset}`, 'acme')], { count: 250 });
      },
    });
    const urls = await buildBucketUrls(board, ORIGIN, 'jobs-details');
    expect(offsets.sort((a, b) => a - b)).toEqual([0, 100, 200]);
    expect(urls).toHaveLength(3);
  });

  it('does not enumerate offsets past the 10,000 window and warns about the tail', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const offsets: number[] = [];
    const board = stubBoard({
      jobsList: async (q) => {
        const offset = (q?.offset as number) ?? 0;
        offsets.push(offset);
        return envelope([job(`j${offset}`, 'acme')], { count: 10_050 });
      },
    });
    await buildBucketUrls(board, ORIGIN, 'jobs-details');
    expect(Math.max(...offsets)).toBe(9_900);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('exceeds the 10000 offset ceiling'),
    );
  });

  it('falls back to the cursor walk when count is absent, capped at 200 pages with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let cursorCalls = 0;
    const board = stubBoard({
      jobsList: async (q) => {
        if (q?.offset !== undefined) {
          // The offset probe: no `count` → walker falls back to cursors.
          return envelope([job('probe', 'acme')]);
        }
        cursorCalls += 1;
        return envelope([job(`j${cursorCalls}`, 'acme')], {
          hasMore: true,
          nextCursor: `c${cursorCalls}`,
        });
      },
    });
    const urls = await buildBucketUrls(board, ORIGIN, 'jobs-details');
    expect(cursorCalls).toBe(200);
    expect(urls).toHaveLength(200);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('200-page pagination cap'),
    );
  });

  it('does not warn when the walk completes exactly at the page cap', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let cursorCalls = 0;
    const board = stubBoard({
      jobsList: async (q) => {
        if (q?.offset !== undefined) return envelope([job('probe', 'acme')]);
        cursorCalls += 1;
        const done = cursorCalls === 200;
        return envelope([job(`j${cursorCalls}`, 'acme')], {
          hasMore: !done,
          nextCursor: done ? null : `c${cursorCalls}`,
        });
      },
    });
    const urls = await buildBucketUrls(board, ORIGIN, 'jobs-details');
    expect(urls).toHaveLength(200);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('mirror path (board.sitemap)', () => {
  it('lists exactly the buckets the board publishes, in canonical order', async () => {
    const board = stubBoard({
      // Deliberately out of canonical order: the walker must re-order, not
      // echo, so the generated index matches the board's own ordering.
      sitemapIndex: async () => ({
        object: 'board_sitemap',
        buckets: [
          { bucket: 'companies', count: 3 },
          { bucket: 'marketing', count: 6 },
          { bucket: 'jobs-details', count: 750 },
        ],
      }),
    });

    expect(await listedBuckets(board)).toEqual([
      'marketing',
      'jobs-details',
      'companies',
    ]);
  });

  it('drops a bucket the board does not publish, even when the feature is on', async () => {
    const board = stubBoard({
      features: { blog: true },
      sitemapIndex: async () => ({
        object: 'board_sitemap',
        buckets: [{ bucket: 'marketing', count: 6 }],
      }),
    });

    expect(await listedBuckets(board)).toEqual(['marketing']);
  });

  it('prefixes each board-relative path with the caller origin, preserving order', async () => {
    const board = stubBoard({
      sitemapEntries: async (bucket) => {
        expect(bucket).toBe('salaries');
        return envelope([
          { object: 'sitemap_entry', path: '/salaries' },
          { object: 'sitemap_entry', path: '/salaries/titles/chef/london-uk' },
          { object: 'sitemap_entry', path: '/salaries/locations/adelaide' },
        ]);
      },
    });

    const urls = await buildBucketUrls(board, ORIGIN, 'salaries');

    expect(urls).toEqual([
      `${ORIGIN}/salaries`,
      // A cross-axis page — unreachable on the legacy path, which is the
      // whole point of the mirror.
      `${ORIGIN}/salaries/titles/chef/london-uk`,
      `${ORIGIN}/salaries/locations/adelaide`,
    ]);
  });

  it('walks every page of a bucket, echoing the cursor forward', async () => {
    const seenCursors: Array<string | undefined> = [];
    const board = stubBoard({
      sitemapEntries: async (_bucket, query) => {
        seenCursors.push(query?.cursor as string | undefined);
        if (query?.cursor === 'c1') {
          return envelope([{ object: 'sitemap_entry', path: '/b' }]);
        }
        return envelope([{ object: 'sitemap_entry', path: '/a' }], {
          hasMore: true,
          nextCursor: 'c1',
        });
      },
    });

    const urls = await buildBucketUrls(board, ORIGIN, 'jobs-details');

    expect(urls).toEqual([`${ORIGIN}/a`, `${ORIGIN}/b`]);
    expect(seenCursors).toEqual([undefined, 'c1']);
  });

  it('never falls back on a non-404 — a failing mirror must break the build loudly', async () => {
    const board = stubBoard({
      sitemapEntries: async () => {
        throw new BoardApiError({
          status: 500,
          code: 'internal_error',
          message: 'boom',
          raw: null,
        });
      },
    });

    await expect(buildBucketUrls(board, ORIGIN, 'companies')).rejects.toThrow(
      'boom',
    );
  });

  it('propagates a non-404 from the bucket index too', async () => {
    const board = stubBoard({
      sitemapIndex: async () => {
        throw new BoardApiError({
          status: 503,
          code: 'search_unavailable',
          message: 'down',
          raw: null,
        });
      },
    });

    await expect(listedBuckets(board)).rejects.toThrow('down');
  });
});

describe('lastModified carried through the mirror path', () => {
  const FRESH = '2026-08-29T03:15:23.828Z';

  it("keeps each entry's lastModified, and omits the key when the board sends none", async () => {
    const board = stubBoard({
      sitemapEntries: async () =>
        envelope([
          {
            object: 'sitemap_entry',
            path: '/companies/acme/jobs/engineer',
            lastModified: FRESH,
          },
          { object: 'sitemap_entry', path: '/companies/acme/jobs/designer' },
        ]),
    });

    const entries = await buildBucketEntries(board, ORIGIN, 'jobs-details');

    expect(entries).toEqual([
      {
        url: `${ORIGIN}/companies/acme/jobs/engineer`,
        lastModified: FRESH,
      },
      { url: `${ORIGIN}/companies/acme/jobs/designer` },
    ]);
  });

  it('renders a <lastmod> per URL when the entries feed renderUrlset', async () => {
    const board = stubBoard({
      sitemapEntries: async () =>
        envelope([
          { object: 'sitemap_entry', path: '/a', lastModified: FRESH },
          { object: 'sitemap_entry', path: '/b' },
        ]),
    });

    const xml = renderUrlset(
      await buildBucketEntries(board, ORIGIN, 'jobs-details'),
    );

    expect(xml).toContain(
      `<loc>${ORIGIN}/a</loc>\n<lastmod>${FRESH}</lastmod>`,
    );
    expect(xml).toContain(`<loc>${ORIGIN}/b</loc>\n</url>`);
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });

  it("keeps each bucket's lastModified in canonical order, omitting the key when absent", async () => {
    const board = stubBoard({
      sitemapIndex: async () => ({
        object: 'board_sitemap',
        buckets: [
          { bucket: 'companies', count: 3 },
          { bucket: 'marketing', count: 6, lastModified: FRESH },
        ],
      }),
    });

    expect(await listedBucketEntries(board)).toEqual([
      { bucket: 'marketing', lastModified: FRESH },
      { bucket: 'companies' },
    ]);
  });

  it('renders a <lastmod> per index bucket when the buckets feed renderSitemapIndex', async () => {
    const board = stubBoard({
      sitemapIndex: async () => ({
        object: 'board_sitemap',
        buckets: [{ bucket: 'blog', count: 4, lastModified: FRESH }],
      }),
    });

    const listed = await listedBucketEntries(board);
    const xml = renderSitemapIndex(
      listed.map((entry) => ({
        url: `${ORIGIN}/sitemap/${bucketFilename(entry.bucket)}`,
        ...(entry.lastModified === undefined
          ? {}
          : { lastModified: entry.lastModified }),
      })),
    );

    expect(xml).toContain(
      `<loc>${ORIGIN}/sitemap/blog.xml</loc>\n<lastmod>${FRESH}</lastmod>`,
    );
  });

  it('leaves the legacy string[] walkers unchanged (bare URLs, bare bucket names)', async () => {
    const mirror = stubBoard({
      sitemapEntries: async () =>
        envelope([
          { object: 'sitemap_entry', path: '/a', lastModified: FRESH },
          { object: 'sitemap_entry', path: '/b' },
        ]),
      sitemapIndex: async () => ({
        object: 'board_sitemap',
        buckets: [{ bucket: 'marketing', count: 6, lastModified: FRESH }],
      }),
    });

    expect(await buildBucketUrls(mirror, ORIGIN, 'jobs-details')).toEqual([
      `${ORIGIN}/a`,
      `${ORIGIN}/b`,
    ]);
    expect(await listedBuckets(mirror)).toEqual(['marketing']);
  });

  it('yields bare { url } entries on the legacy fallback, which has no per-URL stamp', async () => {
    const entries = await buildBucketEntries(
      stubBoard({ companies: [company('acme', 1)], markets: [] }),
      ORIGIN,
      'companies',
    );

    expect(entries).toEqual([
      { url: `${ORIGIN}/companies` },
      { url: `${ORIGIN}/companies/acme` },
    ]);
  });

  it('propagates a non-404 from the entries walker too', async () => {
    const board = stubBoard({
      sitemapEntries: async () => {
        throw new BoardApiError({
          status: 500,
          code: 'internal_error',
          message: 'boom',
          raw: null,
        });
      },
    });

    await expect(
      buildBucketEntries(board, ORIGIN, 'companies'),
    ).rejects.toThrow('boom');
  });
});

describe('404 fallback to the legacy path', () => {
  it('falls back to the feature-flag bucket list when the API has no sitemap route', async () => {
    // stubBoard's default `sitemap` 404s — i.e. an older API.
    expect(
      await listedBuckets(stubBoard({ features: { blog: false } })),
    ).toEqual(SITEMAP_BUCKETS.filter((b) => b !== 'blog' && b !== 'help'));
  });

  it('falls back to per-family enumeration for a bucket', async () => {
    const urls = await buildBucketUrls(
      stubBoard({ companies: [company('acme', 1)], markets: [] }),
      ORIGIN,
      'companies',
    );

    expect(urls).toEqual([`${ORIGIN}/companies`, `${ORIGIN}/companies/acme`]);
  });

  it('paginates markets on the legacy companies path instead of taking one page', async () => {
    const seenCursors: Array<string | undefined> = [];
    const board = stubBoard({
      companies: [company('acme', 1)],
      marketsList: async (query) => {
        seenCursors.push(query?.cursor as string | undefined);
        if (query?.cursor === 'm1')
          return envelope([{ slug: 'biotech', canonicalSlug: 'biotech' }]);
        return envelope([{ slug: 'robotics', canonicalSlug: 'robotics' }], {
          hasMore: true,
          nextCursor: 'm1',
        });
      },
    });

    const urls = await buildBucketUrls(board, ORIGIN, 'companies');

    expect(urls).toEqual([
      `${ORIGIN}/companies`,
      `${ORIGIN}/companies/acme`,
      `${ORIGIN}/companies/markets/robotics`,
      `${ORIGIN}/companies/markets/biotech`,
    ]);
    expect(seenCursors).toEqual([undefined, 'm1']);
  });
});
