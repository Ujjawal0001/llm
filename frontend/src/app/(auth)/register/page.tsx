'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, Lock, Mail, User } from 'lucide-react';
import { ApiClientError } from '@/lib/apiClient';
import { useAuth } from '@/lib/authContext';
import type { SupportedCurrency } from '@/types/api';

const CURRENCIES: SupportedCurrency[] = ['INR', 'USD', 'EUR', 'GBP'];

export default function RegisterPage() {
  const router = useRouter();
  const { status, register } = useAuth();
  const [organizationName, setOrganizationName] = useState('');
  const [currency, setCurrency] = useState<SupportedCurrency>('INR');
  const [gstin, setGstin] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === 'authenticated') {
      router.replace('/');
    }
  }, [status, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (organizationName.trim().length < 2 || name.trim().length < 2) {
      setErrorMessage('Organization name and full name must each be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        organizationName: organizationName.trim(),
        currency,
        ...(gstin.trim() ? { gstin: gstin.trim().toUpperCase() } : {}),
        name: name.trim(),
        email: email.trim(),
        password,
      });
      router.replace('/');
    } catch (err) {
      if (err instanceof ApiClientError) {
        const firstDetail = Array.isArray(err.details)
          ? (err.details as Array<{ message?: string }>)[0]?.message
          : undefined;
        setErrorMessage(firstDetail ? `${err.message}: ${firstDetail}` : err.message);
      } else {
        setErrorMessage('Unable to register workspace right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-navy-950 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 shadow-lg shadow-brand-600/25">
            <Building2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight text-white">LedgerMind</p>
            <p className="text-xs text-slate-400">AI Financial Operations Platform</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-navy-900/90 p-6 shadow-2xl shadow-black/40 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Create your organization workspace
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Set up your multi-tenant financial ledger and owner account.
          </p>

          {errorMessage ? (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {errorMessage}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="organizationName" className="block text-xs font-medium text-slate-300">
                  Business / Organization Name
                </label>
                <div className="relative mt-1.5">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="organizationName"
                    name="organizationName"
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="Acme Financials Pvt Ltd"
                    className="w-full rounded-lg border border-slate-700/80 bg-navy-950 py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="currency" className="block text-xs font-medium text-slate-300">
                  Currency
                </label>
                <select
                  id="currency"
                  name="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2.5 text-sm text-slate-100 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                >
                  {CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="gstin" className="block text-xs font-medium text-slate-300">
                GSTIN <span className="text-slate-500">(optional)</span>
              </label>
              <input
                id="gstin"
                name="gstin"
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="27AAPFU0939F1ZV"
                className="mt-1.5 w-full rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2.5 font-mono text-sm uppercase text-slate-100 placeholder-slate-500 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="block text-xs font-medium text-slate-300">
                  Your Full Name
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Riya Sharma"
                    className="w-full rounded-lg border border-slate-700/80 bg-navy-950 py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-medium text-slate-300">
                  Work Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="riya@acme.com"
                    className="w-full rounded-lg border border-slate-700/80 bg-navy-950 py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, upper, lower & number"
                  className="w-full rounded-lg border border-slate-700/80 bg-navy-950 py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || status === 'loading'}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Creating workspace...' : 'Create workspace'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-slate-800/80 pt-5 text-xs text-slate-400">
            <span>Already have an account?</span>
            <Link
              href="/login"
              className="font-medium text-brand-400 transition hover:text-brand-300"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
