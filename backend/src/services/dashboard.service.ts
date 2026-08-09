import { ChallanStatus, Role } from '@prisma/client';
import { prisma } from '../config/prisma';

export async function getDashboardSummary(role: Role) {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    totalCustomers,
    activeCustomers,
    totalProducts,
    products,
    draftChallans,
    confirmedChallans,
    todaysConfirmedChallans,
    recentChallans,
    recentStockMovements,
    upcomingFollowUps,
  ] = await Promise.all([
    prisma.customer.count(),
    prisma.customer.count({ where: { status: 'ACTIVE' } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.product.findMany({ where: { isActive: true } }),
    prisma.challan.count({ where: { status: ChallanStatus.DRAFT } }),
    prisma.challan.count({ where: { status: ChallanStatus.CONFIRMED } }),
    prisma.challan.aggregate({
      where: {
        status: ChallanStatus.CONFIRMED,
        confirmedAt: { gte: new Date(now.toDateString()) },
      },
      _sum: { totalAmount: true },
      _count: true,
    }),
    prisma.challan.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: { customer: { select: { name: true, businessName: true } } },
    }),
    prisma.stockMovement.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: { product: { select: { name: true, sku: true } }, createdBy: { select: { name: true } } },
    }),
    prisma.customer.findMany({
      where: { followUpDate: { gte: now, lte: in7Days }, status: { not: 'INACTIVE' } },
      orderBy: { followUpDate: 'asc' },
      take: 6,
      select: { id: true, name: true, businessName: true, followUpDate: true },
    }),
  ]);

  const lowStockProducts = products.filter((p) => p.stock <= p.minStock);
  const totalStockValue = products.reduce((sum, p) => sum + p.unitPrice.toNumber() * p.stock, 0);

  return {
    role,
    totals: {
      totalCustomers,
      activeCustomers,
      totalProducts,
      totalStockValue,
      lowStockCount: lowStockProducts.length,
      draftChallans,
      confirmedChallans,
      todaysSales: todaysConfirmedChallans._sum.totalAmount ?? 0,
      todaysChallanCount: todaysConfirmedChallans._count,
    },
    lowStockProducts: lowStockProducts.slice(0, 6),
    recentChallans,
    recentStockMovements,
    upcomingFollowUps,
  };
}
