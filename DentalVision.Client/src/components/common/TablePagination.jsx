import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

export default function TablePagination({ pagination, label }) {
  const { start, end, count, page, pageCount, setPage } = pagination;
  return (
    <div className="table-pagination">
      <span role="status">Showing {count ? (start + 1) + '–' + end : '0'} of {count} {label}</span>
      {pageCount > 1 && (
        <nav aria-label={label + ' pages'}>
          <button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Previous page" title="Previous page"
            onClick={() => setPage(page - 1)} disabled={page === 1}><FiChevronLeft aria-hidden="true" /></button>
          <span>Page {page} of {pageCount}</span>
          <button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Next page" title="Next page"
            onClick={() => setPage(page + 1)} disabled={page === pageCount}><FiChevronRight aria-hidden="true" /></button>
        </nav>
      )}
    </div>
  );
}
