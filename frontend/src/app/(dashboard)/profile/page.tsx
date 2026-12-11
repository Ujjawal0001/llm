'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, LogOut, Mail, ShieldCheck, UserCircle2 } from 'lucide-react';
import { RoleBadge } from '@/components/ui/States';
import { useAuth } from '@/lib/authContext';

export default function ProfilePage() {
  const router = useRouter();
  const { user, organization, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  if (!user || !organization) {
    return null;
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      router.replace('/login');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-xl border border-slate-800/80 bg-navy-900/75 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600/20 text-brand-400">
              <UserCircle2 className="h-8 w-8" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-semibold text-white">{user.name}</h2>
                <RoleBadge role={user.role} />
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400">
                <Mail className="h-3.5 w-3.5" />
                {user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>

        <dl className="mt-6 grid gap-4 border-t border-slate-800 pt-6 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-800/70 bg-navy-950/50 p-4">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Building2 className="h-3.5 w-3.5 text-brand-400" />
              Organization
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-white">
              {organization.name}
            </dd>
            <dd className="mt-0.5 font-mono text-xs text-slate-400">
              Currency: {organization.currency}
              {organization.gstin ? ` · GSTIN: ${organization.gstin}` : ''}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-800/70 bg-navy-950/50 p-4">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-400" />
              Access &amp; Security
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-white">
              Role: {user.role}
            </dd>
            <dd className="mt-0.5 text-xs text-slate-400">
              Tenant-isolated JWT access token + HTTP-only refresh rotation active
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
