'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bot,
  Building2,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FileUp,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Receipt,
  Settings,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { RoleBadge } from '@/components/ui/States';
import { useAuth } from '@/lib/authContext';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', href: '/', icon: LayoutDashboard },
      { label: 'Invoices', href: '/invoices', icon: FileSpreadsheet, badge: 'P4' },
      { label: 'Expenses', href: '/expenses', icon: Receipt, badge: 'P4' },
      { label: 'Vendors', href: '/vendors', icon: Users, badge: 'P4' },
      { label: 'Purchase Orders', href: '/purchase-orders', icon: PackageCheck, badge: 'P4' },
      { label: 'Payments', href: '/payments', icon: CreditCard, badge: 'P4' },
    ],
  },
  {
    title: 'AI & Controls',
    items: [
      { label: 'Document AI', href: '/documents', icon: FileUp, badge: 'P5' },
      { label: 'Reconciliation', href: '/reconciliation', icon: FileCheck2, badge: 'P6' },
      { label: 'AI Assistant', href: '/assistant', icon: Bot, badge: 'P7' },
      { label: 'Analytics & Reports', href: '/reports', icon: BarChart3, badge: 'P9' },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { label: 'Organization Settings', href: '/settings', icon: Settings },
      { label: 'User Profile', href: '/profile', icon: UserCircle2 },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Financial Overview',
  '/invoices': 'Invoices',
  '/expenses': 'Expenses',
  '/vendors': 'Vendors',
  '/purchase-orders': 'Purchase Orders',
  '/payments': 'Payments',
  '/documents': 'Document Processing AI',
  '/reconciliation': '3-Way Reconciliation',
  '/assistant': 'AI Financial Assistant',
  '/reports': 'Analytics & Reports',
  '/settings': 'Organization Settings',
  '/profile': 'User Profile',
};

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, user, organization, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
    }
  }, [status, router]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      router.replace('/login');
    } finally {
      setLoggingOut(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-navy-950 px-4">
        <div className="flex h-11 w-11 animate-pulse items-center justify-center rounded-xl bg-brand-600/80 shadow-lg shadow-brand-600/20">
          <Building2 className="h-5 w-5 text-white" />
        </div>
        <p className="mt-4 text-sm font-medium text-slate-300">
          Verifying workspace session...
        </p>
      </div>
    );
  }

  if (status === 'unauthenticated' || !user || !organization) {
    return null;
  }

  const pageTitle = ROUTE_TITLES[pathname] ?? 'LedgerMind';
  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="flex min-h-screen bg-navy-950 text-slate-100">
      {/* Mobile / Tablet backdrop */}
      {sidebarOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      ) : null}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-800/80 bg-navy-900 transition-transform duration-200 lg:static lg:translate-x-0 lg:visible lg:pointer-events-auto ${
          sidebarOpen
            ? 'translate-x-0 visible pointer-events-auto'
            : '-translate-x-full invisible pointer-events-none'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 shadow-md shadow-brand-600/25">
              <Building2 className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">LedgerMind</p>
              <p className="text-[11px] text-slate-400">Financial Ops AI</p>
            </div>
          </Link>
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </p>
              <ul className="mt-2 space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                          isActive
                            ? 'bg-brand-600/15 text-brand-400 ring-1 ring-inset ring-brand-500/30'
                            : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 ${
                              isActive ? 'text-brand-400' : 'text-slate-400'
                            }`}
                          />
                          <span>{item.label}</span>
                        </span>
                        {item.badge ? (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-800/80 p-3">
          <div className="rounded-xl border border-slate-800 bg-navy-950/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-medium text-slate-200">
                {organization.name}
              </p>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-brand-400">
                {organization.currency}
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-400">{user.email}</p>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-navy-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              {loggingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800/80 bg-navy-950/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-navy-900 text-slate-300 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-navy-900 px-3 py-1.5 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="max-w-[140px] truncate text-xs font-medium text-slate-200">
                {organization.name}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {organization.currency}
              </span>
            </div>

            <NotificationBell />

            <Link
              href="/profile"
              className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-navy-900 px-2.5 py-1.5 transition hover:border-slate-700"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600/20 text-xs font-semibold text-brand-400">
                {initials || 'U'}
              </span>
              <span className="hidden text-left md:block">
                <span className="block max-w-[110px] truncate text-xs font-medium text-slate-100">
                  {user.name}
                </span>
              </span>
              <span className="hidden sm:inline-flex">
                <RoleBadge role={user.role} />
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
