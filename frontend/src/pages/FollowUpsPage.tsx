import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as customerService from '../services/customer.service';
import { Customer } from '../types';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { IconFollowUp } from '../components/icons';
import { formatDateTime } from '../utils/format';

export function FollowUpsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customerService.listUpcomingFollowUps();
      setCustomers(res.data);
    } catch {
      setError('Could not load upcoming follow-ups.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">Follow-ups</h1>
          <p className="page-header__subtitle">Customers with a follow-up due in the next 7 days.</p>
        </div>
      </div>

      <div className="surface surface-pad">
        {loading && <PageLoader />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && customers.length === 0 && (
          <EmptyState
            icon={<IconFollowUp />}
            title="Nothing due this week"
            description="Customers with an upcoming follow-up date will show up here."
          />
        )}
        {!loading && !error && customers.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Business Name</th>
                  <th>Follow-up Due</th>
                  <th>Notes</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="cell-primary">{c.name}</td>
                    <td>{c.businessName}</td>
                    <td>
                      <StatusBadge status={c.status} /> <span className="cell-muted">{formatDateTime(c.followUpDate)}</span>
                    </td>
                    <td className="cell-muted">{c.notes ?? '-'}</td>
                    <td>
                      <Link className="btn btn-secondary btn-sm" to={`/customers/${c.id}`}>
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
