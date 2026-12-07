import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { Spinner, ErrorState } from '../components/ui/States';
import useFetch from '../hooks/useFetch';
import { getAnalysis } from '../services/api';
import { formatDate } from '../utils/helpers';
import ExtractionSection from '../components/results/ExtractionSection';
import ClassificationSection from '../components/results/ClassificationSection';
import VagueTermsSection from '../components/results/VagueTermsSection';
import ConflictsSection from '../components/results/ConflictsSection';
import TraceabilitySection from '../components/results/TraceabilitySection';
import ChangeDetectionSection from '../components/results/ChangeDetectionSection';
import PrioritySection from '../components/results/PrioritySection';
import QuestionsSection from '../components/results/QuestionsSection';
import BriefSection from '../components/results/BriefSection';
import DependenciesSection from '../components/results/DependenciesSection';
import RisksSection from '../components/results/RisksSection';

const count = (a) => ({
  extraction: a.extraction.features.length + a.extraction.deliverables.length + a.extraction.constraints.length + (a.extraction.nonFunctional || []).length,
  classification: a.classification.confirmed.length + a.classification.unclear.length + a.classification.missing.length,
  vague: a.vagueTerms.length,
  conflicts: a.conflicts.length,
  trace: a.traceability.length,
  changes: null,
  priority: a.clarifications.length,
  questions: a.clarifications.length,
  brief: null,
  dependencies: a.dependencies.length,
  risks: a.risks.length,
});

const TABS = [
  { key: 'extraction', label: 'Extraction', Comp: ExtractionSection },
  { key: 'classification', label: 'Classification', Comp: ClassificationSection },
  { key: 'vague', label: 'Vague Terms', Comp: VagueTermsSection },
  { key: 'conflicts', label: 'Conflicts', Comp: ConflictsSection },
  { key: 'trace', label: 'Traceability', Comp: TraceabilitySection },
  { key: 'changes', label: 'Scope Changes', Comp: ChangeDetectionSection },
  { key: 'priority', label: 'Priorities', Comp: PrioritySection },
  { key: 'questions', label: 'Questions', Comp: QuestionsSection },
  { key: 'brief', label: 'Project Brief', Comp: BriefSection },
  { key: 'dependencies', label: 'Dependencies', Comp: DependenciesSection },
  { key: 'risks', label: 'Risk Radar', Comp: RisksSection },
];

export default function AnalysisResults() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useFetch(() => getAnalysis(id), [id]);

  const active = TABS.find((t) => t.key === params.get('tab')) || TABS[0];

  if (loading) return <Spinner label="Loading analysis…" />;
  if (error) {
    return (
      <>
        <Link to="/history" className="btn-ghost mb-4 -ml-3"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Analysis History</Link>
        <ErrorState error={error} onRetry={reload} title="Could not load this analysis" />
      </>
    );
  }

  const counts = count(data);
  const Active = active.Comp;

  return (
    <>
      <Link to="/history" className="btn-ghost mb-4 -ml-3"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Analysis History</Link>
      <PageHeader
        title={data.title || 'Analysis Results'}
        description={formatDate(data.createdAt) ? `Analysed on ${formatDate(data.createdAt)}` : undefined}
        actions={<Link to="/new" className="btn-secondary">New Analysis</Link>}
      />

      <div className="-mx-4 mb-6 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Analysis sections">
        <div className="flex min-w-max gap-1">
          {TABS.map((t) => {
            const on = t.key === active.key;
            return (
              <button
                key={t.key}
                role="tab"
                type="button"
                aria-selected={on}
                onClick={() => setParams({ tab: t.key }, { replace: true })}
                className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${on ? 'border-sky-600 text-sky-700' : 'border-transparent text-navy-500 hover:text-navy-900'}`}
              >
                {t.label}
                {counts[t.key] !== null && <span className="ml-1.5 rounded-full bg-sky-100 px-1.5 py-0.5 text-xs text-sky-700">{counts[t.key]}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel"><Active analysis={data} /></div>
    </>
  );
}
