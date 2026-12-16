import { useState } from 'react';

export function useTablePagination(rows, filterKey = '', pageSize = 12) {
  const [selection, setSelection] = useState({ filterKey, page: 1 });
  const count = rows.length;
  const pageCount = Math.max(1, Math.ceil(count / pageSize));
  const page = selection.filterKey === filterKey ? Math.min(selection.page, pageCount) : 1;
  const start = (page - 1) * pageSize;
  const end = Math.min(start + pageSize, count);
  return { count, page, pageCount, start, end, items: rows.slice(start, end), setPage: next => setSelection({ filterKey, page: next }) };
}
