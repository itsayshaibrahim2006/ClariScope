import { useState } from 'react';
import { Crosshair } from 'lucide-react';
import Badge from '../ui/Badge';
import { SectionCard, NoneFound } from './Section';
import { splitAround } from '../../utils/helpers';

function findExactSentence(text, source) {
  const normalize = (value) => value.replace(/\s+/g, ' ').trim();
  const candidate = normalize(source || '');
  if (!candidate) return '';
  return text
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((sentence) => sentence.trim())
    .find((sentence) => normalize(sentence) === candidate) || '';
}

export default function TraceabilitySection({ analysis }) {
  const [selected, setSelected] = useState(null);
  const rows = (analysis.traceability || []).map((row) => ({
    ...row,
    verifiedSource: findExactSentence(analysis.requirementText || '', row.source),
  }));
  const selectedRow = selected !== null ? rows[selected] : null;
  const source = selectedRow?.verifiedSource || '';
  const parts = source ? splitAround(analysis.requirementText, source) : null;

  return (
    <SectionCard
      title="Requirement Traceability"
      description="Each requirement has a unique ID. Verified evidence is shown verbatim from the original client brief."
    >
      {rows.length === 0 ? (
        <NoneFound>No requirements were extracted for traceability.</NoneFound>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <ul className="space-y-2">
            {rows.map((r, i) => (
              <li key={r.requirementId || `trace-${i}`}>
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-pressed={selected === i}
                  className={`w-full rounded-xl border p-3 text-left text-sm transition-colors ${selected === i ? 'border-sky-600 bg-sky-50' : 'border-slate-200 hover:bg-sky-50/60'}`}
                >
                  <span className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    {r.requirementId
                      ? <code className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-navy-700">{r.requirementId}</code>
                      : <Badge tone="unclear">ID unavailable</Badge>}
                    <span className="flex flex-wrap items-center gap-2">
                      {r.category && <Badge>{r.category}</Badge>}
                      {r.verifiedSource
                        ? <Badge tone="confirmed">Source verified</Badge>
                        : <Badge tone="unclear">Source unverified</Badge>}
                    </span>
                  </span>
                  <span className="block font-semibold">{r.text}</span>
                  {r.verifiedSource ? (
                    <span className="mt-1.5 block text-xs italic text-navy-500">
                      Supporting sentence (verbatim): “{r.verifiedSource}”
                    </span>
                  ) : (
                    <span className="mt-1.5 block text-xs font-semibold text-amber-700">
                      No exact supporting sentence could be verified in the client brief.
                    </span>
                  )}
                  {r.verifiedSource && (
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-600">
                      <Crosshair className="h-3.5 w-3.5" aria-hidden="true" /> Trace in original request
                    </span>
                  )}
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
                No exact supporting sentence was verified. Treat this requirement as an AI interpretation, not a client quote.
              </p>
            )}
            {!analysis.requirementText && <p className="mt-2 text-xs text-navy-500">The original request text was not returned by the server.</p>}
          </div>
        </div>
      )}
    </SectionCard>
  );
}
