import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconBell } from '../icons';
import * as notificationService from '../../services/notification.service';
import { NotificationRecord } from '../../types';
import { formatDateTime } from '../../utils/format';

const POLL_INTERVAL_MS = 30000;

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const refreshCount = useCallback(async () => {
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadCount(res.data.count);
    } catch {
      // Silently ignore - notification polling should never break the app.
    }
  }, []);

  useEffect(() => {
    refreshCount();
    const interval = setInterval(refreshCount, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refreshCount]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await notificationService.listNotifications({ page: 1, pageSize: 8 });
      setNotifications(res.data);
    } finally {
      setLoading(false);
    }
  };

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) loadNotifications();
  };

  const handleNotificationClick = async (notification: NotificationRecord) => {
    if (!notification.isRead) {
      await notificationService.markAsRead(notification.id);
      setUnreadCount((c) => Math.max(0, c - 1));
      setNotifications((prev) => prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n)));
    }
    setOpen(false);
    if (notification.link) navigate(notification.link);
  };

  const handleMarkAllRead = async () => {
    await notificationService.markAllAsRead();
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  return (
    <div style={{ position: 'relative' }} ref={containerRef}>
      <button className="btn-icon" onClick={toggleOpen} aria-label="Notifications" style={{ position: 'relative' }}>
        <IconBell />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              background: 'var(--color-danger-fg)',
              color: 'white',
              borderRadius: 999,
              fontSize: 10,
              fontWeight: 700,
              minWidth: 16,
              height: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 3px',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="surface"
          style={{
            position: 'absolute',
            top: 42,
            right: 0,
            width: 340,
            maxHeight: 420,
            overflowY: 'auto',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 60,
          }}
        >
          <div className="card-header" style={{ padding: '14px 16px 8px' }}>
            <h3>Notifications</h3>
            <button className="link-action" onClick={handleMarkAllRead} style={{ background: 'none', border: 'none' }}>
              Mark all read
            </button>
          </div>
          {loading && <p className="text-muted" style={{ padding: 16 }}>Loading...</p>}
          {!loading && notifications.length === 0 && (
            <p className="text-muted" style={{ padding: 16 }}>
              You're all caught up.
            </p>
          )}
          {!loading &&
            notifications.map((n) => (
              <div
                key={n.id}
                className={`notif-item ${n.isRead ? '' : 'unread'}`}
                style={{ cursor: 'pointer' }}
                onClick={() => handleNotificationClick(n)}
              >
                <div>
                  <strong style={{ fontSize: 13 }}>{n.title}</strong>
                  <p className="text-secondary" style={{ fontSize: 12, marginTop: 2 }}>
                    {n.message}
                  </p>
                  <p className="text-muted" style={{ fontSize: 10.5, marginTop: 4 }}>
                    {formatDateTime(n.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          <div style={{ padding: '10px 16px' }}>
            <button
              className="btn btn-ghost btn-sm w-full"
              onClick={() => {
                setOpen(false);
                navigate('/notifications');
              }}
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
