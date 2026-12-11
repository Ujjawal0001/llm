'use client';

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function KpiSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-800/80 bg-navy-900/70 p-5">
      <div className="flex items-center justify-between">
        <div className="h-3.5 w-24 rounded bg-slate-800" />
        <div className="h-9 w-9 rounded-lg bg-slate-800" />
      </div>
      <div className="mt-4 h-7 w-32 rounded bg-slate-800" />
      <div className="mt-2 h-3 w-20 rounded bg-slate-800/80" />
    </div>
  );
}

export function PanelSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse rounded-xl border border-slate-800/80 bg-navy-900/70 p-5">
      <div className="h-4 w-36 rounded bg-slate-800" />
      <div className="mt-2 h-3 w-52 rounded bg-slate-800/80" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="h-10 rounded-lg bg-slate-800/60" />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-navy-950/40 px-6 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-800/70 text-brand-400">
        {icon}
      </div>
      <h3 className="mt-3 text-sm font-medium text-slate-200">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Failed to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-rose-500/30 bg-rose-950/20 px-6 py-8 text-center"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-rose-200">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-rose-300/80">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const styles =
    role === 'OWNER'
      ? 'border-brand-500/40 bg-brand-500/15 text-brand-400'
      : role === 'ADMIN'
        ? 'border-indigo-400/30 bg-indigo-500/15 text-indigo-300'
        : 'border-slate-700 bg-slate-800/80 text-slate-300';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide ${styles}`}
    >
      {role}
    </span>
  );
}
