import { Request, Response } from 'express';
import { ChallanStatus } from '@prisma/client';
import { asyncHandler } from '../utils/asyncHandler';
import { ok, paginated, parsePagination } from '../utils/response';
import * as challanService from '../services/challan.service';

export const listChallans = asyncHandler(async (req: Request, res: Response) => {
  const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);
  const { search, status } = req.query as { search?: string; status?: ChallanStatus };

  const { items, total } = await challanService.listChallans({ page, pageSize, skip, search, status });
  paginated(res, items, { page, pageSize, total });
});

export const getChallan = asyncHandler(async (req: Request, res: Response) => {
  const challan = await challanService.getChallanById(req.params.id);
  ok(res, challan);
});

export const createChallan = asyncHandler(async (req: Request, res: Response) => {
  const challan = await challanService.createChallan(req.body, req.user!.id);
  ok(res, challan, 201);
});

export const updateChallan = asyncHandler(async (req: Request, res: Response) => {
  const challan = await challanService.updateChallan(req.params.id, req.body);
  ok(res, challan);
});

export const deleteChallan = asyncHandler(async (req: Request, res: Response) => {
  await challanService.deleteChallan(req.params.id);
  ok(res, { message: 'Challan deleted successfully' });
});

export const confirmChallan = asyncHandler(async (req: Request, res: Response) => {
  const challan = await challanService.confirmChallan(req.params.id, req.user!.id);
  ok(res, challan);
});

export const cancelChallan = asyncHandler(async (req: Request, res: Response) => {
  const challan = await challanService.cancelChallan(req.params.id);
  ok(res, challan);
});
