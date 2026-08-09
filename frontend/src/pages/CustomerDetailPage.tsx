import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as customerService from '../services/customer.service';
import { Customer } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/ui/Spinner';
import { ErrorState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { IconArrowLeft, IconEdit, IconPlus, IconTrash } from '../components/icons';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';
import { ApiRequestError } from '../services/apiClient';

const CUSTOMER_TYPES = ['RETAIL', 'WHOLESALE', 'DISTRIBUTOR'];
const CUSTOMER_STATUSES = ['LEAD', 'ACTIVE', 'INACTIVE'];

type Tab = 'overview' | 'followups' | 'challans';

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');

  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [showFollowUp, setShowFollowUp] = useState(false);
  const [followUpNote, setFollowUpNote] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');

  const [showDelete, setShowDelete] = useState(false);

  const canWrite = user?.role === 'ADMIN' || user?.role === 'SALES';
  const canDelete = user?.role === 'ADMIN';

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await customerService.getCustomer(id);
      setCustomer(res.data);
    } catch {
      setError('Could not load this customer.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <PageLoader />;
  if (error || !customer) return <ErrorState message={error ?? 'Customer not found'} onRetry={load} />;

  const openEdit = () => {
    setEditForm({
      name: customer.name,
      businessName: customer.businessName,
      mobile: customer.mobile,
      email: customer.email ?? '',
      gstNumber: customer.gstNumber ?? '',
      type: customer.type,
      status: customer.status,
      address: customer.address ?? '',
      notes: customer.notes ?? '',
    });
    setShowEdit(true);
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSubmitting(true);
    try {
      await customerService.updateCustomer(id, editForm);
      showToast('Customer updated', 'success');
      setShowEdit(false);
      load();
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSubmitting(true);
    try {
      await customerService.addFollowUp(id, followUpNote, followUpDate ? new Date(followUpDate).toISOString() : undefined);
      showToast('Follow-up added', 'success');
      setShowFollowUp(false);
      setFollowUpNote('');
      setFollowUpDate('');
      load();
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    setSubmitting(true);
    try {
      await customerService.deleteCustomer(id);
      showToast('Customer deleted', 'success');
      navigate('/customers');
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
      setShowDelete(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <Link to="/customers" className="btn btn-ghost btn-sm" style={{ marginBottom: 8 }}>
            <IconArrowLeft /> Back to customers
          </Link>
          <h1 className="page-header__title">{customer.businessName}</h1>
          <p className="page-header__subtitle">
            {customer.name} &middot; <StatusBadge status={customer.status} />
          </p>
        </div>
        <div className="page-header__actions">
          {canWrite && (
            <button className="btn btn-secondary" onClick={openEdit}>
              <IconEdit /> Edit Customer
            </button>
          )}
          {canWrite && (
            <button className="btn btn-accent" onClick={() => setShowFollowUp(true)}>
              <IconPlus /> Add Follow-up
            </button>
          )}
          {canDelete && (
            <button className="btn btn-danger" onClick={() => setShowDelete(true)}>
              <IconTrash />
            </button>
          )}
        </div>
      </div>

      <div className="tabs">
        <button className={`tab ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
          Overview
        </button>
        <button className={`tab ${tab === 'followups' ? 'active' : ''}`} onClick={() => setTab('followups')}>
          Follow-ups ({customer.followUps?.length ?? 0})
        </button>
        <button className={`tab ${tab === 'challans' ? 'active' : ''}`} onClick={() => setTab('challans')}>
          Challans ({customer.challans?.length ?? 0})
        </button>
      </div>

      {tab === 'overview' && (
        <div className="detail-grid">
          <div className="surface surface-pad">
            <div className="card-header">
              <h3>Customer Information</h3>
            </div>
            <div className="info-grid">
              <div className="info-item">
                <label>Customer Name</label>
                <div>{customer.name}</div>
              </div>
              <div className="info-item">
                <label>Business Name</label>
                <div>{customer.businessName}</div>
              </div>
              <div className="info-item">
                <label>Mobile Number</label>
                <div>{customer.mobile}</div>
              </div>
              <div className="info-item">
                <label>Email</label>
                <div>{customer.email ?? '-'}</div>
              </div>
              <div className="info-item">
                <label>GST Number</label>
                <div>{customer.gstNumber ?? '-'}</div>
              </div>
              <div className="info-item">
                <label>Customer Type</label>
                <div>
                  <StatusBadge status={customer.type} />
                </div>
              </div>
              <div className="info-item">
                <label>Status</label>
                <div>
                  <StatusBadge status={customer.status} />
                </div>
              </div>
              <div className="info-item">
                <label>Follow-up Date</label>
                <div>{formatDate(customer.followUpDate)}</div>
              </div>
              <div className="info-item" style={{ gridColumn: '1 / -1' }}>
                <label>Address</label>
                <div>{customer.address ?? '-'}</div>
              </div>
              <div className="info-item" style={{ gridColumn: '1 / -1' }}>
                <label>Notes</label>
                <div>{customer.notes ?? '-'}</div>
              </div>
            </div>
          </div>

          <div className="surface surface-pad">
            <div className="card-header">
              <h3>Recent Follow-ups</h3>
            </div>
            {!customer.followUps || customer.followUps.length === 0 ? (
              <p className="text-muted">No follow-ups recorded yet.</p>
            ) : (
              <div className="timeline">
                {customer.followUps.slice(0, 5).map((f) => (
                  <div className="timeline-item" key={f.id}>
                    <span className="timeline-item__dot" />
                    <div>
                      <div className="timeline-item__date">{formatDateTime(f.createdAt)}</div>
                      <div>{f.note}</div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        By {f.createdBy?.name}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'followups' && (
        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Follow-up History</h3>
          </div>
          {!customer.followUps || customer.followUps.length === 0 ? (
            <p className="text-muted">No follow-ups recorded yet.</p>
          ) : (
            <div className="timeline">
              {customer.followUps.map((f) => (
                <div className="timeline-item" key={f.id}>
                  <span className="timeline-item__dot" />
                  <div>
                    <div className="timeline-item__date">
                      {formatDateTime(f.createdAt)}
                      {f.followUpDate && ` · Next follow-up: ${formatDate(f.followUpDate)}`}
                    </div>
                    <div>{f.note}</div>
                    <div className="text-muted" style={{ fontSize: 11 }}>
                      By {f.createdBy?.name}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'challans' && (
        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Sales Challans</h3>
          </div>
          {!customer.challans || customer.challans.length === 0 ? (
            <p className="text-muted">No challans created for this customer yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Challan No.</th>
                    <th>Status</th>
                    <th>Total Qty</th>
                    <th>Amount</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {customer.challans.map((c) => (
                    <tr key={c.id}>
                      <td className="cell-primary">
                        <Link to={`/challans/${c.id}`}>{c.challanNo}</Link>
                      </td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td>{c.totalQty}</td>
                      <td>{formatCurrency(c.totalAmount)}</td>
                      <td className="cell-muted">{formatDate(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {showEdit && (
        <Modal
          title="Edit Customer"
          onClose={() => setShowEdit(false)}
          width={640}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowEdit(false)}>
                Cancel
              </button>
              <button className="btn btn-accent" form="edit-customer-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          }
        >
          <form id="edit-customer-form" className="form-grid" onSubmit={handleEditSubmit}>
            <div className="field">
              <label>Contact Name</label>
              <input
                className="input"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Business Name</label>
              <input
                className="input"
                value={editForm.businessName}
                onChange={(e) => setEditForm({ ...editForm, businessName: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Mobile</label>
              <input
                className="input"
                value={editForm.mobile}
                onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                type="email"
                className="input"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>GST Number</label>
              <input
                className="input"
                value={editForm.gstNumber}
                onChange={(e) => setEditForm({ ...editForm, gstNumber: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Type</label>
              <select
                className="select"
                value={editForm.type}
                onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
              >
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
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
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
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
              />
            </div>
            <div className="field field-full">
              <label>Notes</label>
              <textarea
                className="textarea"
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}

      {showFollowUp && (
        <Modal
          title="Add Follow-up"
          onClose={() => setShowFollowUp(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowFollowUp(false)}>
                Cancel
              </button>
              <button className="btn btn-accent" form="add-followup-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Follow-up'}
              </button>
            </>
          }
        >
          <form id="add-followup-form" className="flex" style={{ flexDirection: 'column', gap: 16 }} onSubmit={handleAddFollowUp}>
            <div className="field">
              <label>Note</label>
              <textarea
                className="textarea"
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
                placeholder="What was discussed, or what needs to happen next?"
                required
              />
            </div>
            <div className="field">
              <label>Next follow-up date (optional)</label>
              <input
                type="date"
                className="input"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>
          </form>
        </Modal>
      )}

      {showDelete && (
        <ConfirmDialog
          title="Delete customer"
          message={`Are you sure you want to delete ${customer.businessName}? This action cannot be undone.`}
          confirmLabel="Delete"
          danger
          isSubmitting={submitting}
          onConfirm={handleDelete}
          onCancel={() => setShowDelete(false)}
        />
      )}
    </>
  );
}
