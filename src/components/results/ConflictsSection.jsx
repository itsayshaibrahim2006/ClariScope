import { Swords } from 'lucide-react';
import { SectionCard, NoneFound } from './Section';

export default function ConflictsSection({ analysis }) {
  const conflicts = analysis.conflicts;
  return (
    <SectionCard title="Conflict Detection" description="Instructions that contradict each other and need a decision from the client.">
      {conflicts.length === 0 ? (
        <NoneFound>No conflicting instructions were found in this request.</NoneFound>
      ) : (
        <ul className="space-y-4">
          {conflicts.map((c, i) => (
            <li key={i} className="rounded-xl border border-slate-200 p-4">
              <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
                <p className="rounded-xl bg-sky-50 p-3 text-sm">“{c.a}”</p>
                <Swords className="mx-auto h-5 w-5 text-blush-600" aria-label="conflicts with" />
                <p className="rounded-xl bg-blush-50 p-3 text-sm">“{c.b}”</p>
              </div>
              {c.explanation && <p className="mt-3 text-sm text-navy-500"><strong className="text-navy-700">Conflict:</strong> {c.explanation}</p>}
              {c.clarification && <p className="mt-1 text-sm text-navy-500"><strong className="text-navy-700">Needs clarification:</strong> {c.clarification}</p>}
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
