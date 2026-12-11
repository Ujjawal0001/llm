'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMinorCurrency, formatShortCurrencyAxis } from '@/lib/formatters';
import type { MonthlyChartPoint } from '@/types/api';

interface RevenueExpenseChartProps {
  data: MonthlyChartPoint[];
  currency: string;
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

function CustomChartTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
  currency: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-700/80 bg-navy-900/95 px-3.5 py-2.5 shadow-xl">
      <p className="text-xs font-semibold text-slate-200">{label}</p>
      <div className="mt-1.5 space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium tabular-nums text-white">
              {formatMinorCurrency(Number(entry.value ?? 0), currency)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RevenueExpenseChart({ data, currency }: RevenueExpenseChartProps) {
  const hasAnyValues = data.some(
    (point) => point.revenueMinor > 0 || point.expensesMinor > 0,
  );

  return (
    <div className="relative h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
          <XAxis
            dataKey="month"
            stroke="#64748B"
            fontSize={12}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#64748B"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val: number) => formatShortCurrencyAxis(val, currency)}
          />
          <Tooltip content={<CustomChartTooltip currency={currency} />} />
          <Legend
            wrapperStyle={{ fontSize: '12px', paddingTop: '10px', color: '#CBD5E1' }}
          />
          <Area
            type="monotone"
            dataKey="revenueMinor"
            name="Invoices / Revenue"
            stroke="#3B82F6"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#revenueFill)"
          />
          <Area
            type="monotone"
            dataKey="expensesMinor"
            name="Expenses"
            stroke="#38BDF8"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#expenseFill)"
          />
        </AreaChart>
      </ResponsiveContainer>

      {!hasAnyValues ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
          <div className="rounded-lg border border-slate-700/80 bg-navy-900/90 px-4 py-2 text-center shadow-lg">
            <p className="text-xs font-medium text-slate-200">
              No invoice or expense transactions yet
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Monthly trends will populate automatically as records are added.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
