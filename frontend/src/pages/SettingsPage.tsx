import { FormEvent, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import * as authService from '../services/auth.service';
import { initials } from '../utils/format';
import { ApiRequestError } from '../services/apiClient';

export function SettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match');
      return;
    }

    setSubmitting(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      showToast('Password updated successfully', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">Settings</h1>
          <p className="page-header__subtitle">Manage your account preferences.</p>
        </div>
      </div>

      <div className="detail-grid">
        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Change Password</h3>
          </div>
          {error && (
            <div className="badge badge-danger" style={{ width: 'fit-content', marginBottom: 12 }}>
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 360 }}>
            <div className="field">
              <label>Current Password</label>
              <input
                type="password"
                className="input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>New Password</label>
              <input
                type="password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <div className="field">
              <label>Confirm New Password</label>
              <input
                type="password"
                className="input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>

        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Profile</h3>
          </div>
          <div className="flex items-center gap-3">
            <div className="nav-rail__avatar" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              {user ? initials(user.name) : ''}
            </div>
            <div>
              <div style={{ fontWeight: 600 }}>{user?.name}</div>
              <div className="text-muted" style={{ fontSize: 12.5 }}>
                {user?.email}
              </div>
            </div>
          </div>
          <div className="info-item" style={{ marginTop: 20 }}>
            <label>Role</label>
            <div>{user?.role}</div>
          </div>
        </div>
      </div>
    </>
  );
}
