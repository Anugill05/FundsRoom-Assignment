import { apiRequest } from './apiClient';
import { ApiResponse, UserRecord } from '../types';

export function listUsers() {
  return apiRequest<ApiResponse<UserRecord[]>>('/users');
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: string;
}

export function createUser(input: CreateUserInput) {
  return apiRequest<ApiResponse<UserRecord>>('/users', { method: 'POST', body: input });
}

export function updateUser(id: string, input: Partial<{ name: string; role: string; isActive: boolean }>) {
  return apiRequest<ApiResponse<UserRecord>>(`/users/${id}`, { method: 'PUT', body: input });
}
