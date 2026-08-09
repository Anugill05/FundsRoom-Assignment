import { FormEvent, useEffect, useState } from 'react';
import * as userService from '../services/user.service';
import { UserRecord } from '../types';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { IconPlus, IconUsers } from '../components/icons';
import { formatDate } from '../utils/format';
import { ApiRequestError } from '../services/apiClient';

const ROLES = ['ADMIN', 'SALES', 'WAREHOUSE', 'ACCOUNTS'];

export function UsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'SALES' });
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await userService.listUsers();
      setUsers(res.data);
    } catch {
      setError('Could not load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userService.createUser(form);
      showToast('User created', 'success');
      setShowCreate(false);
      setForm({ name: '', email: '', password: '', role: 'SALES' });
      load();
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (user: UserRecord) => {
    try {
      await userService.updateUser(user.id, { isActive: !user.isActive });
      showToast(`User ${user.isActive ? 'deactivated' : 'activated'}`, 'success');
      load();
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">Users</h1>
          <p className="page-header__subtitle">Manage team access and roles.</p>
        </div>
        <div className="page-header__actions">
          <button className="btn btn-accent" onClick={() => setShowCreate(true)}>
            <IconPlus /> Add User
          </button>
        </div>
      </div>

      <div className="surface surface-pad">
        {loading && <PageLoader />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && users.length === 0 && <EmptyState icon={<IconUsers />} title="No users found" />}
        {!loading && !error && users.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="cell-primary">{u.name}</td>
                    <td className="cell-muted">{u.email}</td>
                    <td>
                      <StatusBadge status={u.role} />
                    </td>
                    <td>
                      <span className={`badge ${u.isActive ? 'badge-success' : 'badge-neutral'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="cell-muted">{formatDate(u.createdAt)}</td>
                    <td>
                      <button className="btn btn-secondary btn-sm" onClick={() => toggleActive(u)}>
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreate && (
        <Modal
          title="Add User"
          onClose={() => setShowCreate(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button className="btn btn-accent" form="create-user-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Create User'}
              </button>
            </>
          }
        >
          <form id="create-user-form" className="flex" style={{ flexDirection: 'column', gap: 16 }} onSubmit={handleCreate}>
            <div className="field">
              <label>Full Name</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Temporary Password</label>
              <input
                type="password"
                className="input"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                minLength={6}
              />
            </div>
            <div className="field">
              <label>Role</label>
              <select className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
