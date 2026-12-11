'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, ShieldAlert, UserPlus, Users } from 'lucide-react';
import { ErrorState, PanelSkeleton, RoleBadge } from '@/components/ui/States';
import { ApiClientError, apiFetch } from '@/lib/apiClient';
import { useAuth } from '@/lib/authContext';
import type { OrganizationDto, SupportedCurrency, UserDto } from '@/types/api';

const CURRENCIES: SupportedCurrency[] = ['INR', 'USD', 'EUR', 'GBP'];

export default function OrganizationSettingsPage() {
  const { user, organization, setOrganization } = useAuth();
  const canManage = user?.role === 'OWNER' || user?.role === 'ADMIN';
  const isOwner = user?.role === 'OWNER';

  const [orgName, setOrgName] = useState(organization?.name ?? '');
  const [currency, setCurrency] = useState<SupportedCurrency>(
    organization?.currency ?? 'INR',
  );
  const [gstin, setGstin] = useState(organization?.gstin ?? '');
  const [savingOrg, setSavingOrg] = useState(false);
  const [orgFeedback, setOrgFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [members, setMembers] = useState<UserDto[]>([]);
  const [membersLoading, setMembersLoading] = useState(canManage);
  const [membersError, setMembersError] = useState<string | null>(null);

  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberRole, setMemberRole] = useState<'ADMIN' | 'MEMBER'>('MEMBER');
  const [addingMember, setAddingMember] = useState(false);
  const [memberFormMessage, setMemberFormMessage] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (organization) {
      setOrgName(organization.name);
      setCurrency(organization.currency);
      setGstin(organization.gstin ?? '');
    }
  }, [organization]);

  const loadMembers = useCallback(async () => {
    if (!canManage) {
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    setMembersError(null);
    try {
      const res = await apiFetch<{ members: UserDto[] }>(
        '/api/v1/organizations/members',
      );
      setMembers(res.members);
    } catch (err) {
      setMembersError(
        err instanceof ApiClientError ? err.message : 'Unable to load members.',
      );
    } finally {
      setMembersLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  async function handleSaveOrganization(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOrgFeedback(null);
    setSavingOrg(true);

    try {
      const res = await apiFetch<{ organization: OrganizationDto }>(
        '/api/v1/organizations/current',
        {
          method: 'PATCH',
          body: {
            name: orgName.trim(),
            currency,
            ...(gstin.trim() ? { gstin: gstin.trim().toUpperCase() } : {}),
          },
        },
      );
      setOrganization(res.organization);
      setOrgFeedback({
        type: 'success',
        message: 'Organization settings updated and synced to MongoDB Atlas.',
      });
    } catch (err) {
      setOrgFeedback({
        type: 'error',
        message:
          err instanceof ApiClientError
            ? err.message
            : 'Failed to update organization settings.',
      });
    } finally {
      setSavingOrg(false);
    }
  }

  async function handleAddMember(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMemberFormMessage(null);
    setAddingMember(true);

    try {
      const res = await apiFetch<{ member: UserDto }>('/api/v1/organizations/members', {
        method: 'POST',
        body: {
          name: memberName.trim(),
          email: memberEmail.trim(),
          password: memberPassword,
          role: memberRole,
        },
      });
      setMembers((prev) => [res.member, ...prev]);
      setMemberName('');
      setMemberEmail('');
      setMemberPassword('');
      setMemberRole('MEMBER');
      setMemberFormMessage({
        type: 'success',
        message: `Added ${res.member.name} to the organization.`,
      });
    } catch (err) {
      setMemberFormMessage({
        type: 'error',
        message:
          err instanceof ApiClientError ? err.message : 'Unable to add team member.',
      });
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRoleChange(memberId: string, nextRole: 'ADMIN' | 'MEMBER') {
    setMemberFormMessage(null);
    try {
      const res = await apiFetch<{ member: UserDto }>(
        `/api/v1/organizations/members/${memberId}/role`,
        {
          method: 'PATCH',
          body: { role: nextRole },
        },
      );
      setMembers((prev) =>
        prev.map((item) => (item.id === memberId ? res.member : item)),
      );
    } catch (err) {
      setMemberFormMessage({
        type: 'error',
        message:
          err instanceof ApiClientError ? err.message : 'Failed to update member role.',
      });
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Organization Profile Card */}
      <section className="rounded-xl border border-slate-800/80 bg-navy-900/75 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600/15 text-brand-400">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Organization Profile</h2>
              <p className="text-xs text-slate-400">
                Manage workspace identity, default ledger currency, and tax identifier.
              </p>
            </div>
          </div>
          <span className="rounded-md border border-slate-800 bg-navy-950 px-2.5 py-1 font-mono text-xs text-slate-400">
            {organization?.slug}
          </span>
        </div>

        {!canManage ? (
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
            Only organization OWNER or ADMIN accounts can modify organization settings.
          </div>
        ) : null}

        {orgFeedback ? (
          <div
            role="status"
            className={`mt-5 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              orgFeedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-950/25 text-emerald-200'
                : 'border-rose-500/30 bg-rose-950/25 text-rose-200'
            }`}
          >
            {orgFeedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : null}
            {orgFeedback.message}
          </div>
        ) : null}

        <form onSubmit={handleSaveOrganization} className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="orgName" className="block text-xs font-medium text-slate-300">
              Organization Name
            </label>
            <input
              id="orgName"
              type="text"
              disabled={!canManage}
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-brand-500 disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="orgCurrency" className="block text-xs font-medium text-slate-300">
              Ledger Currency
            </label>
            <select
              id="orgCurrency"
              disabled={!canManage}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
              className="mt-1.5 w-full rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-brand-500 disabled:opacity-60"
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="orgGstin" className="block text-xs font-medium text-slate-300">
              GSTIN <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="orgGstin"
              type="text"
              disabled={!canManage}
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              placeholder="27AAPFU0939F1ZV"
              className="mt-1.5 w-full rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2 font-mono text-sm uppercase text-slate-100 outline-none focus:border-brand-500 disabled:opacity-60"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={!canManage || savingOrg}
              className="w-full rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingOrg ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </section>

      {/* Team Members */}
      {canManage ? (
        <section className="rounded-xl border border-slate-800/80 bg-navy-900/75 p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600/15 text-brand-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Team Members</h2>
              <p className="text-xs text-slate-400">
                Add users to this organization and manage role-based permissions.
              </p>
            </div>
          </div>

          {memberFormMessage ? (
            <div
              className={`mt-4 rounded-lg border px-3.5 py-2.5 text-xs ${
                memberFormMessage.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-950/25 text-emerald-200'
                  : 'border-rose-500/30 bg-rose-950/25 text-rose-200'
              }`}
            >
              {memberFormMessage.message}
            </div>
          ) : null}

          <form
            onSubmit={handleAddMember}
            className="mt-5 grid gap-3 rounded-xl border border-slate-800 bg-navy-950/60 p-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Full name"
              className="rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-brand-500"
            />
            <input
              type="email"
              required
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="member@company.com"
              className="rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-brand-500"
            />
            <input
              type="password"
              required
              value={memberPassword}
              onChange={(e) => setMemberPassword(e.target.value)}
              placeholder="Temp password"
              className="rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-brand-500"
            />
            <select
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value as 'ADMIN' | 'MEMBER')}
              className="rounded-lg border border-slate-700/80 bg-navy-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-brand-500"
            >
              <option value="MEMBER">MEMBER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <button
              type="submit"
              disabled={addingMember}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-brand-500 disabled:opacity-60"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {addingMember ? 'Adding...' : 'Add member'}
            </button>
          </form>

          <div className="mt-5">
            {membersLoading ? (
              <PanelSkeleton rows={3} />
            ) : membersError ? (
              <ErrorState message={membersError} onRetry={() => void loadMembers()} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                      <th className="pb-3 font-medium">Name</th>
                      <th className="pb-3 font-medium">Email</th>
                      <th className="pb-3 font-medium">Role</th>
                      {isOwner ? <th className="pb-3 text-right font-medium">Access</th> : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {members.map((member) => (
                      <tr key={member.id} className="text-slate-200">
                        <td className="py-3 font-medium">{member.name}</td>
                        <td className="py-3 text-xs text-slate-400">{member.email}</td>
                        <td className="py-3">
                          <RoleBadge role={member.role} />
                        </td>
                        {isOwner ? (
                          <td className="py-3 text-right">
                            {member.role === 'OWNER' || member.id === user?.id ? (
                              <span className="text-xs text-slate-500">Locked</span>
                            ) : (
                              <select
                                aria-label={`Role for ${member.name}`}
                                value={member.role}
                                onChange={(e) =>
                                  void handleRoleChange(
                                    member.id,
                                    e.target.value as 'ADMIN' | 'MEMBER',
                                  )
                                }
                                className="rounded-md border border-slate-700 bg-navy-950 px-2 py-1 text-xs text-slate-200"
                              >
                                <option value="MEMBER">MEMBER</option>
                                <option value="ADMIN">ADMIN</option>
                              </select>
                            )}
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
