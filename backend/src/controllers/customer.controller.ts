import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ok, paginated, parsePagination } from '../utils/response';
import * as customerService from '../services/customer.service';

export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);
  const { search, status, type } = req.query as { search?: string; status?: string; type?: string };

  const { items, total } = await customerService.listCustomers({ page, pageSize, skip, search, status, type });
  paginated(res, items, { page, pageSize, total });
});

export const getCustomer = asyncHandler(async (req: Request, res: Response) => {
  const customer = await customerService.getCustomerById(req.params.id);
  ok(res, customer);
});

export const createCustomer = asyncHandler(async (req: Request, res: Response) => {
  const customer = await customerService.createCustomer(req.body, req.user!.id);
  ok(res, customer, 201);
});

export const updateCustomer = asyncHandler(async (req: Request, res: Response) => {
  const customer = await customerService.updateCustomer(req.params.id, req.body);
  ok(res, customer);
});

export const deleteCustomer = asyncHandler(async (req: Request, res: Response) => {
  await customerService.deleteCustomer(req.params.id);
  ok(res, { message: 'Customer deleted successfully' });
});

export const addFollowUp = asyncHandler(async (req: Request, res: Response) => {
  const followUp = await customerService.addFollowUp(
    req.params.id,
    req.body.note,
    req.body.followUpDate || undefined,
    req.user!.id,
  );
  ok(res, followUp, 201);
});

export const upcomingFollowUps = asyncHandler(async (req: Request, res: Response) => {
  const items = await customerService.listUpcomingFollowUps(20);
  ok(res, items);
});
