
import { Link } from 'react-router-dom';
import {
  ScanSearch,
  FilePlus2,
  Files,
  CheckCircle2,
  AlertTriangle,
  FileQuestion,
  Search,
  MessageCircle,
  GitCompare,
} from 'lucide-react';

import PageHeader from '../components/ui/PageHeader';
import { Spinner, EmptyState, ErrorState } from '../components/ui/States';
import AnalysisListItem from '../components/AnalysisListItem';
import useFetch from '../hooks/useFetch';
import { getHistory, getAnalysis } from '../services/api';

async function getDashboardData() {
  const history = await getHistory();

  const analyses = await Promise.all(
    history.map((item) => getAnalysis(item.id))
  );

  const stats = {
    total: history.length,
    confirmed: 0,
    conflicts: 0,
    missing: 0,
    vague: 0,
    highPriority: 0,
    risks: { high: 0, medium: 0, low: 0 },
  };

  analyses.forEach((analysis) => {
    stats.confirmed += analysis.classification.confirmed.length;
    stats.conflicts += analysis.conflicts.length;
    stats.missing += analysis.classification.missing.length;
    stats.vague += analysis.vagueTerms.length;
    stats.highPriority += analysis.clarifications.filter(
      (q) => q.priority === 'high' && q.status === 'pending'
    ).length;
    analysis.risks.forEach((risk) => {
      const severity = risk.severity === 'critical' ? 'high' : risk.severity;
      if (['high', 'medium', 'low'].includes(severity)) stats.risks[severity] += 1;
    });
  });

  return { history, stats };
}

