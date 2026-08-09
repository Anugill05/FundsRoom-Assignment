import { FormEvent, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiRequestError } from '../services/apiClient';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (user) {
    const redirectTo = (location.state as { from?: string })?.from ?? '/dashboard';
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Passw0rd!123');
  };

  return (
    <div className="auth-shell">
      <div className="auth-visual">
        <div className="auth-visual__brand">
          <div className="nav-rail__brand-mark">FR</div>
          <div>
            <div style={{ fontWeight: 700 }}>FundsRoom</div>
            <div style={{ fontSize: 11, opacity: 0.7 }}>ERP + CRM Operations Portal</div>
          </div>
        </div>
        <p className="auth-visual__quote">
          "One place to manage customers, stock and challans - built for the way wholesale
          businesses actually work."
        </p>
        <p style={{ fontSize: 12, opacity: 0.6 }}>&copy; {new Date().getFullYear()} FundsRoom. All rights reserved.</p>
      </div>

      <div className="auth-form-side">
        <form className="auth-card" onSubmit={handleSubmit}>
          <div>
            <h2>Welcome back</h2>
            <p className="text-secondary mt-1">Sign in to continue to your operations portal.</p>
          </div>

          {error && (
            <div className="badge badge-danger" style={{ width: 'fit-content' }}>
              {error}
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@fundsroom.com"
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <button className="btn btn-primary w-full" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>

          <div className="auth-demo-creds">
            <strong>Demo credentials</strong>
            <span>
              Password for all: <code>Passw0rd!123</code>
            </span>
            <div className="flex" style={{ flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {[
                ['Admin', 'admin@fundsroom.com'],
                ['Sales', 'sales@fundsroom.com'],
                ['Warehouse', 'warehouse@fundsroom.com'],
                ['Accounts', 'accounts@fundsroom.com'],
              ].map(([label, mail]) => (
                <button
                  key={mail}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fillDemo(mail)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
