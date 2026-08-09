import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { CreateCustomerInput, UpdateCustomerInput } from '../validators/customer.validator';

interface ListParams {
  page: number;
  pageSize: number;
  skip: number;
  search?: string;
  status?: string;
  type?: string;
}

export async function listCustomers(params: ListParams) {
  const where: Prisma.CustomerWhereInput = {
    ...(params.status ? { status: params.status as never } : {}),
    ...(params.type ? { type: params.type as never } : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: 'insensitive' } },
            { businessName: { contains: params.search, mode: 'insensitive' } },
            { mobile: { contains: params.search, mode: 'insensitive' } },
            { email: { contains: params.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      skip: params.skip,
      take: params.pageSize,
      orderBy: { createdAt: 'desc' },
      include: { createdBy: { select: { id: true, name: true } } },
    }),
    prisma.customer.count({ where }),
  ]);

  return { items, total };
}

export async function getCustomerById(id: string) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, name: true } },
      followUps: { orderBy: { createdAt: 'desc' }, include: { createdBy: { select: { id: true, name: true } } } },
      challans: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });

  if (!customer) throw ApiError.notFound('Customer not found');
  return customer;
}

function normalizeDates(input: CreateCustomerInput | UpdateCustomerInput) {
  return {
    ...input,
    email: input.email || null,
    gstNumber: input.gstNumber || null,
    address: input.address || null,
    notes: input.notes || null,
    followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
  };
}

export async function createCustomer(input: CreateCustomerInput, createdById: string) {
  const data = normalizeDates(input);
  return prisma.customer.create({
    data: {
      name: data.name!,
      businessName: data.businessName!,
      mobile: data.mobile!,
      email: data.email,
      gstNumber: data.gstNumber,
      type: data.type!,
      status: data.status ?? 'LEAD',
      address: data.address,
      followUpDate: data.followUpDate,
      notes: data.notes,
      createdById,
    },
  });
}

export async function updateCustomer(id: string, input: UpdateCustomerInput) {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Customer not found');

  const data = normalizeDates(input);
  return prisma.customer.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.businessName !== undefined ? { businessName: data.businessName } : {}),
      ...(data.mobile !== undefined ? { mobile: data.mobile } : {}),
      ...(input.email !== undefined ? { email: data.email } : {}),
      ...(input.gstNumber !== undefined ? { gstNumber: data.gstNumber } : {}),
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(input.address !== undefined ? { address: data.address } : {}),
      ...(input.followUpDate !== undefined ? { followUpDate: data.followUpDate } : {}),
      ...(input.notes !== undefined ? { notes: data.notes } : {}),
    },
  });
}

export async function deleteCustomer(id: string) {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Customer not found');

  const challanCount = await prisma.challan.count({ where: { customerId: id } });
  if (challanCount > 0) {
    throw ApiError.conflict('Cannot delete a customer with existing sales challans');
  }

  await prisma.customer.delete({ where: { id } });
}

export async function addFollowUp(
  customerId: string,
  note: string,
  followUpDate: string | undefined,
  createdById: string,
) {
  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) throw ApiError.notFound('Customer not found');

  const parsedDate = followUpDate ? new Date(followUpDate) : null;

  const [followUp] = await prisma.$transaction([
    prisma.customerFollowUp.create({
      data: { customerId, note, followUpDate: parsedDate, createdById },
      include: { createdBy: { select: { id: true, name: true } } },
    }),
    prisma.customer.update({
      where: { id: customerId },
      data: parsedDate ? { followUpDate: parsedDate } : {},
    }),
  ]);

  return followUp;
}

export async function listUpcomingFollowUps(limit = 10) {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  return prisma.customer.findMany({
    where: {
      followUpDate: { gte: now, lte: in7Days },
      status: { not: 'INACTIVE' },
    },
    orderBy: { followUpDate: 'asc' },
    take: limit,
    select: { id: true, name: true, businessName: true, followUpDate: true, notes: true },
  });
}
