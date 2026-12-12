import { CheckCircle2, HelpCircle, CircleSlash } from 'lucide-react';
import Badge from '../ui/Badge';
import { SectionCard, NoneFound } from './Section';

const COLUMNS = [
  { key: 'confirmed', title: 'Confirmed', hint: 'Clearly stated by the client.', icon: CheckCircle2, color: 'text-emerald-600', tone: 'confirmed' },
  { key: 'unclear', title: 'Unclear', hint: 'Mentioned, but open to interpretation.', icon: HelpCircle, color: 'text-amber-600', tone: 'unclear' },
  { key: 'missing', title: 'Missing Information', hint: 'Needed but not provided.', icon: CircleSlash, color: 'text-blush-600', tone: 'missing' },
];

export default function ClassificationSection({ analysis }) {
  return (
    <SectionCard title="Smart Requirement Classification" description="See what is settled, what needs a second look, and what is absent.">
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map(({ key, title, hint, icon: Icon, color, tone }) => {
          const list = analysis.classification[key];
          return (
            <div key={key} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center gap-2">
                <Icon className={`h-5 w-5 ${color}`} aria-hidden="true" />
                <h3 className="text-sm font-bold">{title}</h3>
                <Badge tone={tone}>{list.length}</Badge>
              </div>
              <p className="mb-3 mt-1 text-xs text-navy-500">{hint}</p>
              {list.length === 0 ? (
                <NoneFound>Nothing in this category.</NoneFound>
              ) : (
                <ul className="space-y-2">
                  {list.map((i, idx) => (
                  <li key={i.requirementId || idx} className="text-sm leading-snug">
                    {i.requirementId && (
                      <code className="mb-1 block w-fit rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-navy-700">
                        {i.requirementId}
                      </code>
                    )}
                      {i.text}
                      {i.note && <p className="mt-0.5 text-xs text-navy-500">{i.note}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}
