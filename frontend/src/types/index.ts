export type Role = 'ADMIN' | 'SALES' | 'WAREHOUSE' | 'ACCOUNTS';

export type CustomerType = 'RETAIL' | 'WHOLESALE' | 'DISTRIBUTOR';
export type CustomerStatus = 'LEAD' | 'ACTIVE' | 'INACTIVE';
export type StockMovementType = 'IN' | 'OUT';
export type ChallanStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
export type NotificationType =
  | 'LOW_STOCK'
  | 'FOLLOW_UP_DUE'
  | 'CHALLAN_CONFIRMED'
  | 'CHALLAN_CANCELLED'
  | 'STOCK_ACTIVITY';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface UserRecord extends AuthUser {
  isActive: boolean;
  createdAt: string;
}

export interface RefBrief {
  id: string;
  name: string;
}

export interface Customer {
  id: string;
  name: string;
  businessName: string;
  mobile: string;
  email: string | null;
  gstNumber: string | null;
  type: CustomerType;
  status: CustomerStatus;
  address: string | null;
  followUpDate: string | null;
  notes: string | null;
  createdById: string;
  createdBy?: RefBrief;
  createdAt: string;
  updatedAt: string;
  followUps?: CustomerFollowUp[];
  challans?: Challan[];
}

export interface CustomerFollowUp {
  id: string;
  customerId: string;
  note: string;
  followUpDate: string | null;
  createdById: string;
  createdBy?: RefBrief;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unitPrice: string | number;
  stock: number;
  minStock: number;
  location: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  product?: { id: string; name: string; sku: string };
  type: StockMovementType;
  quantity: number;
  reason: string;
  challanId: string | null;
  createdById: string;
  createdBy?: RefBrief;
  createdAt: string;
}

export interface ChallanItem {
  id: string;
  challanId: string;
  productId: string;
  product?: { id: string; name: string; sku: string };
  productName: string;
  productSku: string;
  unitPrice: string | number;
  quantity: number;
  lineTotal: string | number;
}

export interface Challan {
  id: string;
  challanNo: string;
  customerId: string;
  customer?: { id: string; name: string; businessName: string };
  status: ChallanStatus;
  totalQty: number;
  totalAmount: string | number;
  createdById: string;
  createdBy?: RefBrief;
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: ChallanItem[];
  stockMovements?: StockMovement[];
}

export interface NotificationRecord {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  link: string | null;
  createdAt: string;
}

export interface DashboardSummary {
  role: Role;
  totals: {
    totalCustomers: number;
    activeCustomers: number;
    totalProducts: number;
    totalStockValue: number;
    lowStockCount: number;
    draftChallans: number;
    confirmedChallans: number;
    todaysSales: string | number;
    todaysChallanCount: number;
  };
  lowStockProducts: Product[];
  recentChallans: Challan[];
  recentStockMovements: StockMovement[];
  upcomingFollowUps: Array<{ id: string; name: string; businessName: string; followUpDate: string | null }>;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiListResponse<T> {
  success: true;
  data: T[];
  meta: PaginationMeta;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorShape {
  success: false;
  message: string;
  errors?: Array<{ path: string; message: string }>;
}
