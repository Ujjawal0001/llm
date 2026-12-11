'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Info, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ApiClientError, apiFetch } from '@/lib/apiClient';
import { formatRelativeTime } from '@/lib/formatters';
import type { NotificationDto, NotificationsResponseData } from '@/types/api';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = useCallback(async () => {
    setError(null);
    try {
      const data = await apiFetch<NotificationsResponseData>('/api/v1/notifications');
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to load notifications',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  async function handleMarkRead(id: string) {
    try {
      const res = await apiFetch<{ notification: NotificationDto }>(
        `/api/v1/notifications/${id}/read`,
        { method: 'PATCH' },
      );
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? res.notification : item)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Keep UI responsive; user can retry
    }
  }

  async function handleMarkAllRead() {
    try {
      await apiFetch<{ modifiedCount: number }>('/api/v1/notifications/read-all', {
        method: 'POST',
      });
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Keep UI responsive
    }
  }

  function renderIcon(type: NotificationDto['type']) {
    if (type === 'WARNING' || type === 'ALERT') {
      return <AlertTriangle className="h-4 w-4 text-amber-400" />;
    }
    if (type === 'SUCCESS') {
      return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
    }
    return <Info className="h-4 w-4 text-brand-400" />;
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Toggle notifications"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-navy-900 text-slate-300 transition hover:border-slate-700 hover:text-white"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-800 bg-navy-900 shadow-2xl shadow-black/60 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-white">Notifications</p>
              <p className="text-xs text-slate-400">{unreadCount} unread</p>
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand-400 transition hover:bg-brand-500/10"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            ) : null}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70">
            {loading ? (
              <div className="space-y-2 p-4">
                <div className="h-12 animate-pulse rounded-lg bg-slate-800/60" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-800/60" />
              </div>
            ) : error ? (
              <div className="p-4 text-center text-xs text-rose-300">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={loadNotifications}
                  className="mt-2 text-brand-400 underline"
                >
                  Retry
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-400">
                No notifications yet. Activity alerts will appear here.
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start gap-3 px-4 py-3 transition ${
                    item.isRead ? 'bg-navy-900/40' : 'bg-brand-500/[0.04]'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">{renderIcon(item.type)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-slate-100">{item.title}</p>
                      <span className="shrink-0 text-[10px] text-slate-500">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      {item.message}
                    </p>
                    {!item.isRead ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(item.id)}
                        className="mt-1.5 text-[11px] font-medium text-brand-400 hover:text-brand-300"
                      >
                        Mark as read
                      </button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
