const TONES = {
  critical: 'bg-blush-100 text-blush-600 border-blush-200',
  high: 'bg-orange-50 text-orange-700 border-orange-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-sky-100 text-sky-700 border-sky-200',
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  unclear: 'bg-amber-50 text-amber-700 border-amber-200',
  missing: 'bg-blush-100 text-blush-600 border-blush-200',
  neutral: 'bg-slate-50 text-navy-700 border-slate-200',
};

export default function Badge({ tone = 'neutral', children }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone] || TONES.neutral}`}>
      {children}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const label = priority.charAt(0).toUpperCase() + priority.slice(1);
  return <Badge tone={priority}>{label}</Badge>;
}
