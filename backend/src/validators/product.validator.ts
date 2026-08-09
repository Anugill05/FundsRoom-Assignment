import { z } from 'zod';

export const createProductSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  sku: z.string().min(2, 'SKU is required'),
  category: z.string().min(1, 'Category is required'),
  unitPrice: z.number().positive('Unit price must be greater than 0'),
  stock: z.number().int().min(0).optional(),
  minStock: z.number().int().min(0).optional(),
  location: z.string().optional().or(z.literal('')),
});

export const updateProductSchema = createProductSchema.partial();

export const adjustStockSchema = z.object({
  type: z.enum(['IN', 'OUT']),
  quantity: z.number().int().positive('Quantity must be greater than 0'),
  reason: z.string().min(1, 'Reason is required'),
});

export const idParamSchema = z.object({
  id: z.string().uuid('Invalid id'),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
