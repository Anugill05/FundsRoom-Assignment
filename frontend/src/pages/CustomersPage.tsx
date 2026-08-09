import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as customerService from '../services/customer.service';
import { Customer } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { Modal } from '../components/ui/Modal';
import { IconCustomers, IconEye, IconPlus } from '../components/icons';
import { formatDate } from '../utils/format';
import { ApiRequestError } from '../services/apiClient';

const CUSTOMER_TYPES = ['RETAIL', 'WHOLESALE', 'DISTRIBUTOR'];
const CUSTOMER_STATUSES = ['LEAD', 'ACTIVE', 'INACTIVE'];

interface CustomerFormState {
  name: string;
  businessName: string;
  mobile: string;
  email: string;
  gstNumber: string;
  type: string;
  status: string;
  address: string;
  notes: string;
}

const EMPTY_FORM: CustomerFormState = {
  name: '',
  businessName: '',
  mobile: '',
  email: '',
  gstNumber: '',
  type: 'RETAIL',
  status: 'LEAD',
  address: '',
  notes: '',
};

export function CustomersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CustomerFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const canWrite = user?.role === 'ADMIN' || user?.role === 'SALES';
  const pageSize = 10;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customerService.listCustomers({ page, pageSize, search, status, type });
      setCustomers(res.data);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch {
      setError('Could not load customers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status, type]);

  useEffect(() => {
    if (searchParams.get('new') === 'true') setShowCreate(true);
  }, [searchParams]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    load();
  };

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormErrors({});
    setShowCreate(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormErrors({});
    try {
      const created = await customerService.createCustomer({
        name: form.name,
        businessName: form.businessName,
        mobile: form.mobile,
        email: form.email || undefined,
        gstNumber: form.gstNumber || undefined,
        type: form.type,
        status: form.status,
        address: form.address || undefined,
        notes: form.notes || undefined,
      });
      showToast('Customer created successfully', 'success');
      setShowCreate(false);
      navigate(`/customers/${created.data.id}`);
    } catch (err) {
      if (err instanceof ApiRequestError && err.errors) {
        const map: Record<string, string> = {};
        err.errors.forEach((e) => (map[e.path] = e.message));
        setFormErrors(map);
      } else if (err instanceof ApiRequestError) {
        showToast(err.message, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">Customers</h1>
          <p className="page-header__subtitle">Manage your customers and their information.</p>
        </div>
        <div className="page-header__actions">
          {canWrite && (
            <button className="btn btn-accent" onClick={openCreate}>
              <IconPlus /> Add Customer
            </button>
          )}
        </div>
      </div>

      <div className="surface surface-pad">
        <form className="filters-bar" onSubmit={handleSearchSubmit} style={{ marginBottom: 16 }}>
          <input
            className="input search-input"
            placeholder="Search customers by name, business or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All Status</option>
            {CUSTOMER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select className="select" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
            <option value="">All Type</option>
            {CUSTOMER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button className="btn btn-secondary" type="submit">
            Search
          </button>
        </form>

        {loading && <PageLoader />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && customers.length === 0 && (
          <EmptyState
            icon={<IconCustomers />}
            title="No customers found"
            description="Try adjusting your filters, or add your first customer."
          />
        )}

        {!loading && !error && customers.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer Name</th>
                    <th>Business Name</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Mobile</th>
                    <th>Follow-up Date</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="cell-primary">{c.name}</td>
                      <td>{c.businessName}</td>
                      <td>
                        <StatusBadge status={c.type} />
                      </td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="cell-muted">{c.mobile}</td>
                      <td className="cell-muted">{formatDate(c.followUpDate)}</td>
                      <td>
                        <div className="row-actions">
                          <Link className="btn-icon" to={`/customers/${c.id}`} aria-label="View customer">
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

      {showCreate && (
        <Modal
          title="Add Customer"
          onClose={() => setShowCreate(false)}
          width={640}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button className="btn btn-accent" form="create-customer-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Customer'}
              </button>
            </>
          }
        >
          <form id="create-customer-form" className="form-grid" onSubmit={handleCreate}>
            <div className="field">
              <label>Contact Name</label>
              <input
                className={`input ${formErrors.name ? 'has-error' : ''}`}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              {formErrors.name && <span className="field-error">{formErrors.name}</span>}
            </div>
            <div className="field">
              <label>Business Name</label>
              <input
                className={`input ${formErrors.businessName ? 'has-error' : ''}`}
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Mobile</label>
              <input
                className={`input ${formErrors.mobile ? 'has-error' : ''}`}
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>GST Number</label>
              <input
                className="input"
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Type</label>
              <select className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {CUSTOMER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Status</label>
              <select
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {CUSTOMER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="field field-full">
              <label>Address</label>
              <input
                className="input"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="field field-full">
              <label>Notes</label>
              <textarea
                className="textarea"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
