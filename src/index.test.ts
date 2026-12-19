import { afterEach, describe, expect, it, vi } from 'vitest';

import { createBoardClient } from './index';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createBoardClient API origin', () => {
  it('uses the Cavuno production API when baseUrl is omitted', async () => {
    const fetchSpy = vi.fn(async (_input: string) =>
      Response.json({ object: 'board', name: 'Acme jobs' }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const board = createBoardClient({ board: 'pk_acme' });
    await board.context();

    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      'https://api.cavuno.com/v1/boards/pk_acme',
    );
  });

  it('preserves an explicit API origin override', async () => {
    const fetchSpy = vi.fn(async (_input: string) =>
      Response.json({ object: 'board', name: 'Acme jobs' }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const board = createBoardClient({
      baseUrl: 'https://api.staging.cavuno.example',
      board: 'pk_acme',
    });
    await board.context();

    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      'https://api.staging.cavuno.example/v1/boards/pk_acme',
    );
  });

  it('preserves Object.freeze, Object.seal, prototype shadowing, and eager options.board capture', async () => {
    const storageMap = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storageMap.set(k, v);
      },
      removeItem: (k: string) => {
        storageMap.delete(k);
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ authorizeUrl: 'https://sso.example/start' }),
      ),
    );

    const opts = { board: 'pk_first' };
    const frozen = Object.freeze(createBoardClient(opts));
    opts.board = 'pk_second';

    expect(frozen.jobs).toBe(frozen.jobs);
    expect(() => {
      (frozen as { jobs: unknown }).jobs = {};
    }).toThrow(TypeError);

    // Eager options.board capture: SSO binding key must be scoped to pk_first, not pk_second.
    await frozen.auth.getSsoAuthorizationUrl('conn_1', { role: 'candidate' });
    const storedKeys = [...storageMap.keys()];
    expect(storedKeys).toHaveLength(1);
    const secondKeys = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => secondKeys.get(k) ?? null,
      setItem: (k: string, v: string) => {
        secondKeys.set(k, v);
      },
      removeItem: (k: string) => {
        secondKeys.delete(k);
      },
    });
    const second = createBoardClient({ board: 'pk_second' });
    await second.auth.getSsoAuthorizationUrl('conn_1', { role: 'candidate' });
    expect(storedKeys[0]).not.toBe([...secondKeys.keys()][0]);

    // Object.seal: reading & writing existing namespace properties both work.
    const sealed = Object.seal(createBoardClient({ board: 'pk_sealed' }));
    expect(sealed.jobs).toBe(sealed.jobs);
    const sealedFakeJobs = { list: vi.fn() } as unknown as typeof sealed.jobs;
    sealed.jobs = sealedFakeJobs;
    expect(sealed.jobs).toBe(sealedFakeJobs);

    // Prototype delegation: writing on child shadows without mutating base.
    const base = createBoardClient({ board: 'pk_base' });
    const child = Object.create(base) as typeof base;
    const childFakeJobs = { list: vi.fn() } as unknown as typeof base.jobs;
    child.jobs = childFakeJobs;
    expect(child.jobs).toBe(childFakeJobs);
    expect(base.jobs).not.toBe(childFakeJobs);
  });
});
