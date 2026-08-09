import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="state-block" style={{ minHeight: '60vh', justifyContent: 'center' }}>
      <h1 style={{ fontSize: 48 }}>404</h1>
      <p>The page you're looking for doesn't exist.</p>
      <Link className="btn btn-primary" to="/dashboard">
        Back to dashboard
      </Link>
    </div>
  );
}
