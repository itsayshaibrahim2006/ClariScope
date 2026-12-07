import { SectionCard, NoneFound } from './Section';
import { splitAround } from '../../utils/helpers';

export default function VagueTermsSection({ analysis }) {
  const terms = analysis.vagueTerms;
  return (
    <SectionCard title="Vague Term Detection" description="Words that mean different things to different people. Each needs a measurable definition.">
      {terms.length === 0 ? (
        <NoneFound>No vague terms were detected in this request.</NoneFound>
      ) : (
        <ul className="space-y-3">
          {terms.map((t, i) => {
            const parts = splitAround(t.sentence, t.term);
            return (
              <li key={i} className="rounded-xl border border-slate-200 p-4">
                <span className="inline-block rounded-full bg-blush-100 px-3 py-0.5 text-sm font-bold text-blush-600">{t.term}</span>
                {t.sentence && (
                  <p className="mt-3 text-sm italic text-navy-700">
                    “{parts ? <>{parts[0]}<mark className="rounded bg-blush-200 px-0.5">{parts[1]}</mark>{parts[2]}</> : t.sentence}”
                  </p>
                )}
                {t.reason && <p className="mt-2 text-sm text-navy-500"><strong className="text-navy-700">Why clarify:</strong> {t.reason}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
