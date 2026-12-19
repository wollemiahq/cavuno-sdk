/**
 * Serialize a flat query object to URLSearchParams.
 *
 * v1 convention (`01-conventions.md`): flat params only, arrays as
 * repeated keys (`companyId=a&companyId=b`). `null`/`undefined`
 * entries are skipped entirely.
 */
export function toSearchParams(
  query: Record<string, unknown> | undefined,
): URLSearchParams {
  const params = new URLSearchParams();
  if (!query) return params;
  const keys = Object.keys(query);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i]!;
    const value = query[key];
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      params.append(key, value);
    } else if (Array.isArray(value)) {
      for (let j = 0; j < value.length; j += 1) {
        const item = value[j];
        if (item === undefined || item === null) continue;
        params.append(key, typeof item === 'string' ? item : String(item));
      }
    } else {
      params.append(key, String(value));
    }
  }
  return params;
}
