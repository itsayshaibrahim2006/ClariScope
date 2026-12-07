import { Link2, LockKeyhole } from 'lucide-react';
import { SectionCard, NoneFound } from './Section';

export default function DependenciesSection({ analysis }) {
  const dependencies = analysis.dependencies || [];
  return (
    <SectionCard title="Requirement Dependencies" description="Dependencies that affect sequencing and decisions that may block progress.">
      {dependencies.length === 0 ? (
        <NoneFound>No dependency relationships were identified in this analysis.</NoneFound>
      ) : (
        <ul className="space-y-3">
          {dependencies.map((dependency, index) => (
            <li key={`${dependency.requirement}-${index}`} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <span>{dependency.requirement}</span>
                <Link2 className="h-4 w-4 text-sky-600" aria-label="depends on" />
                <span>{dependency.dependsOn}</span>
                {dependency.blocked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blush-100 px-2 py-1 text-xs text-blush-700">
                    <LockKeyhole className="h-3.5 w-3.5" /> Blocked
                  </span>
                )}
              </div>
              {dependency.rationale && <p className="mt-2 text-sm text-navy-500">{dependency.rationale}</p>}
              <p className="mt-2 text-xs text-navy-400">
                {dependency.evidenceStatus === 'verified' ? 'Evidence in client text' : 'AI-inferred dependency; confirm with the client'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
