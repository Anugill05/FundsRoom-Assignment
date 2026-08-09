import { apiRequest } from './apiClient';
import { ApiResponse, DashboardSummary } from '../types';

export function getDashboardSummary() {
  return apiRequest<ApiResponse<DashboardSummary>>('/dashboard/summary');
}
