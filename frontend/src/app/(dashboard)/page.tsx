'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  FileSpreadsheet,
  Receipt,
  RefreshCw,
  Users,
} from 'lucide-react';
import { RevenueExpenseChart } from '@/components/charts/RevenueExpenseChart';
import {
  EmptyState,
  ErrorState,
  KpiSkeleton,
  PanelSkeleton,
} from '@/components/ui/States';
import { ApiClientError, apiFetch } from '@/lib/apiClient';
import { formatMinorCurrency, formatRelativeTime } from '@/lib/formatters';
import type { DashboardOverviewDto } from '@/types/api';

export default function DashboardOverviewPage() {
  const [overview, setOverview] = useState<DashboardOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<DashboardOverviewDto>('/api/v1/dashboard/overview');
      setOverview(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load dashboard overview from backend.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiSkeleton />
          <KpiSkeleton />
          <KpiSkeleton />
          <KpiSkeleton />
        </div>
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <PanelSkeleton rows={5} />
          </div>
          <PanelSkeleton rows={5} />
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <ErrorState
        title="Could not load financial overview"
        message={error ?? 'Unexpected empty response'}
        onRetry={() => void loadOverview()}
      />
    );
  }

  const { currency, kpis, monthlySeries, vendorOverview, recentActivity } = overview;

  const kpiCards = [
    {
      title: 'Total Invoices',
      value: formatMinorCurrency(kpis.totalInvoices.totalMinor, currency),
      subtitle: `${kpis.totalInvoices.count} invoice${kpis.totalInvoices.count === 1 ? '' : 's'} recorded`,
      icon: FileSpreadsheet,
      accent: 'text-brand-400 bg-brand-500/15 border-brand-500/20',
    },
    {
      title: 'Total Expenses',
      value: formatMinorCurrency(kpis.totalExpenses.totalMinor, currency),
      subtitle: `${kpis.totalExpenses.count} expense${kpis.totalExpenses.count === 1 ? '' : 's'} recorded`,
      icon: Receipt,
      accent: 'text-sky-400 bg-sky-500/15 border-sky-500/20',
    },
    {
      title: 'Pending Payments',
      value: formatMinorCurrency(kpis.pendingPayments.totalMinor, currency),
      subtitle: `${kpis.pendingPayments.count} open invoice${kpis.pendingPayments.count === 1 ? '' : 's'}`,
      icon: Clock,
      accent: 'text-amber-400 bg-amber-500/15 border-amber-500/20',
    },
    {
      title: 'Reconciliation Issues',
      value: String(kpis.reconciliationIssues.count),
      subtitle:
        kpis.reconciliationIssues.count === 0
          ? 'All checked records aligned'
          : 'Mismatches requiring review',
      icon: AlertTriangle,
      accent:
        kpis.reconciliationIssues.count === 0
          ? 'text-emerald-400 bg-emerald-500/15 border-emerald-500/20'
          : 'text-rose-400 bg-rose-500/15 border-rose-500/20',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-400">
            Live organization ledger metrics backed by MongoDB Atlas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-navy-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh data
        </button>
      </div>

      {/* KPI Row */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-xl border border-slate-800/80 bg-navy-900/75 p-5 transition hover:border-slate-700/80"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {card.title}
                </span>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border ${card.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-4 font-mono text-2xl font-semibold tracking-tight tabular-nums text-white">
                {card.value}
              </p>
              <p className="mt-1.5 text-xs text-slate-400">{card.subtitle}</p>
            </div>
          );
        })}
      </section>

      {/* Chart + Recent Activity */}
      <section className="grid gap-6 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-800/80 bg-navy-900/75 p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Revenue &amp; Expense Trend
              </h2>
              <p className="text-xs text-slate-400">
                6-month deterministic ledger summary ({currency})
              </p>
            </div>
          </div>
          <RevenueExpenseChart data={monthlySeries} currency={currency} />
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-navy-900/75 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Recent Activity</h2>
              <p className="text-xs text-slate-400">Workspace &amp; audit events</p>
            </div>
            <Activity className="h-4 w-4 text-brand-400" />
          </div>

          {recentActivity.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No activity yet"
              description="Workspace updates, member invites, and financial actions will appear here."
            />
          ) : (
            <ul className="space-y-3">
              {recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-slate-800/70 bg-navy-950/50 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-200">
                      {item.actorName}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {item.summary}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Vendor Overview */}
      <section className="rounded-xl border border-slate-800/80 bg-navy-900/75 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Vendor Overview</h2>
            <p className="text-xs text-slate-400">
              Top suppliers ranked by invoiced spend
            </p>
          </div>
          <Link
            href="/vendors"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-400 hover:text-brand-300"
          >
            Manage vendors
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {vendorOverview.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No vendors registered yet"
            description="Once suppliers are added in Phase 4, top vendor spend and invoice counts will appear here."
            action={
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-brand-500"
              >
                Review organization settings
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                  <th className="pb-3 font-medium">Vendor</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Invoices</th>
                  <th className="pb-3 text-right font-medium">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {vendorOverview.map((vendor) => (
                  <tr key={vendor.id} className="text-slate-200">
                    <td className="py-3 font-medium">{vendor.name}</td>
                    <td className="py-3">
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                        {vendor.status}
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums">
                      {vendor.invoiceCount}
                    </td>
                    <td className="py-3 text-right font-mono font-medium tabular-nums text-white">
                      {formatMinorCurrency(vendor.totalSpendMinor, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
