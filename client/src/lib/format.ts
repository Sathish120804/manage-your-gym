import dayjs from 'dayjs';

export function formatCurrency(
  amount: number | null | undefined,
  currency = 'INR',
  symbol = '₹'
): string {
  const val = typeof amount === 'number' ? amount : 0;
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(val);
  } catch {
    return `${symbol}${val.toLocaleString('en-IN')}`;
  }
}

export function formatDate(date?: string | Date | null, fmt = 'DD MMM YYYY'): string {
  if (!date) return '—';
  const d = dayjs(date);
  return d.isValid() ? d.format(fmt) : '—';
}

export function formatDateTime(date?: string | Date | null): string {
  return formatDate(date, 'DD MMM YYYY, hh:mm A');
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
