/**
 * Canonicalize a board-language tag so common operator typos
 * (`ja_JP` → `ja-JP`) never drop every formatter into an English-arranged
 * fallback at once.
 *
 * Underscores are rewritten to hyphens before `Intl.getCanonicalLocales`
 * (which rejects `_`). Structure alone is not enough: tags like `xx`,
 * `qqq`, and `und` are well-formed BCP-47 but have no CLDR data — every
 * downstream `Intl` constructor would silently fall back to the *host*
 * default (Worker ≠ Node ≠ browser). We require at least one supported
 * locale via `Intl.NumberFormat.supportedLocalesOf`.
 *
 * Returns `null` when the tag is not a valid *and supported* locale —
 * callers should prefer `null` display over inventing English (or the
 * host default).
 */
const LOCALE_CACHE_MAX = 128;
const localeCache = new Map<string, string | null>();

export function normalizeLocale(language: string): string | null {
  const trimmed = language.trim();
  if (!trimmed) return null;
  const cached = localeCache.get(trimmed);
  if (cached !== undefined) return cached;
  let result: string | null = null;
  try {
    const candidate = trimmed.replace(/_/g, '-');
    const [canonical] = Intl.getCanonicalLocales(candidate);
    if (canonical) {
      // supportedLocalesOf separates "well-formed" from "has locale data".
      // Prefer its resolved tag when present (handles grandfathered → modern).
      const [supported] = Intl.NumberFormat.supportedLocalesOf([canonical]);
      result = supported ?? null;
    }
  } catch {
    result = null;
  }
  if (localeCache.size >= LOCALE_CACHE_MAX) localeCache.clear();
  localeCache.set(trimmed, result);
  return result;
}
