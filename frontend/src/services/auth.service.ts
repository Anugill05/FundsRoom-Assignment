import { apiRequest } from './apiClient';
import { ApiResponse, AuthUser } from '../types';

export interface LoginResult {
  token: string;
  user: AuthUser;
}

export function login(email: string, password: string) {
  return apiRequest<ApiResponse<LoginResult>>('/auth/login', { method: 'POST', body: { email, password } });
}

export function fetchMe() {
  return apiRequest<ApiResponse<AuthUser>>('/auth/me');
}

export function changePassword(currentPassword: string, newPassword: string) {
  return apiRequest<ApiResponse<{ message: string }>>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  });
}
