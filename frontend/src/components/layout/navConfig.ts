import { ComponentType, SVGProps } from 'react';
import { Role } from '../../types';
import {
  IconChallan,
  IconCustomers,
  IconDashboard,
  IconFollowUp,
  IconProducts,
  IconSettings,
  IconStock,
  IconUsers,
} from '../icons';

export interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  roles: Role[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const ALL_ROLES: Role[] = ['ADMIN', 'SALES', 'WAREHOUSE', 'ACCOUNTS'];

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: IconDashboard, roles: ALL_ROLES }],
  },
  {
    label: 'CRM',
    items: [
      { to: '/customers', label: 'Customers', icon: IconCustomers, roles: ['ADMIN', 'SALES', 'ACCOUNTS'] },
      { to: '/follow-ups', label: 'Follow-ups', icon: IconFollowUp, roles: ['ADMIN', 'SALES'] },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { to: '/products', label: 'Products', icon: IconProducts, roles: ALL_ROLES },
      { to: '/stock-movements', label: 'Stock', icon: IconStock, roles: ALL_ROLES },
    ],
  },
  {
    label: 'Sales',
    items: [{ to: '/challans', label: 'Challans', icon: IconChallan, roles: ALL_ROLES }],
  },
  {
    label: 'Admin',
    items: [
      { to: '/users', label: 'Users', icon: IconUsers, roles: ['ADMIN'] },
      { to: '/settings', label: 'Settings', icon: IconSettings, roles: ALL_ROLES },
    ],
  },
];
