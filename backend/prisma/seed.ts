import {
  PrismaClient,
  Role,
  CustomerType,
  CustomerStatus,
  StockMovementType,
  ChallanStatus,
  NotificationType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const SEED_PASSWORD = 'Passw0rd!123';

async function main() {
  console.log('Seeding database...');

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  const [admin, sales, warehouse, accounts] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'admin@fundsroom.com' },
      update: {},
      create: { name: 'Aditi Sharma', email: 'admin@fundsroom.com', passwordHash, role: Role.ADMIN },
    }),
    prisma.user.upsert({
      where: { email: 'sales@fundsroom.com' },
      update: {},
      create: { name: 'Rohit Verma', email: 'sales@fundsroom.com', passwordHash, role: Role.SALES },
    }),
    prisma.user.upsert({
      where: { email: 'warehouse@fundsroom.com' },
      update: {},
      create: { name: 'Suresh Nair', email: 'warehouse@fundsroom.com', passwordHash, role: Role.WAREHOUSE },
    }),
    prisma.user.upsert({
      where: { email: 'accounts@fundsroom.com' },
      update: {},
      create: { name: 'Priya Menon', email: 'accounts@fundsroom.com', passwordHash, role: Role.ACCOUNTS },
    }),
  ]);

  const customerData = [
    {
      name: 'Ankit Patel',
      businessName: 'ABC Traders',
      mobile: '9876543210',
      email: 'contact@abctraders.com',
      gstNumber: '27AACCB1234F1Z5',
      type: CustomerType.WHOLESALE,
      status: CustomerStatus.ACTIVE,
      address: '123, Market Street, Pune, Maharashtra - 411001',
      notes: 'Interested in bulk electronics products.',
      followUpDate: daysFromNow(3),
    },
    {
      name: 'Kavita Shah',
      businessName: 'Shree Enterprises',
      mobile: '9876543211',
      email: 'kavita@shreeenterprises.com',
      gstNumber: '27AACCS5678F1Z2',
      type: CustomerType.DISTRIBUTOR,
      status: CustomerStatus.ACTIVE,
      address: '45, Industrial Area, Nashik, Maharashtra - 422001',
      notes: 'Payment reminder pending for last order.',
      followUpDate: daysFromNow(1),
    },
    {
      name: 'Manoj Karan',
      businessName: 'Karan Distributors',
      mobile: '9876543212',
      email: 'manoj@karandist.com',
      gstNumber: null,
      type: CustomerType.WHOLESALE,
      status: CustomerStatus.LEAD,
      address: '78, GT Road, Nagpur, Maharashtra - 440001',
      notes: 'New product demo scheduled.',
      followUpDate: daysFromNow(5),
    },
    {
      name: 'Deepak Rao',
      businessName: 'Global Retail Pvt Ltd',
      mobile: '9876543213',
      email: 'deepak@globalretail.com',
      gstNumber: '27AACCG9012F1Z8',
      type: CustomerType.RETAIL,
      status: CustomerStatus.ACTIVE,
      address: '12, MG Road, Mumbai, Maharashtra - 400001',
      notes: 'Contract renewal discussion in progress.',
      followUpDate: daysFromNow(6),
    },
    {
      name: 'Sai Kumar',
      businessName: 'Sai Wholesale',
      mobile: '9876543214',
      email: 'sai@saiwholesale.com',
      gstNumber: '27AACCS3456F1Z1',
      type: CustomerType.WHOLESALE,
      status: CustomerStatus.INACTIVE,
      address: '34, Station Road, Aurangabad, Maharashtra - 431001',
      notes: 'No response in last two follow-ups.',
      followUpDate: null,
    },
  ];

  const customers = [];
  for (const c of customerData) {
    const found = await prisma.customer.findFirst({ where: { mobile: c.mobile } });
    const customer = found ?? (await prisma.customer.create({ data: { ...c, createdById: sales.id } }));
    customers.push(customer);
  }

  for (const customer of customers.slice(0, 3)) {
    const existingFollowUp = await prisma.customerFollowUp.findFirst({ where: { customerId: customer.id } });
    if (!existingFollowUp) {
      await prisma.customerFollowUp.create({
        data: {
          customerId: customer.id,
          note: `Initial requirement discussion with ${customer.name}.`,
          followUpDate: customer.followUpDate,
          createdById: sales.id,
        },
      });
    }
  }

  const productData = [
    { name: 'Wireless Mouse', sku: 'WM-001', category: 'Accessories', unitPrice: 599, stock: 8, minStock: 10, location: 'Rack A1' },
    { name: 'Keyboard K200', sku: 'KB-002', category: 'Accessories', unitPrice: 899, stock: 5, minStock: 10, location: 'Rack A2' },
    { name: 'HDMI Cable', sku: 'HC-011', category: 'Cables', unitPrice: 199, stock: 3, minStock: 5, location: 'Rack B1' },
    { name: 'USB Hub 4-Port', sku: 'UH-004', category: 'Accessories', unitPrice: 699, stock: 25, minStock: 5, location: 'Rack A3' },
    { name: 'Gaming Headset', sku: 'GH-007', category: 'Audio', unitPrice: 1299, stock: 12, minStock: 5, location: 'Rack C1' },
    { name: '27" LED Monitor', sku: 'MN-014', category: 'Displays', unitPrice: 8999, stock: 15, minStock: 4, location: 'Rack D1' },
    { name: 'Laptop Stand', sku: 'LS-009', category: 'Accessories', unitPrice: 799, stock: 20, minStock: 6, location: 'Rack A4' },
    { name: 'Webcam HD 1080p', sku: 'WC-006', category: 'Peripherals', unitPrice: 1599, stock: 9, minStock: 5, location: 'Rack C2' },
  ];

  const products = [];
  for (const p of productData) {
    const product = await prisma.product.upsert({ where: { sku: p.sku }, update: {}, create: p });
    products.push(product);
  }

  for (const product of products) {
    const existingMovement = await prisma.stockMovement.findFirst({ where: { productId: product.id } });
    if (!existingMovement) {
      await prisma.stockMovement.create({
        data: {
          productId: product.id,
          type: StockMovementType.IN,
          quantity: product.stock,
          reason: 'Opening stock - initial purchase',
          createdById: warehouse.id,
        },
      });
    }
  }

  const existingChallan = await prisma.challan.findFirst();
  if (!existingChallan) {
    const draftChallan = await prisma.challan.create({
      data: {
        challanNo: 'CH-' + new Date().getFullYear() + '-00001',
        customerId: customers[0].id,
        status: ChallanStatus.DRAFT,
        createdById: sales.id,
        totalQty: 4,
        totalAmount: products[3].unitPrice.mul(2).add(products[2].unitPrice.mul(2)),
        items: {
          create: [
            {
              productId: products[3].id,
              productName: products[3].name,
              productSku: products[3].sku,
              unitPrice: products[3].unitPrice,
              quantity: 2,
              lineTotal: products[3].unitPrice.mul(2),
            },
            {
              productId: products[2].id,
              productName: products[2].name,
              productSku: products[2].sku,
              unitPrice: products[2].unitPrice,
              quantity: 2,
              lineTotal: products[2].unitPrice.mul(2),
            },
          ],
        },
      },
    });

    const confirmedProduct = products[6];
    const confirmedChallan = await prisma.challan.create({
      data: {
        challanNo: 'CH-' + new Date().getFullYear() + '-00002',
        customerId: customers[1].id,
        status: ChallanStatus.CONFIRMED,
        createdById: sales.id,
        confirmedAt: new Date(),
        totalQty: 3,
        totalAmount: confirmedProduct.unitPrice.mul(3),
        items: {
          create: [
            {
              productId: confirmedProduct.id,
              productName: confirmedProduct.name,
              productSku: confirmedProduct.sku,
              unitPrice: confirmedProduct.unitPrice,
              quantity: 3,
              lineTotal: confirmedProduct.unitPrice.mul(3),
            },
          ],
        },
      },
    });

    await prisma.product.update({ where: { id: confirmedProduct.id }, data: { stock: { decrement: 3 } } });
    await prisma.stockMovement.create({
      data: {
        productId: confirmedProduct.id,
        type: StockMovementType.OUT,
        quantity: 3,
        reason: `Sales challan ${confirmedChallan.challanNo} confirmed`,
        challanId: confirmedChallan.id,
        createdById: sales.id,
      },
    });

    const cancelledProduct = products[4];
    await prisma.challan.create({
      data: {
        challanNo: 'CH-' + new Date().getFullYear() + '-00003',
        customerId: customers[3].id,
        status: ChallanStatus.CANCELLED,
        createdById: sales.id,
        cancelledAt: new Date(),
        totalQty: 2,
        totalAmount: cancelledProduct.unitPrice.mul(2),
        items: {
          create: [
            {
              productId: cancelledProduct.id,
              productName: cancelledProduct.name,
              productSku: cancelledProduct.sku,
              unitPrice: cancelledProduct.unitPrice,
              quantity: 2,
              lineTotal: cancelledProduct.unitPrice.mul(2),
            },
          ],
        },
      },
    });

    console.log(`Created challans: ${draftChallan.challanNo}, ${confirmedChallan.challanNo}, CH-...-00003`);
  }

  const lowStockProducts = products.filter((p) => p.stock <= p.minStock);
  for (const product of lowStockProducts) {
    const existingNotification = await prisma.notification.findFirst({
      where: { userId: warehouse.id, message: { contains: product.sku } },
    });
    if (!existingNotification) {
      await prisma.notification.create({
        data: {
          userId: warehouse.id,
          type: NotificationType.LOW_STOCK,
          title: 'Low stock alert',
          message: `${product.name} (${product.sku}) is at ${product.stock} units, at or below the minimum of ${product.minStock}.`,
          link: `/products/${product.id}`,
        },
      });
      await prisma.notification.create({
        data: {
          userId: admin.id,
          type: NotificationType.LOW_STOCK,
          title: 'Low stock alert',
          message: `${product.name} (${product.sku}) is at ${product.stock} units, at or below the minimum of ${product.minStock}.`,
          link: `/products/${product.id}`,
        },
      });
    }
  }

  console.log('Seeding complete.');
  console.log('---------------------------------------------');
  console.log('Test credentials (password for all): ' + SEED_PASSWORD);
  console.log('  Admin:     admin@fundsroom.com');
  console.log('  Sales:     sales@fundsroom.com');
  console.log('  Warehouse: warehouse@fundsroom.com');
  console.log('  Accounts:  accounts@fundsroom.com');
  console.log('---------------------------------------------');
}

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
