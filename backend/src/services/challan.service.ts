import { ChallanStatus, Prisma, Role, StockMovementType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { generateChallanNumber } from '../utils/challanNumber';
import { notifyRoles } from './notification.service';
import { CreateChallanInput, UpdateChallanInput } from '../validators/challan.validator';

interface ListParams {
  page: number;
  pageSize: number;
  skip: number;
  search?: string;
  status?: ChallanStatus;
}

export async function listChallans(params: ListParams) {
  const where: Prisma.ChallanWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.search
      ? {
          OR: [
            { challanNo: { contains: params.search, mode: 'insensitive' } },
            { customer: { name: { contains: params.search, mode: 'insensitive' } } },
            { customer: { businessName: { contains: params.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.challan.findMany({
      where,
      skip: params.skip,
      take: params.pageSize,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { id: true, name: true, businessName: true } },
        createdBy: { select: { id: true, name: true } },
        items: true,
      },
    }),
    prisma.challan.count({ where }),
  ]);

  return { items, total };
}

export async function getChallanById(id: string) {
  const challan = await prisma.challan.findUnique({
    where: { id },
    include: {
      customer: true,
      createdBy: { select: { id: true, name: true } },
      items: { include: { product: { select: { id: true, name: true, sku: true } } } },
      stockMovements: true,
    },
  });

  if (!challan) throw ApiError.notFound('Challan not found');
  return challan;
}

async function buildItemsSnapshot(tx: Prisma.TransactionClient, items: { productId: string; quantity: number }[]) {
  const productIds = items.map((i) => i.productId);
  const products = await tx.product.findMany({ where: { id: { in: productIds } } });
  const productMap = new Map(products.map((p) => [p.id, p]));

  const missing = productIds.filter((id) => !productMap.has(id));
  if (missing.length > 0) {
    throw ApiError.badRequest(`One or more selected products no longer exist`);
  }

  let totalQty = 0;
  let totalAmount = new Prisma.Decimal(0);

  const itemsData = items.map((item) => {
    const product = productMap.get(item.productId)!;
    const lineTotal = product.unitPrice.mul(item.quantity);
    totalQty += item.quantity;
    totalAmount = totalAmount.add(lineTotal);

    return {
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      unitPrice: product.unitPrice,
      quantity: item.quantity,
      lineTotal,
    };
  });

  return { itemsData, totalQty, totalAmount };
}

export async function createChallan(input: CreateChallanInput, createdById: string) {
  const customer = await prisma.customer.findUnique({ where: { id: input.customerId } });
  if (!customer) throw ApiError.notFound('Customer not found');

  return prisma.$transaction(async (tx) => {
    const { itemsData, totalQty, totalAmount } = await buildItemsSnapshot(tx, input.items);
    const challanNo = await generateChallanNumber(tx);

    return tx.challan.create({
      data: {
        challanNo,
        customerId: input.customerId,
        status: ChallanStatus.DRAFT,
        totalQty,
        totalAmount,
        createdById,
        items: { create: itemsData },
      },
      include: { items: true, customer: { select: { id: true, name: true, businessName: true } } },
    });
  });
}

export async function updateChallan(id: string, input: UpdateChallanInput) {
  return prisma.$transaction(async (tx) => {
    const challan = await tx.challan.findUnique({ where: { id } });
    if (!challan) throw ApiError.notFound('Challan not found');
    if (challan.status !== ChallanStatus.DRAFT) {
      throw ApiError.conflict('Only draft challans can be edited');
    }

    if (input.customerId) {
      const customer = await tx.customer.findUnique({ where: { id: input.customerId } });
      if (!customer) throw ApiError.notFound('Customer not found');
    }

    if (input.items) {
      await tx.challanItem.deleteMany({ where: { challanId: id } });
      const { itemsData, totalQty, totalAmount } = await buildItemsSnapshot(tx, input.items);

      return tx.challan.update({
        where: { id },
        data: {
          ...(input.customerId ? { customerId: input.customerId } : {}),
          totalQty,
          totalAmount,
          items: { create: itemsData },
        },
        include: { items: true, customer: { select: { id: true, name: true, businessName: true } } },
      });
    }

    return tx.challan.update({
      where: { id },
      data: { ...(input.customerId ? { customerId: input.customerId } : {}) },
      include: { items: true, customer: { select: { id: true, name: true, businessName: true } } },
    });
  });
}

export async function deleteChallan(id: string) {
  const challan = await prisma.challan.findUnique({ where: { id } });
  if (!challan) throw ApiError.notFound('Challan not found');
  if (challan.status !== ChallanStatus.DRAFT) {
    throw ApiError.conflict('Only draft challans can be deleted');
  }
  await prisma.challan.delete({ where: { id } });
}

/**
 * Confirms a challan atomically: every item's stock is validated and
 * decremented inside a single transaction. If ANY item has insufficient
 * stock the whole transaction throws and Prisma rolls back everything -
 * no partial deduction ever happens. The WHERE stock >= quantity guard on
 * the update also protects against a concurrent confirm racing this one.
 */
export async function confirmChallan(id: string, confirmedById: string) {
  const challan = await prisma.$transaction(async (tx) => {
    const existing = await tx.challan.findUnique({
      where: { id },
      include: { items: true, customer: { select: { name: true, businessName: true } } },
    });
    if (!existing) throw ApiError.notFound('Challan not found');
    if (existing.status !== ChallanStatus.DRAFT) {
      throw ApiError.conflict('Only draft challans can be confirmed');
    }
    if (existing.items.length === 0) {
      throw ApiError.badRequest('Cannot confirm a challan with no items');
    }

    for (const item of existing.items) {
      const result = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });

      if (result.count === 0) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        throw ApiError.badRequest(
          `Insufficient stock for ${item.productName} (${item.productSku}). Available: ${
            product?.stock ?? 0
          }, required: ${item.quantity}. Confirmation cancelled - no changes were made.`,
        );
      }

      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          type: StockMovementType.OUT,
          quantity: item.quantity,
          reason: `Sales challan ${existing.challanNo} confirmed`,
          challanId: existing.id,
          createdById: confirmedById,
        },
      });
    }

    return tx.challan.update({
      where: { id },
      data: { status: ChallanStatus.CONFIRMED, confirmedAt: new Date() },
      include: { items: true, customer: { select: { id: true, name: true, businessName: true } } },
    });
  });

  await notifyRoles({
    roles: [Role.SALES, Role.WAREHOUSE, Role.ACCOUNTS],
    type: 'CHALLAN_CONFIRMED',
    title: 'Challan confirmed',
    message: `${challan.challanNo} for ${challan.customer.businessName} has been confirmed and stock deducted.`,
    link: `/challans/${challan.id}`,
  });

  const lowStockProducts = await prisma.product.findMany({
    where: { id: { in: challan.items.map((i) => i.productId) } },
  });
  const lowStock = lowStockProducts.filter((p) => p.stock <= p.minStock);
  for (const product of lowStock) {
    await notifyRoles({
      roles: [Role.WAREHOUSE],
      type: 'LOW_STOCK',
      title: 'Low stock alert',
      message: `${product.name} (${product.sku}) is at ${product.stock} units, at or below the minimum of ${product.minStock}.`,
      link: `/products/${product.id}`,
    });
  }

  return challan;
}

