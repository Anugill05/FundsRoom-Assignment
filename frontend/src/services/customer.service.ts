import { apiRequest } from './apiClient';
import { ApiListResponse, ApiResponse, Customer, CustomerFollowUp } from '../types';

export interface CustomerListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  type?: string;
}

export function listCustomers(params: CustomerListParams) {
  return apiRequest<ApiListResponse<Customer>>('/customers', { query: params });
}

export function getCustomer(id: string) {
  return apiRequest<ApiResponse<Customer>>(`/customers/${id}`);
}

export interface CustomerInput {
  name: string;
  businessName: string;
  mobile: string;
  email?: string;
  gstNumber?: string;
  type: string;
  status?: string;
  address?: string;
  followUpDate?: string;
  notes?: string;
}

export function createCustomer(input: CustomerInput) {
  return apiRequest<ApiResponse<Customer>>('/customers', { method: 'POST', body: input });
}

export function updateCustomer(id: string, input: Partial<CustomerInput>) {
  return apiRequest<ApiResponse<Customer>>(`/customers/${id}`, { method: 'PUT', body: input });
}

export function deleteCustomer(id: string) {
  return apiRequest<ApiResponse<{ message: string }>>(`/customers/${id}`, { method: 'DELETE' });
}

export function addFollowUp(customerId: string, note: string, followUpDate?: string) {
  return apiRequest<ApiResponse<CustomerFollowUp>>(`/customers/${customerId}/follow-ups`, {
    method: 'POST',
    body: { note, followUpDate },
  });
}

export function listUpcomingFollowUps() {
  return apiRequest<ApiResponse<Customer[]>>('/customers/follow-ups/upcoming');
}
