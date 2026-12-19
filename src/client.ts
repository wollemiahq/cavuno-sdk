import { BoardApiError } from './errors';
import { toSearchParams } from './query';
import {
  ACCESS_TOKEN_KEY,
  BOARD_ACCESS_GRANT_KEY,
  isNoStore,
  type Awaitable,
  type CustomStorage,
} from './storage';
import { SDK_VERSION } from './version';

/**
 * The request handed to `onRequest` and `fetch`. `onRequest` may
 * mutate or replace it wholesale (locale headers, URL rewrites);
 * whatever it returns is what gets fetched.
 */
export interface BoardRequest {
  /** Fully built URL, query string included. */
  url: string;
  /** Final RequestInit: method, Headers instance, serialized body, plus passthrough keys (`signal`, `cache`, `next`, `cf`, …). */
  init: RequestInit;
}

export interface Logger {
  debug(message: string): void;
  error(message: string): void;
}

/**
 * Per-call options on every SDK method. Everything besides `body`, `query`,
 * and `timeoutMs` is passed through to `fetch` untouched, so framework caching
 * (`next: { tags }`, `cf: {...}`, `cache:`) rides for free.
 */
export type FetchOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  query?: Record<string, unknown>;
  /** Optional per-request timeout in milliseconds. Overrides `BoardClientOptions.timeoutMs`. */
  timeoutMs?: number;
};

export interface BoardClientOptions {
  baseUrl: string;
  /** Board identifier: `pk_…` key | `boards_…` ID | slug. */
  board: string;
  storage: CustomStorage;
  globalHeaders?: Record<string, string>;
  onRequest?: (req: BoardRequest) => Awaitable<BoardRequest>;
  onResponse?: (res: Response, req: BoardRequest) => Awaitable<void>;
  logger?: Logger;
  /** Optional default timeout in milliseconds for every request made by this client. */
  timeoutMs?: number;
  /**
   * Coalesce identical in-flight `GET` requests within this client instance.
   * Opt-in for per-request SSR clients; do not enable on a module-scoped
   * client shared across concurrent requests in edge runtimes.
   */
  dedupeGet?: boolean;
}

export type ConditionalFetchResult<T> =
  | {
      notModified: true;
      status: 304;
      data: undefined;
      etag: string | null;
      headers: Headers;
    }
  | {
      notModified: false;
      status: number;
      data: T;
      etag: string | null;
      headers: Headers;
    };

function isRawBody(body: unknown): boolean {
  return (
    typeof body === 'string' ||
    body instanceof URLSearchParams ||
    (typeof FormData !== 'undefined' && body instanceof FormData) ||
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    body instanceof ArrayBuffer ||
    (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream)
  );
}

/**
 * Keep logger output useful without copying user data or one-time tokens from
 * query strings into application logs. Query parameter names remain visible
 * for diagnostics; every value is redacted because new sensitive parameters
 * must be safe by default without maintaining a denylist.
 */
