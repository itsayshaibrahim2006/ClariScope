import { Link } from 'react-router-dom';
import { History } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { Spinner, EmptyState, ErrorState } from '../components/ui/States';
import AnalysisListItem from '../components/AnalysisListItem';
import useFetch from '../hooks/useFetch';
import { getHistory } from '../services/api';

export default function AnalysisHistory() {
  const { data, error, loading, reload } = useFetch(getHistory, []);
  return (
    <>
      <PageHeader
        title="Analysis History"
        description="Open a previous analysis to review its results, requirement details and project brief."
        actions={<Link to="/new" className="btn-primary">New Analysis</Link>}
      />
      {loading && <Spinner label="Loading your analyses…" />}
      {error && <ErrorState error={error} onRetry={reload} title="Could not load analysis history" />}
      {!loading && !error && data.length === 0 && (
        <EmptyState
          icon={History}
          title="No saved analyses"
          text="Analyses you run are saved here so you can revisit the results and briefs later."
          action={<Link to="/new" className="btn-primary">Analyse Requirements</Link>}
        />
      )}
      {!loading && !error && data.length > 0 && (
        <ul className="space-y-3">{data.map((i) => <AnalysisListItem key={i.id} item={i} showBriefLink />)}</ul>
      )}
    </>
  );
}
