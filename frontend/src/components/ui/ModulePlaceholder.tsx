'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Layers } from 'lucide-react';
import { EmptyState } from '@/components/ui/States';

export function ModulePlaceholder({
  title,
  phase,
  description,
}: {
  title: string;
  phase: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-xl border border-slate-800/80 bg-navy-900/75 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <span className="rounded-full border border-brand-500/30 bg-brand-500/15 px-2.5 py-0.5 text-xs font-medium text-brand-400">
            {phase}
          </span>
        </div>
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title={`${title} module scheduled for ${phase}`}
          description={description}
          action={
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-brand-500"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Overview
            </Link>
          }
        />
      </div>
    </div>
  );
}
