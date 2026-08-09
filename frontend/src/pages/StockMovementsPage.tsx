import { FormEvent, useEffect, useState } from 'react';
import * as productService from '../services/product.service';
import { StockMovement } from '../types';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { IconStock } from '../components/icons';
import { formatDateTime } from '../utils/format';

export function StockMovementsPage() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const pageSize = 15;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await productService.listStockMovements({
        page,
        pageSize,
        type: type || undefined,
        from: from ? new Date(from).toISOString() : undefined,
        to: to ? new Date(to).toISOString() : undefined,
      });
      setMovements(res.data);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch {
      setError('Could not load stock movements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, type]);

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    load();
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">Stock Movements</h1>
          <p className="page-header__subtitle">Track all stock in and out movements.</p>
        </div>
      </div>

      <div className="surface surface-pad">
        <form className="filters-bar" onSubmit={handleFilterSubmit} style={{ marginBottom: 16 }}>
          <select className="select" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
            <option value="">All Types</option>
            <option value="IN">IN</option>
            <option value="OUT">OUT</option>
          </select>
          <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          <button className="btn btn-secondary" type="submit">
            Apply
          </button>
        </form>

        {loading && <PageLoader />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && movements.length === 0 && (
          <EmptyState icon={<IconStock />} title="No stock movements found" description="Movements will appear here as stock is added or removed." />
        )}

        {!loading && !error && movements.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>Product</th>
                    <th>Type</th>
                    <th>Quantity</th>
                    <th>Reason</th>
                    <th>Created By</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="cell-muted">{formatDateTime(m.createdAt)}</td>
                      <td className="cell-primary">
                        {m.product?.name} <span className="cell-muted">({m.product?.sku})</span>
                      </td>
                      <td>
                        <StatusBadge status={m.type} />
                      </td>
                      <td>{m.quantity}</td>
                      <td className="cell-muted">{m.reason}</td>
                      <td className="cell-muted">{m.createdBy?.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </>
        )}
      </div>
    </>
  );
}
