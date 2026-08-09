import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as challanService from '../services/challan.service';
import { Challan } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/ui/Spinner';
import { ErrorState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { IconArrowLeft, IconTrash } from '../components/icons';
import { formatCurrency, formatDateTime } from '../utils/format';
import { ApiRequestError } from '../services/apiClient';

export function ChallanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [challan, setChallan] = useState<Challan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'confirm' | 'cancel' | 'delete' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canWrite = user?.role === 'ADMIN' || user?.role === 'SALES';

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await challanService.getChallan(id);
      setChallan(res.data);
    } catch {
      setError('Could not load this challan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <PageLoader />;
  if (error || !challan) return <ErrorState message={error ?? 'Challan not found'} onRetry={load} />;

  const runAction = async () => {
    if (!id || !confirmAction) return;
    setSubmitting(true);
    try {
      if (confirmAction === 'confirm') {
        await challanService.confirmChallan(id);
        showToast('Challan confirmed and stock updated', 'success');
        load();
      } else if (confirmAction === 'cancel') {
        await challanService.cancelChallan(id);
        showToast('Challan cancelled', 'success');
        load();
      } else if (confirmAction === 'delete') {
        await challanService.deleteChallan(id);
        showToast('Draft challan deleted', 'success');
        navigate('/challans');
        return;
      }
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
      setConfirmAction(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <Link to="/challans" className="btn btn-ghost btn-sm" style={{ marginBottom: 8 }}>
            <IconArrowLeft /> Back to challans
          </Link>
          <h1 className="page-header__title">{challan.challanNo}</h1>
          <p className="page-header__subtitle">
            <StatusBadge status={challan.status} /> &middot; Created {formatDateTime(challan.createdAt)} by{' '}
            {challan.createdBy?.name}
          </p>
        </div>
        <div className="page-header__actions">
          {canWrite && challan.status === 'DRAFT' && (
            <>
              <button className="btn btn-danger" onClick={() => setConfirmAction('delete')}>
                <IconTrash /> Delete Draft
              </button>
              <button className="btn btn-secondary" onClick={() => setConfirmAction('cancel')}>
                Cancel Challan
              </button>
              <button className="btn btn-primary" onClick={() => setConfirmAction('confirm')}>
                Confirm Challan
              </button>
            </>
          )}
          {canWrite && challan.status === 'CONFIRMED' && (
            <button className="btn btn-danger" onClick={() => setConfirmAction('cancel')}>
              Cancel Challan
            </button>
          )}
        </div>
      </div>

      <div className="detail-grid">
        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Items</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Unit Price</th>
                  <th>Qty</th>
                  <th>Line Total</th>
                </tr>
              </thead>
              <tbody>
                {challan.items.map((item) => (
                  <tr key={item.id}>
                    <td className="cell-primary">{item.productName}</td>
                    <td className="cell-muted">{item.productSku}</td>
                    <td>{formatCurrency(item.unitPrice)}</td>
                    <td>{item.quantity}</td>
                    <td>{formatCurrency(item.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {challan.stockMovements && challan.stockMovements.length > 0 && (
            <>
              <div className="card-header" style={{ marginTop: 24 }}>
                <h3>Linked Stock Movements</h3>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Quantity</th>
                      <th>Reason</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {challan.stockMovements.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <StatusBadge status={m.type} />
                        </td>
                        <td>{m.quantity}</td>
                        <td className="cell-muted">{m.reason}</td>
                        <td className="cell-muted">{formatDateTime(m.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Summary</h3>
          </div>
          <div className="challan-summary">
            <div className="challan-summary__row">
              <span className="text-secondary">Customer</span>
              <span>{challan.customer?.businessName}</span>
            </div>
            <div className="challan-summary__row">
              <span className="text-secondary">Total Items</span>
              <span>{challan.items.length}</span>
            </div>
            <div className="challan-summary__row">
              <span className="text-secondary">Total Quantity</span>
              <span>{challan.totalQty}</span>
            </div>
            {challan.confirmedAt && (
              <div className="challan-summary__row">
                <span className="text-secondary">Confirmed At</span>
                <span>{formatDateTime(challan.confirmedAt)}</span>
              </div>
            )}
            {challan.cancelledAt && (
              <div className="challan-summary__row">
                <span className="text-secondary">Cancelled At</span>
                <span>{formatDateTime(challan.cancelledAt)}</span>
              </div>
            )}
            <div className="challan-summary__total flex justify-between">
              <span>Total Amount</span>
              <span>{formatCurrency(challan.totalAmount)}</span>
            </div>
          </div>
        </div>
      </div>

      {confirmAction && (
        <ConfirmDialog
          title={
            confirmAction === 'confirm'
              ? 'Confirm challan'
              : confirmAction === 'cancel'
                ? 'Cancel challan'
                : 'Delete draft challan'
          }
          message={
            confirmAction === 'confirm'
              ? 'This will validate and deduct stock for every item on this challan. If any item has insufficient stock, nothing will change.'
              : confirmAction === 'cancel'
                ? challan.status === 'CONFIRMED'
                  ? 'This will cancel the challan and restore the deducted stock back to inventory.'
                  : 'This will mark the draft challan as cancelled.'
                : 'This will permanently delete this draft challan. This action cannot be undone.'
          }
          confirmLabel={confirmAction === 'confirm' ? 'Confirm Challan' : confirmAction === 'cancel' ? 'Cancel Challan' : 'Delete'}
          danger={confirmAction !== 'confirm'}
          isSubmitting={submitting}
          onConfirm={runAction}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </>
  );
}
