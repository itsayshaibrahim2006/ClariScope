import { PriorityBadge } from '../ui/Badge';
import { SectionCard, NoneFound } from './Section';
import { CLARIFICATION_PRIORITIES } from '../../utils/normalizers';

export default function PrioritySection({ analysis }) {
  const all = analysis.clarifications.filter((question) => question.status === 'pending');
  return (
    <SectionCard title="Clarification Prioritisation" description="Open questions ranked by the impact the missing answer has on the project.">
      {all.length === 0 ? (
        <NoneFound>There are no open clarification questions.</NoneFound>
      ) : (
        <div className="space-y-6">
          {CLARIFICATION_PRIORITIES.map((p) => {
            const group = all.filter((q) => q.priority === p);
            if (!group.length) return null;
            return (
              <div key={p}>
                <div className="mb-2 flex items-center gap-2">
                  <PriorityBadge priority={p} />
                  <span className="text-xs text-navy-300">{group.length} question{group.length > 1 ? 's' : ''}</span>
                </div>
                <ul className="space-y-2">
                  {group.map((q, i) => (
                    <li key={i} className="rounded-xl border border-slate-200 p-3.5 text-sm">
                      <p className="font-semibold">{q.question}</p>
                      <p className="mt-1 text-navy-500"><strong className="text-navy-700">Why {p}:</strong> {q.reason || 'No explanation was provided.'}</p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}
