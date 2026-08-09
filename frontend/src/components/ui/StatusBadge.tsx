import { titleCase } from '../../utils/format';

const STATUS_MAP: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  ACTIVE: 'success',
  CONFIRMED: 'success',
  LEAD: 'info',
  DRAFT: 'warning',
  INACTIVE: 'neutral',
  CANCELLED: 'danger',
  IN: 'success',
  OUT: 'danger',
  RETAIL: 'info',
  WHOLESALE: 'neutral',
  DISTRIBUTOR: 'warning',
};

export function StatusBadge({ status }: { status: string }) {
  const tone = STATUS_MAP[status] ?? 'neutral';
  return <span className={`badge badge-${tone}`}>{titleCase(status)}</span>;
}
