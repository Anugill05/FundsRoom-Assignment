import { Prisma, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { notifyRoles } from './notification.service';
import { AdjustStockInput, CreateProductInput, UpdateProductInput } from '../validators/product.validator';

interface ListParams {
  page: number;
  pageSize: number;
  skip: number;
  search?: string;
  category?: string;
  lowStockOnly?: boolean;
}

export async function listProducts(params: ListParams) {
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(params.category ? { category: params.category } : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: 'insensitive' } },
            { sku: { contains: params.search, mode: 'insensitive' } },
            { category: { contains: params.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [allMatching, total] = await prisma.$transaction([
    prisma.product.findMany({ where, orderBy: { createdAt: 'desc' } }),
    prisma.product.count({ where }),
  ]);

  const filtered = params.lowStockOnly ? allMatching.filter((p) => p.stock <= p.minStock) : allMatching;
  const page = params.lowStockOnly ? filtered.slice(params.skip, params.skip + params.pageSize) : undefined;

  if (params.lowStockOnly) {
    return { items: page!, total: filtered.length };
  }

  const items = await prisma.product.findMany({
    where,
    skip: params.skip,
    take: params.pageSize,
    orderBy: { createdAt: 'desc' },
  });

  return { items, total };
}

export async function getProductById(id: string) {
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

export async function createProduct(input: CreateProductInput) {
  const existing = await prisma.product.findUnique({ where: { sku: input.sku } });
  if (existing) throw ApiError.conflict('A product with this SKU already exists');

  return prisma.product.create({
    data: {
      name: input.name,
      sku: input.sku,
      category: input.category,
      unitPrice: input.unitPrice,
      stock: input.stock ?? 0,
      minStock: input.minStock ?? 0,
      location: input.location || null,
    },
  });
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Product not found');

  if (input.sku && input.sku !== existing.sku) {
    const skuTaken = await prisma.product.findUnique({ where: { sku: input.sku } });
    if (skuTaken) throw ApiError.conflict('A product with this SKU already exists');
  }

  return prisma.product.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.sku !== undefined ? { sku: input.sku } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.unitPrice !== undefined ? { unitPrice: input.unitPrice } : {}),
      ...(input.minStock !== undefined ? { minStock: input.minStock } : {}),
      ...(input.location !== undefined ? { location: input.location || null } : {}),
    },
  });
}

export async function deactivateProduct(id: string) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Product not found');
  await prisma.product.update({ where: { id }, data: { isActive: false } });
}

export async function adjustStock(productId: string, input: AdjustStockInput, createdById: string) {
  const result = await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product) throw ApiError.notFound('Product not found');

    if (input.type === 'OUT' && product.stock < input.quantity) {
      throw ApiError.badRequest(
        `Insufficient stock for ${product.name}. Available: ${product.stock}, requested: ${input.quantity}`,
      );
    }

    const newStock = input.type === 'IN' ? product.stock + input.quantity : product.stock - input.quantity;

    const updated = await tx.product.update({ where: { id: productId }, data: { stock: newStock } });

    const movement = await tx.stockMovement.create({
      data: {
        productId,
        type: input.type,
        quantity: input.quantity,
        reason: input.reason,
        createdById,
      },
    });

    return { product: updated, movement };
  });

  if (result.product.stock <= result.product.minStock) {
    await notifyRoles({
      roles: [Role.WAREHOUSE],
      type: 'LOW_STOCK',
      title: 'Low stock alert',
      message: `${result.product.name} (${result.product.sku}) is at ${result.product.stock} units, at or below the minimum of ${result.product.minStock}.`,
      link: `/products/${result.product.id}`,
    });
  }

  await notifyRoles({
    roles: ['WAREHOUSE'],
    type: 'STOCK_ACTIVITY',
    title: `Stock ${input.type === 'IN' ? 'received' : 'removed'}`,
    message: `${input.quantity} units of ${result.product.name} marked ${input.type} - ${input.reason}`,
    link: `/products/${result.product.id}`,
  });

  return result;
}

interface MovementListParams {
  page: number;
  pageSize: number;
  skip: number;
  productId?: string;
  type?: 'IN' | 'OUT';
  from?: string;
  to?: string;
}

export async function listStockMovements(params: MovementListParams) {
  const where: Prisma.StockMovementWhereInput = {
    ...(params.productId ? { productId: params.productId } : {}),
    ...(params.type ? { type: params.type } : {}),
    ...(params.from || params.to
      ? {
          createdAt: {
            ...(params.from ? { gte: new Date(params.from) } : {}),
            ...(params.to ? { lte: new Date(params.to) } : {}),
          },
        }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.stockMovement.findMany({
      where,
      skip: params.skip,
      take: params.pageSize,
      orderBy: { createdAt: 'desc' },
      include: {
        product: { select: { id: true, name: true, sku: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return { items, total };
}

export async function listCategories() {
  const rows = await prisma.product.findMany({
    where: { isActive: true },
    select: { category: true },
    distinct: ['category'],
  });
  return rows.map((r) => r.category);
}
