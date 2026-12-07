import { useEffect, useMemo, useState } from 'react';

export function usePaged<T>(items: T[] | null | undefined, pageSize = 20) {
  const [page, setPage] = useState(1);
  const total = items?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);
  const slice = useMemo(() => (items ?? []).slice((page - 1) * pageSize, page * pageSize), [items, page, pageSize]);
  return { slice, page, pages, total, setPage, pageSize };
}

export function Pagination({ page, pages, total, pageSize, setPage }: { page: number; pages: number; total: number; pageSize: number; setPage: (p: number) => void }) {
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const nums = [...new Set([1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  return (
    <div className="pagination">
      <span className="muted">
        {from}–{to} з {total}
      </span>
      <div className="row">
        <button className="btn btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
          ←
        </button>
        {nums.map((n, i) => (
          <span key={n} className="row" style={{ gap: 4 }}>
            {i > 0 && n - nums[i - 1] > 1 && <span className="muted">…</span>}
            <button className={`btn btn-sm ${n === page ? 'btn-primary' : ''}`} onClick={() => setPage(n)}>
              {n}
            </button>
          </span>
        ))}
        <button className="btn btn-sm" disabled={page === pages} onClick={() => setPage(page + 1)}>
          →
        </button>
      </div>
    </div>
  );
}
