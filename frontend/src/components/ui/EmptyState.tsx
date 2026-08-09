import { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="state-block">
      {icon && <div className="state-block__icon">{icon}</div>}
      <div>
        <strong>{title}</strong>
        {description && (
          <p className="text-muted mt-1" style={{ fontSize: 12.5 }}>
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-block">
      <strong style={{ color: 'var(--color-danger-fg)' }}>Something went wrong</strong>
      <p className="text-muted" style={{ fontSize: 12.5 }}>
        {message}
      </p>
      {onRetry && (
        <button className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
