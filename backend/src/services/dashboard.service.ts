import mongoose, { Types } from 'mongoose';
import { OrganizationModel } from '../models/organization.model.js';
import { ActivityLogModel } from '../models/activityLog.model.js';
import { AppError } from '../utils/appError.js';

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
  createdAt: Date;
}

export interface DashboardOverviewDto {
  currency: string;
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

function getRecentMonthBuckets(monthCount = 6): Array<{ key: string; label: string; start: Date }> {
  const now = new Date();
  const buckets: Array<{ key: string; label: string; start: Date }> = [];

  for (let offset = monthCount - 1; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const label = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    buckets.push({ key: `${year}-${month}`, label, start: d });
  }

  return buckets;
}

/**
 * Aggregates real organization-scoped financial metrics, vendor summaries, and recent
 * activity directly from MongoDB Atlas without fabricating placeholder numbers.
 */
export async function getDashboardOverview(
  organizationId: string,
): Promise<DashboardOverviewDto> {
  const orgObjectId = new Types.ObjectId(organizationId);
  const organization = await OrganizationModel.findById(orgObjectId);
  if (!organization) {
    throw AppError.notFound('Organization not found');
  }

  const db = mongoose.connection.db;
  if (!db) {
    throw AppError.internal('Database connection is not initialized');
  }

  const buckets = getRecentMonthBuckets(6);
  const earliestMonthStart = buckets[0]?.start ?? new Date();

  const [
    invoiceAgg,
    expenseAgg,
    pendingAgg,
    reconciliationCount,
    monthlyInvoiceAgg,
    monthlyExpenseAgg,
    vendorRows,
    activityDocs,
  ] = await Promise.all([
    db
      .collection('invoices')
      .aggregate<{ count: number; totalMinor: number }>([
        { $match: { organizationId: orgObjectId } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalMinor: { $sum: { $ifNull: ['$totalMinor', 0] } },
          },
        },
      ])
      .toArray(),
    db
      .collection('expenses')
      .aggregate<{ count: number; totalMinor: number }>([
        { $match: { organizationId: orgObjectId } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalMinor: { $sum: { $ifNull: ['$amountMinor', 0] } },
          },
        },
      ])
      .toArray(),
    db
      .collection('invoices')
      .aggregate<{ count: number; totalMinor: number }>([
        {
          $match: {
            organizationId: orgObjectId,
            status: { $in: ['PENDING', 'PARTIALLY_PAID', 'OVERDUE', 'APPROVED'] },
          },
        },
        {
          $project: {
            remainingMinor: {
              $max: [
                0,
                {
                  $subtract: [
                    { $ifNull: ['$totalMinor', 0] },
                    { $ifNull: ['$paidMinor', 0] },
                  ],
                },
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalMinor: { $sum: '$remainingMinor' },
          },
        },
      ])
      .toArray(),
    db.collection('reconciliations').countDocuments({
      organizationId: orgObjectId,
      status: { $in: ['MISMATCHED', 'PARTIALLY_MATCHED', 'NEEDS_REVIEW'] },
    }),
    db
      .collection('invoices')
      .aggregate<{ _id: string; totalMinor: number }>([
        {
          $match: {
            organizationId: orgObjectId,
            issueDate: { $gte: earliestMonthStart },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$issueDate' } },
            totalMinor: { $sum: { $ifNull: ['$totalMinor', 0] } },
          },
        },
      ])
      .toArray(),
    db
      .collection('expenses')
      .aggregate<{ _id: string; totalMinor: number }>([
        {
          $match: {
            organizationId: orgObjectId,
            incurredAt: { $gte: earliestMonthStart },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$incurredAt' } },
            totalMinor: { $sum: { $ifNull: ['$amountMinor', 0] } },
          },
        },
      ])
      .toArray(),
    db
      .collection('vendors')
      .aggregate<{
        _id: Types.ObjectId;
        name: string;
        status?: string;
        invoiceCount: number;
        totalSpendMinor: number;
      }>([
        { $match: { organizationId: orgObjectId } },
        {
          $lookup: {
            from: 'invoices',
            let: { vendorId: '$_id' },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ['$organizationId', orgObjectId] },
                      { $eq: ['$vendorId', '$$vendorId'] },
                    ],
                  },
                },
              },
              {
                $group: {
                  _id: null,
                  count: { $sum: 1 },
                  totalMinor: { $sum: { $ifNull: ['$totalMinor', 0] } },
                },
              },
            ],
            as: 'invoiceStats',
          },
        },
        {
          $project: {
            name: 1,
            status: { $ifNull: ['$status', 'ACTIVE'] },
            invoiceCount: {
              $ifNull: [{ $arrayElemAt: ['$invoiceStats.count', 0] }, 0],
            },
            totalSpendMinor: {
              $ifNull: [{ $arrayElemAt: ['$invoiceStats.totalMinor', 0] }, 0],
            },
          },
        },
        { $sort: { totalSpendMinor: -1, name: 1 } },
        { $limit: 5 },
      ])
      .toArray(),
    ActivityLogModel.find({ organizationId: orgObjectId })
      .sort({ createdAt: -1 })
      .limit(10),
  ]);

  const invoiceTotals = invoiceAgg[0] ?? { count: 0, totalMinor: 0 };
  const expenseTotals = expenseAgg[0] ?? { count: 0, totalMinor: 0 };
  const pendingTotals = pendingAgg[0] ?? { count: 0, totalMinor: 0 };

  const invoiceMap = new Map(monthlyInvoiceAgg.map((entry) => [entry._id, entry.totalMinor]));
  const expenseMap = new Map(monthlyExpenseAgg.map((entry) => [entry._id, entry.totalMinor]));

  const monthlySeries: MonthlyChartPoint[] = buckets.map((bucket) => ({
    month: bucket.label,
    revenueMinor: invoiceMap.get(bucket.key) ?? 0,
    expensesMinor: expenseMap.get(bucket.key) ?? 0,
  }));

  return {
    currency: organization.currency,
    kpis: {
      totalInvoices: {
        count: invoiceTotals.count,
        totalMinor: invoiceTotals.totalMinor,
      },
      totalExpenses: {
        count: expenseTotals.count,
        totalMinor: expenseTotals.totalMinor,
      },
      pendingPayments: {
        count: pendingTotals.count,
        totalMinor: pendingTotals.totalMinor,
      },
      reconciliationIssues: {
        count: reconciliationCount,
      },
    },
    monthlySeries,
    vendorOverview: vendorRows.map((vendor) => ({
      id: vendor._id.toString(),
      name: vendor.name,
      status: vendor.status ?? 'ACTIVE',
      invoiceCount: vendor.invoiceCount,
      totalSpendMinor: vendor.totalSpendMinor,
    })),
    recentActivity: activityDocs.map((item) => ({
      id: item.id,
      actorName: item.actorName,
      action: item.action,
      resourceType: item.resourceType,
      summary: item.summary,
      createdAt: item.createdAt,
    })),
  };
}
