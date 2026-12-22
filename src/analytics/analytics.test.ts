import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_COLLECT_URL,
  DEFAULT_SCRIPT_URL,
  PENDING_TENANT_ID,
  WELL_KNOWN_ANALYTICS_SCRIPT_PATH,
  WELL_KNOWN_COLLECT_PATH,
  analytics,
  install,
  matchAnalyticsWellKnown,
  recordConsent,
  track,
} from './index';

type FakeScript = {
  defer: boolean;
  src: string;
  dataset: Record<string, string>;
  attrs: Record<string, string>;
  setAttribute: (name: string, value: string) => void;
};

describe('@cavuno/board/analytics', () => {
  const fetchMock = vi.fn();
  let scripts: FakeScript[];
  let appended: FakeScript[];

  beforeEach(() => {
    scripts = [];
    appended = [];
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const documentStub = {
      location: {
        hostname: 'jobs.example.com',
        origin: 'https://jobs.example.com',
      },
      createElement(tag: string) {
        if (tag !== 'script') {
          throw new Error(`unexpected tag ${tag}`);
        }
        const el: FakeScript = {
          defer: false,
          src: '',
          dataset: {},
          attrs: {},
          setAttribute(name, value) {
            this.attrs[name] = value;
          },
        };
        scripts.push(el);
        return el;
      },
      head: {
        appendChild(node: FakeScript) {
          appended.push(node);
        },
      },
      getElementsByTagName() {
        return [];
      },
      querySelector() {
        return null;
      },
    };

    Object.defineProperty(globalThis, 'document', {
      value: documentStub,
      configurable: true,
      writable: true,
    });
    Reflect.deleteProperty(globalThis as object, 'CavunoAnalytics');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(globalThis as object, 'document');
    Reflect.deleteProperty(globalThis as object, 'CavunoAnalytics');
  });

  it('exports stable defaults without vendor host strings', () => {
    expect(DEFAULT_COLLECT_URL).toBe(
      'https://cavuno.com/api/analytics/collect',
    );
    expect(DEFAULT_SCRIPT_URL).toBe(
      'https://cavuno.com/js/metrics.js?v=1.7.1-cavuno.2',
    );
    expect(PENDING_TENANT_ID).toBe('boards_pending');
    expect(JSON.stringify(analytics)).not.toMatch(/tinybird/i);
  });

  it('install defaults to central collect so self-host needs no Worker', () => {
    install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });

    expect(appended).toHaveLength(1);
    const script = appended[0]!;
    expect(script.src).toBe(DEFAULT_SCRIPT_URL);
    expect(script.defer).toBe(true);
    expect(script.attrs['data-token']).toBe(
      'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    );
    expect(script.attrs['data-host']).toBe(DEFAULT_COLLECT_URL);
    expect(script.attrs['data-tenant-id']).toBe(PENDING_TENANT_ID);
    expect(script.attrs['data-cavuno-analytics']).toBe('1');
  });

  it('install accepts first-party well-known overrides when handlers exist', () => {
    install({
      publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      scriptUrl: WELL_KNOWN_ANALYTICS_SCRIPT_PATH,
      collectUrl: WELL_KNOWN_COLLECT_PATH,
    });

    expect(appended[0]!.src).toBe(WELL_KNOWN_ANALYTICS_SCRIPT_PATH);
    expect(appended[0]!.attrs['data-host']).toBe(WELL_KNOWN_COLLECT_PATH);
  });

  it('install keeps absolute defaults when options override', () => {
    install({
      publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      scriptUrl: DEFAULT_SCRIPT_URL,
      collectUrl: DEFAULT_COLLECT_URL,
    });

    expect(appended[0]!.src).toBe(DEFAULT_SCRIPT_URL);
    expect(appended[0]!.attrs['data-host']).toBe(DEFAULT_COLLECT_URL);
  });

  it('install uses absolute central defaults when document is missing', () => {
    Reflect.deleteProperty(globalThis as object, 'document');
    install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
    track('job_apply_click', { jobId: 'job_1' });

    expect(appended).toHaveLength(0);
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(DEFAULT_COLLECT_URL);
  });

  it('track POSTs CORS-simple JSON to central collect with body publishable key', () => {
    install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
    track('job_apply_click', { jobId: 'job_1' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(DEFAULT_COLLECT_URL);
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
    expect(headers['Content-Type']).toBe('text/plain;charset=UTF-8');
    expect(JSON.parse(String(init.body))).toEqual({
      publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      action: 'job_apply_click',
      payload: { jobId: 'job_1' },
    });
  });

  describe('session id', () => {
    const setCookie = (value: string) => {
      (globalThis as { document: { cookie?: string } }).document.cookie = value;
    };
    const lastBody = () => {
      const [, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
      return JSON.parse(String(init.body)) as Record<string, unknown>;
    };

    it('track sends the session-id cookie value as sessionId', () => {
      setCookie('theme=dark; session-id=abc-123; other=1');
      install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
      track('job_apply_click', { job_id: 'job_1' });

      expect(lastBody()).toEqual({
        publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        action: 'job_apply_click',
        payload: { job_id: 'job_1' },
        sessionId: 'abc-123',
      });
    });

    it('CavunoAnalytics.trackEvent sends the session id verbatim', () => {
      // Same raw value the hosted script stamps on its own events.
      setCookie('session-id=%22raw%22');
      install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
      const g = globalThis as {
        CavunoAnalytics?: {
          trackEvent: (a: string, p?: Record<string, unknown>) => void;
        };
      };
      g.CavunoAnalytics!.trackEvent('job_apply_click', { job_id: 'job_1' });

      expect(lastBody().sessionId).toBe('%22raw%22');
    });

    it('reads the cookie at send time, not at install time', () => {
      install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
      setCookie('session-id=later');
      track('job_apply_click', { job_id: 'job_1' });

      expect(lastBody().sessionId).toBe('later');
    });

    it('omits sessionId when there is no session-id cookie', () => {
      setCookie('my-session-id=nope; session-idx=nope');
      install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
      track('job_apply_click', { job_id: 'job_1' });

      expect(lastBody()).not.toHaveProperty('sessionId');
    });

    it('omits sessionId and sets no cookie when document is missing', () => {
      Reflect.deleteProperty(globalThis as object, 'document');
      install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
      track('job_apply_click', { job_id: 'job_1' });

      expect(lastBody()).not.toHaveProperty('sessionId');
    });

    it('does not mint a session-id cookie', () => {
      install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
      track('job_apply_click', { job_id: 'job_1' });

      expect(
        (globalThis as { document: { cookie?: string } }).document.cookie,
      ).toBeUndefined();
      expect(lastBody()).not.toHaveProperty('sessionId');
    });
  });

  it('rejects non-publishable keys', () => {
    expect(() => install({ publishableKey: 'sk_secret' })).toThrow(
      /publishable key/,
    );
  });

  it('exposes CavunoAnalytics.trackEvent after install', () => {
    install({ publishableKey: 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
    const g = globalThis as {
      CavunoAnalytics?: {
        trackEvent: (a: string, p?: Record<string, unknown>) => void;
      };
    };
    expect(typeof g.CavunoAnalytics?.trackEvent).toBe('function');
    g.CavunoAnalytics!.trackEvent('page_hit', { pathname: '/' });
    expect(fetchMock).toHaveBeenCalled();
  });

  describe('recordConsent', () => {
    const PK = 'pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const CONSENT_ID = '3F2B8C1E-9A4D-4E6B-8C2F-1D5E7A9B0C3D';

    it('posts a consent record to central collect without install', () => {
      recordConsent({
        publishableKey: PK,
        consentId: CONSENT_ID,
        choice: 'denied',
        bannerVersion: ' 2026-10-01 ',
      });

      expect(scripts).toHaveLength(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(DEFAULT_COLLECT_URL);
      expect(init.method).toBe('POST');
      expect(init.keepalive).toBe(true);
      expect(init.credentials).toBe('omit');
      expect(init.headers).toEqual({
        'Content-Type': 'text/plain;charset=UTF-8',
      });
      expect(JSON.parse(init.body as string)).toEqual({
        publishableKey: PK,
        action: 'consent',
        payload: {
          consent_id: CONSENT_ID.toLowerCase(),
          choice: 'denied',
          banner_version: '2026-10-01',
        },
      });
    });

    it('honours a custom collect URL and is exposed on analytics', () => {
      analytics.recordConsent({
        publishableKey: PK,
        consentId: CONSENT_ID,
        choice: 'withdrawn',
        bannerVersion: 'v2',
        collectUrl: `${WELL_KNOWN_COLLECT_PATH}/`,
      });

      const [url] = fetchMock.mock.calls[0] as [string];
      expect(url).toBe(WELL_KNOWN_COLLECT_PATH);
    });

    it('sends no session id even after install', () => {
      install({ publishableKey: PK });
      fetchMock.mockClear();

      recordConsent({
        publishableKey: PK,
        consentId: CONSENT_ID,
        choice: 'accepted',
        bannerVersion: 'v1',
      });

      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(init.body as string).not.toMatch(/session/i);
    });

    it('swallows network failures', async () => {
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      expect(() =>
        recordConsent({
          publishableKey: PK,
          consentId: CONSENT_ID,
          choice: 'accepted',
          bannerVersion: 'v1',
        }),
      ).not.toThrow();
      await Promise.resolve();
    });

    it.each([
      ['a non-publishable key', { publishableKey: 'sk_live_x' }],
      ['a non-UUID consent id', { consentId: 'abc' }],
      ['an unknown choice', { choice: 'maybe' }],
      ['an empty banner version', { bannerVersion: '  ' }],
      [
        'a banner version over 128 characters',
        { bannerVersion: 'v'.repeat(129) },
      ],
    ])('throws on %s and sends nothing', (_label, override) => {
      expect(() =>
        recordConsent({
          publishableKey: PK,
          consentId: CONSENT_ID,
          choice: 'accepted',
          bannerVersion: 'v1',
          ...(override as object),
        } as Parameters<typeof recordConsent>[0]),
      ).toThrow();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});

describe('matchAnalyticsWellKnown', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('proxies and caches GET/HEAD analytics.js when upstream serves JavaScript', async () => {
    const cachePut = vi.fn().mockResolvedValue(undefined);
    const cacheMatch = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('caches', { default: { match: cacheMatch, put: cachePut } });
    fetchMock.mockResolvedValueOnce(
      new Response('console.log("analytics");', {
        status: 200,
        headers: {
          'Content-Type': 'text/javascript; charset=utf-8',
          ETag: '"v1"',
        },
      }),
    );

    const response = await matchAnalyticsWellKnown(
      new Request('https://board.example/.well-known/cavuno/analytics.js'),
    );
    expect(response).not.toBeNull();
    expect(response!.status).toBe(200);
    expect(await response!.text()).toBe('console.log("analytics");');
    expect(response!.headers.get('Content-Type')).toBe(
      'text/javascript; charset=utf-8',
    );
    expect(response!.headers.get('Cache-Control')).toBe(
      'public, max-age=3600, stale-while-revalidate=86400',
    );
    expect(response!.headers.get('ETag')).toBe('"v1"');
    expect(cachePut).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledOnce();

    // Cache hit serves immediately without fetching upstream.
    cacheMatch.mockResolvedValueOnce(
      new Response('console.log("cached");', {
        status: 200,
        headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
      }),
    );
    const hit = await matchAnalyticsWellKnown(
      new Request('https://board.example/.well-known/cavuno/analytics.js', {
        method: 'HEAD',
      }),
    );
    expect(hit!.status).toBe(200);
    expect(await hit!.text()).toBe('');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('falls back to 302 redirect when upstream analytics.js fails or returns non-JS', async () => {
    const nonJs = await matchAnalyticsWellKnown(
      new Request('https://board.example/.well-known/cavuno/analytics.js'),
    );
    expect(nonJs).not.toBeNull();
    expect(nonJs!.status).toBe(302);
    expect(nonJs!.headers.get('Location')).toBe(DEFAULT_SCRIPT_URL);

    fetchMock.mockRejectedValueOnce(new Error('network down'));
    const failed = await matchAnalyticsWellKnown(
      new Request('https://board.example/.well-known/cavuno/analytics.js'),
    );
    expect(failed!.status).toBe(302);
    expect(failed!.headers.get('Location')).toBe(DEFAULT_SCRIPT_URL);

    // Synchronous cache.put throw still serves the 200 script instead of 302.
    vi.stubGlobal('caches', {
      default: {
        match: vi.fn().mockResolvedValue(undefined),
        put: vi.fn(() => {
          throw new Error('cache put unavailable');
        }),
      },
    });
    fetchMock.mockResolvedValueOnce(
      new Response('console.log("ok");', {
        status: 200,
        headers: { 'Content-Type': 'application/x-javascript' },
      }),
    );
    const res = await matchAnalyticsWellKnown(
      new Request('https://board.example/.well-known/cavuno/analytics.js'),
    );
    expect(res!.status).toBe(200);
    expect(await res!.text()).toBe('console.log("ok");');
  });

  it('returns null for unrelated well-known paths', async () => {
    const response = await matchAnalyticsWellKnown(
      new Request(
        'https://board.example/.well-known/cf-custom-hostname-challenge/x',
      ),
    );
    expect(response).toBeNull();
  });

  it('answers OPTIONS collect with CORS', async () => {
    const response = await matchAnalyticsWellKnown(
      new Request('https://board.example/.well-known/cavuno/collect', {
        method: 'OPTIONS',
      }),
    );
    expect(response).not.toBeNull();
    expect(response!.status).toBe(204);
    expect(response!.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response!.headers.get('Access-Control-Allow-Methods')).toContain(
      'POST',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['/collect', '/collect/v0/events'])(
    'caps anonymous %s streams even without a truthful Content-Length',
    async (path) => {
      for (const contentLength of [undefined, '1']) {
        const cancel = vi.fn();
        let reads = 0;
        const body = new ReadableStream<Uint8Array>(
          {
            pull(controller) {
              reads++;
              if (reads === 4) {
                controller.close();
                return;
              }
              controller.enqueue(new Uint8Array(32 * 1024 + 1));
            },
            cancel,
          },
          { highWaterMark: 0 },
        );
        const response = await matchAnalyticsWellKnown(
          new Request('https://board.example/.well-known/cavuno' + path, {
            method: 'POST',
            headers: contentLength ? { 'Content-Length': contentLength } : {},
            body,
            duplex: 'half',
          } as RequestInit),
        );
        expect(response?.status).toBe(413);
        expect(response?.headers.get('Access-Control-Allow-Origin')).toBe('*');
        expect(cancel).toHaveBeenCalledOnce();
        expect(reads).toBe(2);
        expect(fetchMock).not.toHaveBeenCalled();
      }
    },
  );

  it('refuses a declared oversized body without reading it', async () => {
    const pull = vi.fn(
      (controller: ReadableStreamDefaultController<Uint8Array>) =>
        controller.close(),
    );
    const cancel = vi.fn();
    const response = await matchAnalyticsWellKnown(
      new Request('https://board.example/.well-known/cavuno/collect', {
        method: 'POST',
        headers: { 'Content-Length': String(64 * 1024 + 1) },
        body: new ReadableStream({ pull, cancel }, { highWaterMark: 0 }),
        duplex: 'half',
      } as RequestInit),
    );
    expect(response?.status).toBe(413);
    expect(pull).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['/collect', '/collect/v0/events'])(
    'forwards %s bytes unchanged at the 64 KiB limit',
    async (path) => {
      const bytes = new Uint8Array(64 * 1024).fill(0x61);
      const response = await matchAnalyticsWellKnown(
        new Request('https://board.example/.well-known/cavuno' + path, {
          method: 'POST',
          body: bytes,
        }),
      );
      expect(response?.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledOnce();
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(
        new Uint8Array(await new Response(init.body).arrayBuffer()),
      ).toEqual(bytes);
    },
  );

  it('proxies POST collect to the central collect URL', async () => {
    const response = await matchAnalyticsWellKnown(
      new Request('https://board.example/.well-known/cavuno/collect', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'job_apply_click' }),
      }),
    );
    expect(response).not.toBeNull();
    expect(response!.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(DEFAULT_COLLECT_URL);
    expect(init.method).toBe('POST');
    expect((init.headers as Headers).get('Authorization')).toBe(
      'Bearer pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    );
    expect(response!.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('keeps the ?token= query when proxying collect/v0/events', async () => {
    await matchAnalyticsWellKnown(
      new Request(
        'https://board.example/.well-known/cavuno/collect/v0/events?name=analytics_events&token=pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        { method: 'POST', body: '{"action":"page_hit"}\n' },
      ),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(
      `${DEFAULT_COLLECT_URL}/v0/events?name=analytics_events&token=pk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`,
    );
  });

  it('proxies POST collect/v0/events to the central events URL', async () => {
    await matchAnalyticsWellKnown(
      new Request(
        'https://board.example/.well-known/cavuno/collect/v0/events',
        {
          method: 'POST',
          body: '{"action":"page_hit"}\n',
        },
      ),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(`${DEFAULT_COLLECT_URL}/v0/events`);
  });
});
