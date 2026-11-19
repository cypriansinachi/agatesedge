/** Helpers for reading `searchParams` in admin list pages. */

export type SearchParams = Record<string, string | string[] | undefined>;

/** First value of a query param, trimmed; empty strings become undefined. */
export function getParam(sp: SearchParams, key: string): string | undefined {
  const raw = sp[key];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value ? value : undefined;
}

/** `?page=` as a positive integer (defaults to 1). */
export function getPage(sp: SearchParams): number {
  const n = Number(getParam(sp, "page"));
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** A query param constrained to a set of allowed values (e.g. a Prisma enum). */
export function getEnumParam<T extends string>(sp: SearchParams, key: string, values: readonly T[]): T | undefined {
  const value = getParam(sp, key);
  return value && (values as readonly string[]).includes(value) ? (value as T) : undefined;
}

/** Builds `path?query` from a record, skipping empty values. */
export function buildHref(path: string, params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}
