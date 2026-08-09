import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as dashboardService from '../services/dashboard.service';
import { DashboardSummary } from '../types';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui/Spinner';
import { ErrorState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';
import { IconBox, IconCustomers, IconRupee, IconWarning } from '../components/icons';

export function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardService.getDashboardSummary();
      setSummary(res.data);
    } catch {
      setError('Could not load dashboard data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <PageLoader />;
  if (error || !summary) return <ErrorState message={error ?? 'No data'} onRetry={load} />;

  const { totals } = summary;
  const greetingHour = new Date().getHours();
  const greeting = greetingHour < 12 ? 'Good morning' : greetingHour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">
            {greeting}, {user?.name.split(' ')[0]}
          </h1>
          <p className="page-header__subtitle">Here's what's happening across your business today.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <div className="stat-tile__icon">
            <IconCustomers />
          </div>
          <div className="stat-tile__value">{totals.totalCustomers}</div>
          <div className="stat-tile__label">Total customers</div>
          <div className="stat-tile__delta up">{totals.activeCustomers} active</div>
        </div>

        <div className="stat-tile">
          <div className="stat-tile__icon">
            <IconBox />
          </div>
          <div className="stat-tile__value">{totals.totalProducts}</div>
          <div className="stat-tile__label">Active products</div>
          <div className={`stat-tile__delta ${totals.lowStockCount > 0 ? 'down' : 'up'}`}>
            {totals.lowStockCount} low stock
          </div>
        </div>

        <div className="stat-tile">
          <div className="stat-tile__icon">
            <IconRupee />
          </div>
          <div className="stat-tile__value">{formatCurrency(totals.totalStockValue)}</div>
          <div className="stat-tile__label">Total stock value</div>
        </div>

        <div className="stat-tile">
          <div className="stat-tile__icon">
            <IconWarning />
          </div>
          <div className="stat-tile__value">{totals.draftChallans}</div>
          <div className="stat-tile__label">Draft challans</div>
        </div>

        <div className="stat-tile">
          <div className="stat-tile__icon">
            <IconRupee />
          </div>
          <div className="stat-tile__value">{formatCurrency(totals.todaysSales)}</div>
          <div className="stat-tile__label">Today's confirmed sales</div>
          <div className="stat-tile__delta up">{totals.todaysChallanCount} challans</div>
        </div>

        <div className="stat-tile">
          <div className="stat-tile__icon">
            <IconBox />
          </div>
          <div className="stat-tile__value">{totals.confirmedChallans}</div>
          <div className="stat-tile__label">Confirmed challans</div>
        </div>
      </div>

      <div className="detail-grid">
        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Recent challans</h3>
            <Link to="/challans">View all</Link>
          </div>
          {summary.recentChallans.length === 0 ? (
            <p className="text-muted">No challans yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Challan No.</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Amount</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentChallans.map((c) => (
                    <tr key={c.id}>
                      <td className="cell-primary">
                        <Link to={`/challans/${c.id}`}>{c.challanNo}</Link>
                      </td>
                      <td>{c.customer?.businessName}</td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td>{formatCurrency(c.totalAmount)}</td>
                      <td className="cell-muted">{formatDate(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Low stock alerts</h3>
            <Link to="/products?lowStockOnly=true">View all</Link>
          </div>
          {summary.lowStockProducts.length === 0 ? (
            <p className="text-muted">All products are sufficiently stocked.</p>
          ) : (
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {summary.lowStockProducts.map((p) => (
                <li key={p.id} className="flex justify-between items-center">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                    <div className="text-muted" style={{ fontSize: 11.5 }}>
                      SKU: {p.sku}
                    </div>
                  </div>
                  <span className="badge badge-danger">Stock {p.stock}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="detail-grid">
        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Recent stock movements</h3>
            <Link to="/stock-movements">View all</Link>
          </div>
          {summary.recentStockMovements.length === 0 ? (
            <p className="text-muted">No stock movements recorded yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Type</th>
                    <th>Qty</th>
                    <th>Reason</th>
                    <th>By</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentStockMovements.map((m) => (
                    <tr key={m.id}>
                      <td className="cell-primary">{m.product?.name}</td>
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
          )}
        </div>

        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Upcoming follow-ups</h3>
            <Link to="/follow-ups">View all</Link>
          </div>
          {summary.upcomingFollowUps.length === 0 ? (
            <p className="text-muted">No follow-ups scheduled in the next 7 days.</p>
          ) : (
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {summary.upcomingFollowUps.map((f) => (
                <li key={f.id} className="flex justify-between items-center">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{f.businessName}</div>
                    <div className="text-muted" style={{ fontSize: 11.5 }}>
                      {f.name}
                    </div>
                  </div>
                  <span className="text-muted" style={{ fontSize: 12 }}>
                    {formatDateTime(f.followUpDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
