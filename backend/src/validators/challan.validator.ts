import { z } from 'zod';
import { ChallanStatus } from '@prisma/client';

const itemSchema = z.object({
  productId: z.string().uuid('Invalid product id'),
  quantity: z.number().int().positive('Quantity must be greater than 0'),
});

export const createChallanSchema = z.object({
  customerId: z.string().uuid('Invalid customer id'),
  items: z.array(itemSchema).min(1, 'Add at least one product'),
});

export const updateChallanSchema = z.object({
  customerId: z.string().uuid('Invalid customer id').optional(),
  items: z.array(itemSchema).min(1, 'Add at least one product').optional(),
});

export const listChallansQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  search: z.string().optional(),
  status: z.nativeEnum(ChallanStatus).optional(),
});

export const idParamSchema = z.object({
  id: z.string().uuid('Invalid id'),
});

export type CreateChallanInput = z.infer<typeof createChallanSchema>;
export type UpdateChallanInput = z.infer<typeof updateChallanSchema>;
