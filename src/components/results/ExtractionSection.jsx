import { SectionCard, NoneFound } from './Section';

function Group({ title, items }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold text-navy-700">{title} <span className="font-medium text-navy-300">({items.length})</span></h3>
      {items.length === 0 ? (
        <NoneFound>None extracted.</NoneFound>
      ) : (
        <ul className="space-y-2">
          {items.map((i, idx) => (
            <li key={i.requirementId || idx} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              {i.requirementId && (
                <code className="mb-1 block w-fit rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-navy-700">
                  {i.requirementId}
                </code>
              )}
              {i.text}
              {i.source && i.evidenceStatus === 'verified' && <p className="mt-1 text-xs italic text-navy-500">“{i.source}”</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ExtractionSection({ analysis }) {
  const { features, deliverables, constraints, nonFunctional = [] } = analysis.extraction;
  return (
    <SectionCard title="Requirement Extraction" description="Everything the client asked for, grouped by type.">
      <div className="grid gap-6 md:grid-cols-2">
        <Group title="Features" items={features} />
        <Group title="Non-functional requirements" items={nonFunctional} />
        <Group title="Deliverables" items={deliverables} />
        <Group title="Constraints" items={constraints} />
      </div>
      {analysis.assumptions?.length > 0 && (
        <div className="mt-6">
          <Group title="Assumptions to verify" items={analysis.assumptions} />
        </div>
      )}
    </SectionCard>
  );
}
