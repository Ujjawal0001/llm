const LOCALE_BY_CURRENCY: Record<string, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
};

export function formatMinorCurrency(amountMinor: number, currency = 'INR'): string {
  const locale = LOCALE_BY_CURRENCY[currency] ?? 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function formatShortCurrencyAxis(amountMinor: number, currency = 'INR'): string {
  const major = amountMinor / 100;
  const symbol =
    currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  if (Math.abs(major) >= 100000) {
    return `${symbol}${(major / 1000).toFixed(0)}k`;
  }
  if (Math.abs(major) >= 1000) {
    return `${symbol}${(major / 1000).toFixed(1)}k`;
  }
  return `${symbol}${major.toFixed(0)}`;
}

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const diffSeconds = Math.round((Date.now() - date.getTime()) / 1000);

  if (Number.isNaN(diffSeconds)) {
    return '';
  }
  if (diffSeconds < 60) {
    return 'Just now';
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
