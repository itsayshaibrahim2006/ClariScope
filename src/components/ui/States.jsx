import { AlertTriangle, Loader2 } from 'lucide-react';

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-sm text-navy-500" role="status">
      <Loader2 className="h-5 w-5 animate-spin text-sky-600" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-sky-50/40 px-6 py-12 text-center">
      {Icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-sky-100 text-sky-600">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      <h3 className="text-base font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-md text-sm text-navy-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Something went wrong' }) {
  return (
    <div className="rounded-2xl border border-blush-200 bg-blush-50 p-5" role="alert">
      <div className="flex gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-blush-600" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
          <p className="mt-1 text-sm text-navy-700">{error?.message || 'An unexpected error occurred.'}</p>
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn-secondary mt-3">
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
