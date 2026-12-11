export type UserRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type SupportedCurrency = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface UserDto {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  currency: SupportedCurrency;
  gstin?: string;
  isActive: boolean;
  createdAt: string;
}

export interface AuthSessionData {
  accessToken: string;
  user: UserDto;
  organization: OrganizationDto;
}

export interface MonthlyChartPoint {
  month: string;
  revenueMinor: number;
  expensesMinor: number;
}

export interface VendorSummaryItem {
  id: string;
  name: string;
  status: string;
  invoiceCount: number;
  totalSpendMinor: number;
}

export interface RecentActivityItem {
  id: string;
  actorName: string;
  action: string;
  resourceType: string;
  summary: string;
  createdAt: string;
}

export interface DashboardOverviewDto {
  currency: SupportedCurrency;
  kpis: {
    totalInvoices: { count: number; totalMinor: number };
    totalExpenses: { count: number; totalMinor: number };
    pendingPayments: { count: number; totalMinor: number };
    reconciliationIssues: { count: number };
  };
  monthlySeries: MonthlyChartPoint[];
  vendorOverview: VendorSummaryItem[];
  recentActivity: RecentActivityItem[];
}

export interface NotificationDto {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'WARNING' | 'ALERT' | 'SUCCESS';
  category: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface NotificationsResponseData {
  notifications: NotificationDto[];
  unreadCount: number;
}
