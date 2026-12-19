/**
 * Optional first-party well-known handlers for board origin Workers.
 * Central collect remains the default when these paths are not mounted.
 */

import {
  DEFAULT_COLLECT_URL,
  DEFAULT_SCRIPT_URL,
  WELL_KNOWN_ANALYTICS_SCRIPT_PATH,
  WELL_KNOWN_COLLECT_PATH,
} from './defaults';

export {
  WELL_KNOWN_ANALYTICS_SCRIPT_PATH,
  WELL_KNOWN_COLLECT_PATH,
} from './defaults';

export const WELL_KNOWN_COLLECT_EVENTS_PATH =
  '/.well-known/cavuno/collect/v0/events';

const PROXY_COLLECT_TIMEOUT_MS = 10_000;
const ANALYTICS_SCRIPT_TIMEOUT_MS = 5_000;
const ANALYTICS_SCRIPT_CONTENT_TYPE = 'text/javascript; charset=utf-8';
const ANALYTICS_SCRIPT_CACHE_CONTROL =
  'public, max-age=3600, stale-while-revalidate=86400';
const JAVASCRIPT_CONTENT_TYPE =
  /^\s*(?:text|application)\/(?:x-)?(?:java|ecma)script\b/i;

export interface AnalyticsWellKnownExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

type DefaultCacheStorage = CacheStorage & { readonly default?: Cache };

function defaultScriptCache(): Cache | undefined {
  try {
    return (globalThis as { caches?: DefaultCacheStorage }).caches?.default;
  } catch {
    return undefined;
  }
}

async function serveAnalyticsScript(
  request: Request,
  ctx?: AnalyticsWellKnownExecutionContext,
): Promise<Response> {
  const cacheKey = new Request(DEFAULT_SCRIPT_URL, { method: 'GET' });
  const cache = defaultScriptCache();

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        if (request.method === 'HEAD') {
          void hit.body?.cancel().catch(() => undefined);
          return new Response(null, {
            status: hit.status,
            headers: hit.headers,
          });
        }
        return hit;
      }
    } catch {
      // Cache outage falls through to upstream fetch.
    }
  }

  const controller = new AbortController();
  const outerSignal = request.signal;
  const onOuterAbort = () => {
    controller.abort(outerSignal?.reason);
  };
  if (outerSignal?.aborted) {
    onOuterAbort();
  } else {
    outerSignal?.addEventListener('abort', onOuterAbort, { once: true });
  }
  const timer = outerSignal?.aborted
    ? undefined
    : setTimeout(() => {
        const err = new Error(
          `Analytics script fetch timed out after ${ANALYTICS_SCRIPT_TIMEOUT_MS}ms`,
        );
        err.name = 'TimeoutError';
        controller.abort(err);
      }, ANALYTICS_SCRIPT_TIMEOUT_MS);

  try {
    const upstream = await fetch(DEFAULT_SCRIPT_URL, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    const contentType = upstream.headers.get('Content-Type') ?? '';
    if (upstream.status !== 200 || !JAVASCRIPT_CONTENT_TYPE.test(contentType)) {
      await upstream.body?.cancel().catch(() => undefined);
      return Response.redirect(DEFAULT_SCRIPT_URL, 302);
    }

    const headers = new Headers();
    headers.set('Content-Type', ANALYTICS_SCRIPT_CONTENT_TYPE);
    headers.set('Cache-Control', ANALYTICS_SCRIPT_CACHE_CONTROL);
    headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
    headers.set('X-Content-Type-Options', 'nosniff');
    for (const name of ['ETag', 'Last-Modified']) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }

    const script = new Response(upstream.body, { status: 200, headers });
    if (request.method === 'HEAD') {
      if (cache) {
        try {
          const write = cache.put(cacheKey, script).catch(() => undefined);
          if (ctx) ctx.waitUntil(write);
          else await write;
        } catch {
          await script.body?.cancel().catch(() => undefined);
        }
      } else {
        await script.body?.cancel().catch(() => undefined);
      }
      return new Response(null, { status: 200, headers });
    }

    if (cache) {
      try {
        const write = cache
          .put(cacheKey, script.clone())
          .catch(() => undefined);
        if (ctx) ctx.waitUntil(write);
        else await write;
      } catch {
        // Cache write failure must never discard an already-fetched script.
      }
    }
    return script;
  } catch {
    return Response.redirect(DEFAULT_SCRIPT_URL, 302);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    outerSignal?.removeEventListener('abort', onOuterAbort);
  }
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept',
  'Access-Control-Max-Age': '86400',
  'Cross-Origin-Resource-Policy': 'cross-origin',
};
const CORS_HEADER_ENTRIES = Object.entries(CORS_HEADERS);

function stripTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/')
    ? pathname.slice(0, -1)
    : pathname;
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (let i = 0; i < CORS_HEADER_ENTRIES.length; i += 1) {
    const [key, value] = CORS_HEADER_ENTRIES[i]!;
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function corsPreflight(): Response {
  return withCors(new Response(null, { status: 204 }));
}

// Match the central collector's 64 KiB payload cap, including keepalive batches.
const COLLECT_BODY_MAX_BYTES = 64 * 1024;

async function readCollectBody(
  request: Request,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get('Content-Length')) > COLLECT_BODY_MAX_BYTES) {
    await request.body?.cancel().catch(() => {});
    return null;
  }
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > COLLECT_BODY_MAX_BYTES) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function proxyCollect(
  request: Request,
  targetUrl: string,
  search: string,
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return corsPreflight();
  }
  if (request.method !== 'POST') {
    return withCors(new Response(null, { status: 405 }));
  }

  const headers = new Headers();
  const authorization = request.headers.get('Authorization');
  const contentType = request.headers.get('Content-Type');
  const accept = request.headers.get('Accept');
  if (authorization) headers.set('Authorization', authorization);
  if (contentType) headers.set('Content-Type', contentType);
  if (accept) headers.set('Accept', accept);

  // Carry the query string through: the metrics script sends its publishable
  // key as `?token=pk_…` and sets no Authorization header, so dropping the
  // query makes collect reject every page view.
  const upstreamUrl = search ? `${targetUrl}${search}` : targetUrl;

  const body = await readCollectBody(request);
  if (body === null) {
    return withCors(new Response(null, { status: 413 }));
  }

  const controller = new AbortController();
  const outerSignal = request.signal;
  const onOuterAbort = () => {
    controller.abort(outerSignal?.reason);
  };
  if (outerSignal?.aborted) {
    onOuterAbort();
  } else {
    outerSignal?.addEventListener('abort', onOuterAbort, { once: true });
  }
  const timer = outerSignal?.aborted
    ? undefined
    : setTimeout(() => {
        const err = new Error(
          `Analytics collect proxy timed out after ${PROXY_COLLECT_TIMEOUT_MS}ms`,
        );
        err.name = 'TimeoutError';
        controller.abort(err);
      }, PROXY_COLLECT_TIMEOUT_MS);

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
    });
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    outerSignal?.removeEventListener('abort', onOuterAbort);
  }

  return withCors(
    new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type':
          upstream.headers.get('Content-Type') ?? 'application/json',
      },
    }),
  );
}

/**
 * Handle `/.well-known/cavuno/{analytics.js,collect}` when mounted on a Worker.
 * Returns null for every other path so the host can fall through.
 */
export async function matchAnalyticsWellKnown(
  request: Request,
  ctx?: AnalyticsWellKnownExecutionContext,
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = stripTrailingSlash(url.pathname);

  if (path === WELL_KNOWN_ANALYTICS_SCRIPT_PATH) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405 });
    }
    return serveAnalyticsScript(request, ctx);
  }

  if (path === WELL_KNOWN_COLLECT_PATH) {
    return proxyCollect(request, DEFAULT_COLLECT_URL, url.search);
  }

  if (path === WELL_KNOWN_COLLECT_EVENTS_PATH) {
    return proxyCollect(
      request,
      `${DEFAULT_COLLECT_URL}/v0/events`,
      url.search,
    );
  }

  return null;
}
