import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-navy-950 px-4 text-center text-slate-100">
      <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-400">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        The LedgerMind page you requested does not exist or has been moved.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-500"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
