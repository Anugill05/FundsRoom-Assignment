import { z } from 'zod';
import { CustomerStatus, CustomerType } from '@prisma/client';

export const createCustomerSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  businessName: z.string().min(2, 'Business name is required'),
  mobile: z.string().min(7, 'A valid mobile number is required').max(15),
  email: z.string().email().optional().or(z.literal('')),
  gstNumber: z.string().optional().or(z.literal('')),
  type: z.nativeEnum(CustomerType),
  status: z.nativeEnum(CustomerStatus).optional(),
  address: z.string().optional().or(z.literal('')),
  followUpDate: z.string().datetime().optional().or(z.literal('')),
  notes: z.string().optional().or(z.literal('')),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const listCustomersQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  search: z.string().optional(),
  status: z.nativeEnum(CustomerStatus).optional(),
  type: z.nativeEnum(CustomerType).optional(),
});

export const createFollowUpSchema = z.object({
  note: z.string().min(1, 'Note is required'),
  followUpDate: z.string().datetime().optional().or(z.literal('')),
});

export const idParamSchema = z.object({
  id: z.string().uuid('Invalid id'),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
