import { apiRequest } from './apiClient';
import { ApiListResponse, ApiResponse, Product, StockMovement } from '../types';

export interface ProductListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  lowStockOnly?: boolean;
}

export function listProducts(params: ProductListParams) {
  return apiRequest<ApiListResponse<Product>>('/products', { query: params });
}

export function getProduct(id: string) {
  return apiRequest<ApiResponse<Product>>(`/products/${id}`);
}

export interface ProductInput {
  name: string;
  sku: string;
  category: string;
  unitPrice: number;
  stock?: number;
  minStock?: number;
  location?: string;
}

export function createProduct(input: ProductInput) {
  return apiRequest<ApiResponse<Product>>('/products', { method: 'POST', body: input });
}

export function updateProduct(id: string, input: Partial<ProductInput>) {
  return apiRequest<ApiResponse<Product>>(`/products/${id}`, { method: 'PUT', body: input });
}

export function deleteProduct(id: string) {
  return apiRequest<ApiResponse<{ message: string }>>(`/products/${id}`, { method: 'DELETE' });
}

export function adjustStock(id: string, type: 'IN' | 'OUT', quantity: number, reason: string) {
  return apiRequest<ApiResponse<{ product: Product; movement: StockMovement }>>(`/products/${id}/stock`, {
    method: 'POST',
    body: { type, quantity, reason },
  });
}

export interface StockMovementListParams {
  page?: number;
  pageSize?: number;
  productId?: string;
  type?: string;
  from?: string;
  to?: string;
}

export function listStockMovements(params: StockMovementListParams) {
  return apiRequest<ApiListResponse<StockMovement>>('/products/stock-movements', { query: params });
}

export function listCategories() {
  return apiRequest<ApiResponse<string[]>>('/products/categories');
}
