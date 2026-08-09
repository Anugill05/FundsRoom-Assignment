import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ok, paginated, parsePagination } from '../utils/response';
import * as productService from '../services/product.service';

export const listProducts = asyncHandler(async (req: Request, res: Response) => {
  const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);
  const { search, category, lowStockOnly } = req.query as {
    search?: string;
    category?: string;
    lowStockOnly?: string;
  };

  const { items, total } = await productService.listProducts({
    page,
    pageSize,
    skip,
    search,
    category,
    lowStockOnly: lowStockOnly === 'true',
  });
  paginated(res, items, { page, pageSize, total });
});

export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.getProductById(req.params.id);
  ok(res, product);
});

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.createProduct(req.body);
  ok(res, product, 201);
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.updateProduct(req.params.id, req.body);
  ok(res, product);
});

export const deleteProduct = asyncHandler(async (req: Request, res: Response) => {
  await productService.deactivateProduct(req.params.id);
  ok(res, { message: 'Product deactivated successfully' });
});

export const adjustStock = asyncHandler(async (req: Request, res: Response) => {
  const result = await productService.adjustStock(req.params.id, req.body, req.user!.id);
  ok(res, result, 201);
});

export const listStockMovements = asyncHandler(async (req: Request, res: Response) => {
  const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);
  const { productId, type, from, to } = req.query as {
    productId?: string;
    type?: 'IN' | 'OUT';
    from?: string;
    to?: string;
  };

  const { items, total } = await productService.listStockMovements({
    page,
    pageSize,
    skip,
    productId,
    type,
    from,
    to,
  });
  paginated(res, items, { page, pageSize, total });
});

export const listCategories = asyncHandler(async (req: Request, res: Response) => {
  const categories = await productService.listCategories();
  ok(res, categories);
});
