import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as challanService from '../services/challan.service';
import { Challan } from '../types';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { IconChallan, IconEye, IconPlus } from '../components/icons';
import { formatCurrency, formatDate } from '../utils/format';

const STATUSES = ['DRAFT', 'CONFIRMED', 'CANCELLED'];

export function ChallansPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [challans, setChallans] = useState<Challan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const pageSize = 10;

  const canWrite = user?.role === 'ADMIN' || user?.role === 'SALES';

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await challanService.listChallans({ page, pageSize, search, status });
      setChallans(res.data);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch {
      setError('Could not load challans.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    load();
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">Sales Challans</h1>
          <p className="page-header__subtitle">Manage your sales challans.</p>
        </div>
        <div className="page-header__actions">
          {canWrite && (
            <button className="btn btn-accent" onClick={() => navigate('/challans/new')}>
              <IconPlus /> Create Challan
            </button>
          )}
        </div>
      </div>

      <div className="surface surface-pad">
        <form className="filters-bar" onSubmit={handleSearchSubmit} style={{ marginBottom: 16 }}>
          <input
            className="input search-input"
            placeholder="Search by challan number or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All Status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button className="btn btn-secondary" type="submit">
            Search
          </button>
        </form>

        {loading && <PageLoader />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && challans.length === 0 && (
          <EmptyState icon={<IconChallan />} title="No challans found" description="Create your first sales challan to get started." />
        )}

        {!loading && !error && challans.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Challan No.</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Total Qty.</th>
                    <th>Total Amount</th>
                    <th>Created By</th>
                    <th>Date</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {challans.map((c) => (
                    <tr key={c.id}>
                      <td className="cell-primary">{c.challanNo}</td>
                      <td>{c.customer?.businessName}</td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td>{c.totalQty}</td>
                      <td>{formatCurrency(c.totalAmount)}</td>
                      <td className="cell-muted">{c.createdBy?.name}</td>
                      <td className="cell-muted">{formatDate(c.createdAt)}</td>
                      <td>
                        <div className="row-actions">
                          <Link className="btn-icon" to={`/challans/${c.id}`} aria-label="View challan">
                            <IconEye />
                          </Link>
                        </div>
                      </td>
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
