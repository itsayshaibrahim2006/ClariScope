import { useState } from 'react';
import { Crosshair } from 'lucide-react';
import Badge from '../ui/Badge';
import { SectionCard, NoneFound } from './Section';
import { splitAround } from '../../utils/helpers';

export default function TraceabilitySection({ analysis }) {
  const [selected, setSelected] = useState(null);
  const rows = analysis.traceability;
  const src = selected !== null ? rows[selected]?.source : '';
  const parts = src ? splitAround(analysis.requirementText, src) : null;

  return (
    <SectionCard
      title="Requirement Traceability"
      description="Select a requirement to see exactly where it appears in the original request."
    >
      {rows.length === 0 ? (
        <NoneFound>The analysis did not include source sentences, so requirements cannot be traced.</NoneFound>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <ul className="space-y-2">
            {rows.map((r, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-pressed={selected === i}
                  className={`w-full rounded-xl border p-3 text-left text-sm transition-colors ${selected === i ? 'border-sky-600 bg-sky-50' : 'border-slate-200 hover:bg-sky-50/60'}`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{r.text}</span>
                    {r.category && <Badge>{r.category}</Badge>}
                  </span>
                  <span className="mt-1.5 block text-xs italic text-navy-500">Source: “{r.source || 'not provided'}”</span>
                  {!r.source && <span className="mt-1 block text-xs font-semibold text-amber-700">Unverified AI interpretation</span>}
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-600">
                    <Crosshair className="h-3.5 w-3.5" aria-hidden="true" /> Trace in original request
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="lg:sticky lg:top-6 lg:self-start">
            <h3 className="mb-2 text-sm font-bold text-navy-700">Original request</h3>
            <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-sky-50/40 p-4 text-sm leading-relaxed">
              {selected === null && analysis.requirementText}
              {selected !== null && parts && <>{parts[0]}<mark className="rounded bg-blush-200 px-0.5">{parts[1]}</mark>{parts[2]}</>}
              {selected !== null && !parts && analysis.requirementText}
            </div>
            {selected !== null && !parts && (
              <p className="mt-2 text-xs font-medium text-blush-600" role="alert">
                This source sentence could not be located word-for-word in the submitted text. Verify it manually.
              </p>
            )}
            {!analysis.requirementText && <p className="mt-2 text-xs text-navy-500">The original request text was not returned by the server.</p>}
          </div>
        </div>
      )}
    </SectionCard>
  );
}
