export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export function normalizePage<T>(raw: unknown): Page<T> {
  const source = unwrapPage(raw);
  const record = source && typeof source === 'object' ? (source as Record<string, unknown>) : {};
  const pageable =
    record['pageable'] && typeof record['pageable'] === 'object'
      ? (record['pageable'] as Record<string, unknown>)
      : undefined;
  const content = toArray<T>(record['content'] ?? record['items'] ?? record['data'] ?? record['results'] ?? source);
  const size = toNumber(
    record['size'] ?? record['pageSize'] ?? record['limit'] ?? pageable?.['pageSize'] ?? pageable?.['size'],
    content.length,
  );
  const totalElements = toNumber(
    record['totalElements'] ?? record['total'] ?? record['count'] ?? record['totalItems'],
    content.length,
  );
  const totalPages = toNumber(
    record['totalPages'] ?? record['pages'] ?? record['totalPage'],
    size > 0 ? Math.max(1, Math.ceil(totalElements / size)) : 1,
  );
  const number = toNumber(
    record['number'] ?? record['page'] ?? record['pageNumber'] ?? record['currentPage'] ?? pageable?.['pageNumber'],
    0,
  );

  return {
    content,
    totalElements,
    totalPages: Math.max(1, totalPages),
    size,
    number,
    first: toBoolean(record['first'], number <= 0),
    last: toBoolean(record['last'], totalPages <= 0 || number >= totalPages - 1),
    empty: toBoolean(record['empty'], content.length === 0),
  };
}

function unwrapPage(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const record = raw as Record<string, unknown>;
  if (Array.isArray(record['content']) || Array.isArray(record['items']) || Array.isArray(record['results'])) {
    return record;
  }
  if (record['data'] && typeof record['data'] === 'object' && !Array.isArray(record['data'])) {
    const data = record['data'] as Record<string, unknown>;
    if (Array.isArray(data['content']) || Array.isArray(data['items']) || Array.isArray(data['results'])) {
      return data;
    }
  }
  return record;
}

export async function fetchAllPages<T>(fetcher: (page: number) => Promise<Page<T>>): Promise<T[]> {
  const first = await fetcher(0);
  const items = [...first.content];
  for (let page = 1; page < first.totalPages; page += 1) {
    const next = await fetcher(page);
    items.push(...next.content);
  }
  return items;
}

function toArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function toNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function toBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