export default function Dashboard() {
  const { data, error, loading, reload } = useFetch(
    getDashboardData,
    []
  );

  const recent = (data?.history || []).slice(0, 5);
  const latestAnalysisId = data?.history?.[0]?.id;
  const workflow = [
    {
      title: 'Paste the client brief',
      description: 'Start with the client’s original wording.',
      icon: ScanSearch,
      to: '/new',
    },
    {
      title: 'Verify the requirements',
      description: 'Trace each result back to its source sentence.',
      icon: CheckCircle2,
      to: latestAnalysisId ? `/analysis/${latestAnalysisId}?tab=trace` : null,
    },
    {
      title: 'Ask clarification questions',
      description: 'Share prioritized questions and record the replies.',
      icon: MessageCircle,
      to: latestAnalysisId ? `/analysis/${latestAnalysisId}?tab=questions` : null,
    },
    {
      title: 'Compare scope changes',
      description: 'See what was added, removed, or modified.',
      icon: GitCompare,
      to: latestAnalysisId ? `/analysis/${latestAnalysisId}?tab=changes` : null,
    },
    {
      title: 'Record the client decision',
      description: 'Save an explicit response, approval, or rejection.',
      icon: FileQuestion,
      to: latestAnalysisId ? `/analysis/${latestAnalysisId}?tab=questions` : null,
    },
  ];
  const riskLevels = [
    { key: 'high', label: 'High', color: 'bg-rose-500' },
    { key: 'medium', label: 'Medium', color: 'bg-amber-500' },
    { key: 'low', label: 'Low', color: 'bg-sky-500' },
  ];
  const maxRiskCount = Math.max(0, ...riskLevels.map(({ key }) => data?.stats.risks?.[key] ?? 0));

  const statistics = [
    {
      label: 'Total Analyses',
      value: data?.stats.total ?? 0,
      icon: Files,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
    {
      label: 'Confirmed Requirements',
      value: data?.stats.confirmed ?? 0,
      icon: CheckCircle2,
      color: 'text-green-600',
      bg: 'bg-green-50',
    },
    {
      label: 'Conflicts Detected',
      value: data?.stats.conflicts ?? 0,
      icon: AlertTriangle,
      color: 'text-red-600',
      bg: 'bg-red-50',
    },
    {
      label: 'Missing Information',
      value: data?.stats.missing ?? 0,
      icon: FileQuestion,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
    },
    {
      label: 'Vague Requirements',
      value: data?.stats.vague ?? 0,
      icon: Search,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
    },
    {
      label: 'High-Priority Open Questions',
      value: data?.stats.highPriority ?? 0,
      icon: MessageCircle,
      color: 'text-rose-600',
      bg: 'bg-rose-50',
    },
  ];

  return (
    <>
      <PageHeader
        title="Welcome to ClariScope"
        description="Paste a client's project request and ClariScope extracts the requirements, flags what is vague, conflicting or missing, and tells you which questions to ask first."
      />

      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div
          className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-blush-100"
          aria-hidden="true"
        />

        <div className="relative max-w-xl">
          <h2 className="text-xl font-bold">
            Know what to build before you build it
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-navy-500">
            Every requirement is traced back to the client's own words,
            so you can check each one before development starts.
          </p>

          <Link to="/new" className="btn-primary mt-5">
            <ScanSearch className="h-4 w-4" aria-hidden="true" />
            Analyse Requirements
          </Link>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="workflow-heading">
        <div className="mb-4">
          <h2 id="workflow-heading" className="text-lg font-bold">Your ClariScope workflow</h2>
          <p className="mt-1 text-sm text-navy-500">
            From the client’s first brief to a decision you can refer back to.
          </p>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {workflow.map(({ title, description, icon: Icon, to }, index) => {
            const available = Boolean(to);
            const content = (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full ${available ? 'bg-sky-100 text-sky-700' : 'bg-slate-100 text-slate-400'}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wide text-navy-400">
                    Step {index + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-navy-900">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-navy-500">{description}</p>
                <p className={`mt-3 text-xs font-semibold ${available ? 'text-sky-700' : 'text-navy-400'}`}>
                  {available
                    ? index === 0 ? 'Start here →' : 'Open this step →'
                    : 'Available after your first analysis'}
                </p>
              </>
            );

            return (
              <li key={title}>
                {available ? (
                  <Link to={to} className="card block h-full p-4 transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
                    {content}
                  </Link>
                ) : (
                  <div className="card h-full p-4 opacity-65" aria-disabled="true">
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mt-8">
        <h2 className="mb-1 text-lg font-bold">
          Project Statistics
        </h2>

        <p className="mb-4 text-sm text-navy-500">
          Overview of all your saved requirement analyses.
        </p>

        {loading && <Spinner label="Loading statistics…" />}

        {!loading && !error && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {statistics.map((stat) => {
                const Icon = stat.icon;

                return (
                  <div
                    key={stat.label}
                    className="card p-5 transition-shadow hover:shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <div className={`rounded-xl p-3 ${stat.bg}`}>
                        <Icon className={`h-6 w-6 ${stat.color}`} />
                      </div>
                    </div>

                    <p className={`mt-4 text-3xl font-bold ${stat.color}`}>
                      {stat.value}
                    </p>

                    <p className="mt-1 text-sm font-medium text-navy-500">
                      {stat.label}
                    </p>
                  </div>
                );
              })}
            </div>
            <section className="card mt-4 p-5" aria-labelledby="risk-chart-title">
              <div className="mb-4">
                <h3 id="risk-chart-title" className="font-bold">Risk severity across saved analyses</h3>
                <p className="mt-1 text-xs text-navy-500">AI-identified risks from your saved project analyses; review each finding before acting.</p>
              </div>
              {maxRiskCount === 0 ? (
                <p className="text-sm text-navy-500">No risks have been recorded in your analyses yet.</p>
              ) : (
                <div className="space-y-3" role="group" aria-label="Risk severity distribution">
                  {riskLevels.map(({ key, label, color }) => {
                    const count = data.stats.risks[key];
                    return (
                      <div key={key} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-3">
                        <span className="text-sm font-medium text-navy-700">{label}</span>
                        <div
                          className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                          role="meter"
                          aria-label={`${label} severity risks`}
                          aria-valuemin={0}
                          aria-valuemax={maxRiskCount}
                          aria-valuenow={count}
                        >
                          <div className={`h-full rounded-full ${color}`} style={{ width: `${(count / maxRiskCount) * 100}%` }} />
                        </div>
                        <span className="text-right text-sm font-semibold tabular-nums">{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </section>

      <section className="mt-10" aria-labelledby="recent-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="recent-heading" className="text-lg font-bold">
            Recent analyses
          </h2>

          {recent.length > 0 && (
            <Link
              to="/history"
              className="text-sm font-semibold text-sky-600 hover:underline"
            >
              View all
            </Link>
          )}
        </div>

        {loading && (
          <Spinner label="Loading recent analyses…" />
        )}

        {error && (
          <ErrorState
            error={error}
            onRetry={reload}
            title="Could not load dashboard data"
          />
        )}

        {!loading && !error && recent.length === 0 && (
          <EmptyState
            icon={FilePlus2}
            title="No analyses yet"
            text="Your saved analyses will appear here after you analyse your first set of requirements."
            action={
              <Link to="/new" className="btn-primary">
                Analyse Requirements
              </Link>
            }
          />
        )}

        {!loading && !error && recent.length > 0 && (
          <ul className="space-y-3">
            {recent.map((i) => (
              <AnalysisListItem key={i.id} item={i} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