/**
 * Cancelling a draft simply flips its status (stock was never touched).
 * Cancelling a confirmed challan reverses the deduction with matching IN
 * movements, all inside one transaction, so stock reconciles either way.
 */
export async function cancelChallan(id: string) {
  const challan = await prisma.$transaction(async (tx) => {
    const existing = await tx.challan.findUnique({ where: { id }, include: { items: true } });
    if (!existing) throw ApiError.notFound('Challan not found');
    if (existing.status === ChallanStatus.CANCELLED) {
      throw ApiError.conflict('Challan is already cancelled');
    }

    if (existing.status === ChallanStatus.CONFIRMED) {
      for (const item of existing.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: StockMovementType.IN,
            quantity: item.quantity,
            reason: `Sales challan ${existing.challanNo} cancelled - stock restored`,
            challanId: existing.id,
            createdById: existing.createdById,
          },
        });
      }
    }

    return tx.challan.update({
      where: { id },
      data: { status: ChallanStatus.CANCELLED, cancelledAt: new Date() },
      include: { items: true, customer: { select: { id: true, name: true, businessName: true } } },
    });
  });

  await notifyRoles({
    roles: [Role.SALES, Role.WAREHOUSE, Role.ACCOUNTS],
    type: 'CHALLAN_CANCELLED',
    title: 'Challan cancelled',
    message: `${challan.challanNo} for ${challan.customer.businessName} has been cancelled.`,
    link: `/challans/${challan.id}`,
  });

  return challan;
}
