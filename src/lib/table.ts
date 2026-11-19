/**
 * URL-driven table state (sorting, paging, search). Keeping it in the query
 * string means every table view is shareable, bookmarkable and server-rendered.
 *
 *   ?q=iphone&sort=price&dir=desc&page=2&pageSize=50
 */
export type SortDir = "asc" | "desc";
export type RawSearchParams = Record<string, string | string[] | undefined>;

export const PAGE_SIZES = [10, 20, 50, 100] as const;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export interface TableQuery<O> {
  page: number;
  pageSize: number;
  q: string | undefined;
  sort: string | null;
  dir: SortDir;
  /** Prisma orderBy for the active sort, or undefined to use the service default. */
  orderBy: O | undefined;
}

/**
 * @param sortable whitelist of sortable columns -> Prisma orderBy builder.
 *                 Unknown `sort` values are ignored, so the URL can never inject arbitrary ordering.
 */
export function parseTableQuery<O>(
  sp: RawSearchParams,
  { sortable = {}, defaultPageSize = 20 }: { sortable?: Record<string, (dir: SortDir) => O>; defaultPageSize?: number } = {},
): TableQuery<O> {
  const size = Number(first(sp.pageSize));
  const sortKey = first(sp.sort);
  const sort = sortKey && Object.hasOwn(sortable, sortKey) ? sortKey : null;
  const dir: SortDir = first(sp.dir) === "desc" ? "desc" : "asc";
  const q = first(sp.q)?.trim().slice(0, 100) || undefined;
  return {
    page: Math.max(1, Math.floor(Number(first(sp.page))) || 1),
    pageSize: (PAGE_SIZES as readonly number[]).includes(size) ? size : defaultPageSize,
    q,
    sort,
    dir,
    orderBy: sort ? sortable[sort](dir) : undefined,
  };
}

/** Returns `basePath?…` with the given params changed (null removes a param). */
export function tableHref(basePath: string, sp: RawSearchParams, changes: Record<string, string | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (v === undefined || k in changes) continue;
    for (const item of Array.isArray(v) ? v : [v]) qs.append(k, item);
  }
  for (const [k, v] of Object.entries(changes)) if (v !== null) qs.set(k, v);
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

/** Serialises rows to CSV. Guards against spreadsheet formula injection. */
export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const cell = (value: string | number | null | undefined) => {
    let s = value === null || value === undefined ? "" : String(value);
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