export function redactUrlForLog(value: string): string {
  if (!value.includes('?')) return value;
  try {
    const url = new URL(value);
    for (const key of new Set(url.searchParams.keys())) {
      url.searchParams.delete(key);
      url.searchParams.set(key, '[REDACTED]');
    }
    return url.toString();
  } catch {
    return value.replace(/([?&][^=&#]+)=([^&#]*)/g, '$1=[REDACTED]');
  }
}

const PLACEHOLDER_STATUS_TEXT = /^<none>$/i;

function meaningfulStatusText(statusText: string | undefined): string {
  const trimmed = statusText?.trim() ?? '';
  if (!trimmed || PLACEHOLDER_STATUS_TEXT.test(trimmed)) return '';
  return trimmed;
}

function summarizeNonJsonBody(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(trimmed);
  if (titleMatch) {
    const title = titleMatch[1]!.replace(/\s+/g, ' ').trim();
    if (title) return title.slice(0, 120);
  }
  if (/^<(?:!doctype|html|head|body)\b/i.test(trimmed)) return '';
  return trimmed.replace(/\s+/g, ' ').slice(0, 160);
}

function fallbackErrorMessage(res: Response, rawText: string): string {
  const statusText = meaningfulStatusText(res.statusText);
  if (statusText) return statusText;
  const snippet = summarizeNonJsonBody(rawText);
  return snippet ? `HTTP ${res.status}: ${snippet}` : `HTTP ${res.status}`;
}

export class BoardClient {
  readonly storage: CustomStorage;
  private readonly basePath: string;
  private readonly options: BoardClientOptions;
  private readonly globalHeaderEntries: readonly [string, string][];
  private readonly statelessStorage: boolean;
  private inFlightGet: Map<string, Promise<unknown>> | undefined;

  constructor(options: BoardClientOptions) {
    this.options = options;
    this.storage = options.storage;
    this.globalHeaderEntries = options.globalHeaders
      ? Object.entries(options.globalHeaders)
      : [];
    this.statelessStorage = isNoStore(options.storage);
    const baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.basePath = `${baseUrl}/v1/boards/${encodeURIComponent(options.board)}`;
  }

  private async prepareRequest(
    path: string,
    init: FetchOptions,
  ): Promise<{
    method: string;
    req: BoardRequest;
    effectiveTimeoutMs: number | undefined;
  }> {
    const {
      body,
      query,
      headers: callHeaders,
      timeoutMs,
      ...passthrough
    } = init;
    const method = (init.method ?? 'GET').toUpperCase();

    let url = `${this.basePath}${path}`;
    if (query) {
      for (const _ in query) {
        const search = toSearchParams(query).toString();
        if (search) url += `?${search}`;
        break;
      }
    }

    const jsonBody = body !== undefined && !isRawBody(body);
    const serializedBody =
      body === undefined
        ? undefined
        : jsonBody
          ? JSON.stringify(body)
          : (body as BodyInit);

    // Merge order — later set() wins: defaults → globalHeaders → token
    // → per-call. Always via Headers iteration; never object spread
    // (spreading a Headers instance silently yields {}).
    const headers = new Headers();
    headers.set('accept', 'application/json');
    if (jsonBody) headers.set('content-type', 'application/json');
    for (let i = 0; i < this.globalHeaderEntries.length; i += 1) {
      const [key, value] = this.globalHeaderEntries[i]!;
      headers.set(key, value);
    }
    const overrideHeaders = callHeaders
      ? new Headers(callHeaders as HeadersInit)
      : null;
    // Skip storage reads for stateless server clients (`NOSTORE`) and when
    // per-call headers already override them; otherwise read both keys in
    // parallel.
    if (!this.statelessStorage) {
      const [token, grant] = await Promise.all([
        overrideHeaders?.has('authorization')
          ? null
          : this.storage.getItem(ACCESS_TOKEN_KEY),
        overrideHeaders?.has('x-board-access')
          ? null
          : this.storage.getItem(BOARD_ACCESS_GRANT_KEY),
      ]);
      if (token !== null) headers.set('authorization', `Bearer ${token}`);
      // The board-password grant rides as `X-Board-Access` on every read once
      // `password.verify()` has stored it; a per-call header (the SSR pattern)
      // overrides it.
      if (grant !== null) headers.set('x-board-access', grant);
    }
    if (overrideHeaders) {
      overrideHeaders.forEach((value, key) => {
        headers.set(key, value);
      });
    }
    // Preflight-preserving rule: the SDK header rides only on requests
    // that already trigger a CORS preflight (non-GET, or Authorization
    // attached) so bare anonymous GETs stay CORS-simple. Evaluated on
    // the merged result so the per-call SSR authorization pattern
    // counts; never overwrites an explicit value.
    if (
      (method !== 'GET' ||
        headers.has('authorization') ||
        headers.has('x-board-access')) &&
      !headers.has('x-cavuno-sdk')
    ) {
      headers.set('x-cavuno-sdk', `board@${SDK_VERSION}`);
    }

    let req: BoardRequest = {
      url,
      init: { ...passthrough, method, headers, body: serializedBody },
    };
    if (this.options.onRequest) req = await this.options.onRequest(req);

    const effectiveTimeoutMs = timeoutMs ?? this.options.timeoutMs;
    return { method, req, effectiveTimeoutMs };
  }

  private async executeRaw(
    method: string,
    req: BoardRequest,
    effectiveTimeoutMs: number | undefined,
  ): Promise<Response> {
    const logger = this.options.logger;
    const logUrl = logger ? redactUrlForLog(req.url) : '';
    logger?.debug(`${method} ${logUrl}`);

    let res: Response;
    if (
      effectiveTimeoutMs !== undefined &&
      Number.isFinite(effectiveTimeoutMs) &&
      effectiveTimeoutMs > 0
    ) {
      const controller = new AbortController();
      const outerSignal = req.init.signal;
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
              `Request timed out after ${effectiveTimeoutMs}ms`,
            );
            err.name = 'TimeoutError';
            controller.abort(err);
          }, effectiveTimeoutMs);
      try {
        res = await globalThis.fetch(req.url, {
          ...req.init,
          signal: controller.signal,
        });
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        outerSignal?.removeEventListener('abort', onOuterAbort);
      }
    } else {
      res = await globalThis.fetch(req.url, req.init);
    }

    logger?.debug(`${res.status} ${method} ${logUrl}`);

    // The hook gets a clone so it may read the body (the natural use on
    // error statuses) without starving the client's own parse below.
    if (this.options.onResponse)
      await this.options.onResponse(res.clone(), req);

    return res;
  }

  private async toApiError(
    res: Response,
    method: string,
    url: string,
  ): Promise<BoardApiError> {
    let rawText = '';
    try {
      rawText = await res.text();
    } catch {
      rawText = '';
    }
    let parsed: unknown;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = undefined;
      }
    }
    const headerRequestId =
      res.headers.get('x-request-id') ?? res.headers.get('cf-ray') ?? undefined;
    const envelope = (
      parsed as { error?: { code?: unknown; message?: unknown } } | undefined
    )?.error;
    const error =
      envelope &&
      typeof envelope.code === 'string' &&
      typeof envelope.message === 'string'
        ? new BoardApiError({
            status: res.status,
            code: envelope.code,
            message:
              envelope.message.trim() ||
              `${envelope.code} (HTTP ${res.status})`,
            details: (envelope as { details?: unknown }).details,
            requestId:
              (envelope as { requestId?: string }).requestId ?? headerRequestId,
            raw: parsed,
          })
        : new BoardApiError({
            status: res.status,
            code: 'unknown_error',
            message: fallbackErrorMessage(res, rawText),
            requestId: headerRequestId,
            raw: parsed,
          });
    this.options.logger?.error(
      `${error.status} ${error.code} ${method} ${redactUrlForLog(url)}`,
    );
    return error;
  }

  private getDedupeKey(
    method: string,
    req: BoardRequest,
    effectiveTimeoutMs: number | undefined,
  ): string | null {
    const finalMethod = (req.init.method ?? method).toUpperCase();
    if (!this.options.dedupeGet || finalMethod !== 'GET' || req.init.signal) {
      return null;
    }
    const headers =
      req.init.headers instanceof Headers
        ? req.init.headers
        : new Headers(req.init.headers);
    if (
      headers.has('if-none-match') ||
      headers.has('if-modified-since') ||
      headers.has('cache-control') ||
      headers.has('pragma')
    ) {
      return null;
    }
    const pairs: string[] = [];
    headers.forEach((v, k) => {
      pairs.push(`${k}:${v}`);
    });
    pairs.sort();
    return `${req.url}\0${effectiveTimeoutMs ?? ''}\0${pairs.join('\0')}`;
  }

  /**
   * Conditional-GET aware variant of `fetch()`. Handles `304 Not Modified`
   * cleanly without throwing `BoardApiError`, and surfaces the response `ETag`
   * and `headers` for callers using `If-None-Match` / `If-Modified-Since`.
   */
  async fetchConditional<T>(
    path: string,
    init: FetchOptions = {},
  ): Promise<ConditionalFetchResult<T>> {
    const { method, req, effectiveTimeoutMs } = await this.prepareRequest(
      path,
      init,
    );
    const res = await this.executeRaw(method, req, effectiveTimeoutMs);
    const etag = res.headers.get('etag');
    if (res.status === 304) {
      return {
        notModified: true,
        status: 304,
        data: undefined,
        etag,
        headers: res.headers,
      };
    }
    if (res.status === 204) {
      return {
        notModified: false,
        status: 204,
        data: undefined as T,
        etag,
        headers: res.headers,
      };
    }
    if (res.ok) {
      return {
        notModified: false,
        status: res.status,
        data: (await res.json()) as T,
        etag,
        headers: res.headers,
      };
    }
    throw await this.toApiError(res, method, req.url);
  }

  private async executeJson<T>(
    method: string,
    req: BoardRequest,
    effectiveTimeoutMs: number | undefined,
  ): Promise<T> {
    const res = await this.executeRaw(method, req, effectiveTimeoutMs);
    if (res.status === 204) return undefined as T;
    if (res.ok) return (await res.json()) as T;
    throw await this.toApiError(res, method, req.url);
  }

  /**
   * The full request pipeline. Public and first-class: custom endpoints
   * work without an SDK release, and still get the board-identifier
   * base path, default headers, bearer token, and both hooks.
   *
   * @example
   * const stats = await board.client.fetch<MyShape>('/custom/stats');
   */
  async fetch<T>(path: string, init: FetchOptions = {}): Promise<T> {
    const { method, req, effectiveTimeoutMs } = await this.prepareRequest(
      path,
      init,
    );
    const dedupeKey = this.getDedupeKey(method, req, effectiveTimeoutMs);
    if (dedupeKey === null) {
      return this.executeJson<T>(method, req, effectiveTimeoutMs);
    }

    const inFlight = (this.inFlightGet ??= new Map<string, Promise<unknown>>());
    const existing = inFlight.get(dedupeKey);
    if (existing) return existing as Promise<T>;

    const promise = this.executeJson<T>(
      method,
      req,
      effectiveTimeoutMs,
    ).finally(() => {
      if (inFlight.get(dedupeKey) === promise) {
        inFlight.delete(dedupeKey);
      }
    });
    inFlight.set(dedupeKey, promise);
    return promise;
  }
}
