import { apiRequest } from './apiClient';
import { ApiListResponse, ApiResponse, NotificationRecord } from '../types';

export function listNotifications(params: { page?: number; pageSize?: number; unreadOnly?: boolean }) {
  return apiRequest<ApiListResponse<NotificationRecord>>('/notifications', { query: params });
}

export function getUnreadCount() {
  return apiRequest<ApiResponse<{ count: number }>>('/notifications/unread-count');
}

export function markAsRead(id: string) {
  return apiRequest<ApiResponse<NotificationRecord>>(`/notifications/${id}/read`, { method: 'POST' });
}

export function markAllAsRead() {
  return apiRequest<ApiResponse<{ message: string }>>('/notifications/read-all', { method: 'POST' });
}
