import { ShieldAlert } from 'lucide-react';
import { PriorityBadge } from '../ui/Badge';
import { SectionCard, NoneFound } from './Section';

export default function RisksSection({ analysis }) {
  const risks = analysis.risks || [];
  return (
    <SectionCard title="Project Risk Radar" description="Potential risks inferred from gaps, ambiguities, and conflicts in the requirements.">
      {risks.length === 0 ? (
        <NoneFound>No material risks were identified in this analysis.</NoneFound>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {risks.map((risk, index) => (
            <li key={`${risk.title}-${index}`} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <h3 className="font-semibold">{risk.title}</h3>
                <PriorityBadge priority={risk.severity} />
              </div>
              <p className="mt-3 text-sm"><strong>Cause:</strong> {risk.cause}</p>
              <p className="mt-1 text-sm"><strong>Potential impact:</strong> {risk.impact}</p>
              {risk.mitigation && <p className="mt-2 text-sm text-navy-500"><strong className="text-navy-700">Mitigation to consider:</strong> {risk.mitigation}</p>}
              <p className="mt-2 text-xs text-navy-400">
                {risk.evidenceStatus === 'verified' ? 'Evidence in client text' : 'AI-inferred risk; validate before treating as fact'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
