import React from 'react';
import { cn } from '@/lib/format';

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'purple';

const styles: Record<BadgeVariant, string> = {
  default: 'bg-slate-100 text-slate-700 border-slate-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  purple: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

export function Badge({
  variant = 'default',
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize whitespace-nowrap',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

const STATUS_MAP: Record<string, BadgeVariant> = {
  active: 'success',
  paid: 'success',
  converted: 'success',
  checked_in: 'success',
  completed: 'success',
  checked_out: 'default',
  partially_paid: 'warning',
  pending: 'warning',
  frozen: 'info',
  trial: 'info',
  contacted: 'info',
  interested: 'purple',
  new: 'purple',
  upgraded: 'purple',
  expired: 'danger',
  suspended: 'danger',
  cancelled: 'danger',
  failed: 'danger',
  refunded: 'warning',
  lost: 'danger',
  inactive: 'default',
  archived: 'default',
};

export function StatusBadge({ status }: { status?: string }) {
  const s = (status || 'unknown').toLowerCase();
  const variant = STATUS_MAP[s] || 'default';
  return <Badge variant={variant}>{s.replace(/_/g, ' ')}</Badge>;
}
