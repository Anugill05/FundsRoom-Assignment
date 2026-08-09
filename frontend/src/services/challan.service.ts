import { apiRequest } from './apiClient';
import { ApiListResponse, ApiResponse, Challan } from '../types';

export interface ChallanListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

export function listChallans(params: ChallanListParams) {
  return apiRequest<ApiListResponse<Challan>>('/challans', { query: params });
}

export function getChallan(id: string) {
  return apiRequest<ApiResponse<Challan>>(`/challans/${id}`);
}

export interface ChallanItemInput {
  productId: string;
  quantity: number;
}

export function createChallan(customerId: string, items: ChallanItemInput[]) {
  return apiRequest<ApiResponse<Challan>>('/challans', { method: 'POST', body: { customerId, items } });
}

export function updateChallan(id: string, customerId: string, items: ChallanItemInput[]) {
  return apiRequest<ApiResponse<Challan>>(`/challans/${id}`, { method: 'PUT', body: { customerId, items } });
}

export function deleteChallan(id: string) {
  return apiRequest<ApiResponse<{ message: string }>>(`/challans/${id}`, { method: 'DELETE' });
}

export function confirmChallan(id: string) {
  return apiRequest<ApiResponse<Challan>>(`/challans/${id}/confirm`, { method: 'POST' });
}

export function cancelChallan(id: string) {
  return apiRequest<ApiResponse<Challan>>(`/challans/${id}/cancel`, { method: 'POST' });
}
