import { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Generates a unique challan number of the form CH-YYYY-NNNNN using the count
 * of challans created in the current calendar year. Called inside the same
 * transaction that creates the challan so the count + insert are atomic.
 */
export async function generateChallanNumber(tx: Tx): Promise<string> {
  const year = new Date().getFullYear();
  const start = new Date(`${year}-01-01T00:00:00.000Z`);
  const end = new Date(`${year + 1}-01-01T00:00:00.000Z`);

  const countThisYear = await tx.challan.count({
    where: { createdAt: { gte: start, lt: end } },
  });

  const sequence = String(countThisYear + 1).padStart(5, '0');
  const candidate = `CH-${year}-${sequence}`;

  const existing = await tx.challan.findUnique({ where: { challanNo: candidate } });
  if (!existing) return candidate;

  // Extremely rare race-condition fallback: fall back to a timestamp-based suffix.
  return `CH-${year}-${Date.now()}`;
}
