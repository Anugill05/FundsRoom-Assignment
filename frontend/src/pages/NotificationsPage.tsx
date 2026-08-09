import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as notificationService from '../services/notification.service';
import { NotificationRecord } from '../types';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { IconBell } from '../components/icons';
import { formatDateTime } from '../utils/format';

export function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const pageSize = 15;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await notificationService.listNotifications({ page, pageSize, unreadOnly });
      setNotifications(res.data);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch {
      setError('Could not load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, unreadOnly]);

  const handleClick = async (n: NotificationRecord) => {
    if (!n.isRead) {
      await notificationService.markAsRead(n.id);
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)));
    }
    if (n.link) navigate(n.link);
  };

  const handleMarkAllRead = async () => {
    await notificationService.markAllAsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">Notifications</h1>
          <p className="page-header__subtitle">Stay on top of low stock, follow-ups and challan activity.</p>
        </div>
        <div className="page-header__actions">
          <button
            type="button"
            className={`btn ${unreadOnly ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setUnreadOnly((v) => !v);
              setPage(1);
            }}
          >
            Unread only
          </button>
          <button className="btn btn-accent" onClick={handleMarkAllRead}>
            Mark all read
          </button>
        </div>
      </div>

      <div className="surface">
        {loading && <PageLoader />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && notifications.length === 0 && (
          <EmptyState icon={<IconBell />} title="No notifications" description="You're all caught up." />
        )}
        {!loading &&
          !error &&
          notifications.map((n) => (
            <div
              key={n.id}
              className={`notif-item ${n.isRead ? '' : 'unread'}`}
              style={{ cursor: n.link ? 'pointer' : 'default' }}
              onClick={() => handleClick(n)}
            >
              <div style={{ flex: 1 }}>
                <div className="flex justify-between">
                  <strong style={{ fontSize: 13.5 }}>{n.title}</strong>
                  <span className="text-muted" style={{ fontSize: 11.5 }}>
                    {formatDateTime(n.createdAt)}
                  </span>
                </div>
                <p className="text-secondary" style={{ fontSize: 12.5, marginTop: 4 }}>
                  {n.message}
                </p>
              </div>
            </div>
          ))}
        {!loading && !error && notifications.length > 0 && (
          <div style={{ padding: '0 20px 16px' }}>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>
    </>
  );
}
