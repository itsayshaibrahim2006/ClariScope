import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Equal,
  GitCompare,
  History,
  Loader2,
  Minus,
  Pencil,
  Plus,
} from 'lucide-react';
import Badge, { PriorityBadge } from '../ui/Badge';
import { SectionCard, NoneFound } from './Section';
import { ErrorState } from '../ui/States';
import { useToast } from '../ui/Toast';
import {
  compareRequirements,
  getComparisons,
  getVersions,
  saveComparisonReview,
} from '../../services/api';
import { formatDate } from '../../utils/helpers';

const REVIEW_LABELS = {
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
};

function Block({ title, icon: Icon, tone, children, count }) {
  return (
    <div className={`rounded-2xl border p-4 ${tone}`}>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
        <Icon className="h-4 w-4" aria-hidden="true" />
        {title}
        <span className="font-medium opacity-70">({count})</span>
      </h3>
      {count === 0 ? <p className="text-sm opacity-70">None.</p> : children}
    </div>
  );
}

function ScopeStatus({ item }) {
  if (item.scopeStatus === 'approved_change') {
    return <Badge tone="confirmed">User-marked approved change</Badge>;
  }
  if (item.scopeStatus === 'potential_scope_creep') {
    return (
      <span className="inline-flex items-center gap-1">
        <Badge tone="high">Potential scope creep</Badge>
        <PriorityBadge priority={item.severity} />
      </span>
    );
  }
  if (item.scopeStatus === 'not_scope_creep') {
    return <Badge tone="neutral">No scope creep flagged</Badge>;
  }
  return null;
}

function EstimateCard({ title, item }) {
  if (!item?.estimate) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold">{title}</h4>
        <Badge tone={item.confidence === 'high' ? 'confirmed' : item.confidence === 'low' ? 'unclear' : 'neutral'}>
          {item.confidence} confidence
        </Badge>
      </div>
      <p className="mt-2 text-sm font-medium text-navy-800">{item.estimate}</p>
      <p className="mt-1 text-xs leading-relaxed text-navy-500">{item.rationale}</p>
    </div>
  );
}

export default function ChangeDetectionSection({ analysis }) {
  const [updated, setUpdated] = useState('');
  const [approvedText, setApprovedText] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [apiError, setApiError] = useState(null);
  const [reviewError, setReviewError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [result, setResult] = useState(null);
  const [versions, setVersions] = useState([]);
  const [comparisons, setComparisons] = useState([]);
  const [versionsError, setVersionsError] = useState(null);
  const notify = useToast();

  const loadVersions = async () => {
    try {
      const [versionRows, comparisonRows] = await Promise.all([
        getVersions(analysis.id),
        getComparisons(analysis.id),
      ]);
      setVersions(versionRows);
      setComparisons(comparisonRows);
      setVersionsError(null);
    } catch (error) {
      setVersionsError(error);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([getVersions(analysis.id), getComparisons(analysis.id)])
      .then(([versionRows, comparisonRows]) => {
        if (!active) return;
        setVersions(versionRows);
        setComparisons(comparisonRows);
      })
      .catch((error) => active && setVersionsError(error));
    return () => { active = false; };
  }, [analysis.id]);

  const run = async (event) => {
    event.preventDefault();
    setApiError(null);
    setReviewError(null);
    setResult(null);
    const original = analysis.requirementText.trim();
    const revised = updated.trim();
    const approvedChanges = approvedText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!original || !revised) {
      setFieldError('The original and updated requirements are required.');
      return;
    }
    if (revised.length < 30 || revised.length > 20000) {
      setFieldError('Updated requirements must be between 30 and 20,000 characters.');
      return;
    }
    if (original === revised) {
      setFieldError('The updated requirements are identical to the original. Edit the updated version first.');
      return;
    }
    setFieldError('');
    setLoading(true);
    try {
      setResult(await compareRequirements(analysis.id, { updated: revised, approvedChanges }));
      await loadVersions();
      notify('Comparison complete');
    } catch (error) {
      setApiError(error);
    } finally {
      setLoading(false);
    }
  };

  const saveReview = async () => {
    if (!result?.comparisonId) return;
    const note = result.reviewNote.trim();
    if (result.reviewStatus !== 'pending' && !note) {
      setReviewError('Record the client decision or approval reference before saving.');
      return;
    }
    setSavingReview(true);
    setReviewError(null);
    try {
      const review = await saveComparisonReview(analysis.id, result.comparisonId, {
        status: result.reviewStatus,
        note,
      });
      setResult((current) => ({ ...current, ...review }));
      await loadVersions();
      notify('Change review status saved');
    } catch (error) {
      setReviewError(error);
    } finally {
      setSavingReview(false);
    }
  };

  const changeCount = result
    ? result.added.length + result.removed.length + result.modified.length
    : 0;
  const impact = result?.impactAssessment;

  return (
    <SectionCard
      title="Scope Creep and Change Detection"
      description="Compare an updated client request with the immutable original scope. AI flags are assessments for review, not confirmed facts."
    >
      <form onSubmit={run} noValidate>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="orig" className="text-sm font-semibold">Original scope baseline</label>
            <textarea id="orig" rows={8} className="input mt-1.5" value={analysis.requirementText} readOnly aria-describedby="original-immutable-help" />
            <p id="original-immutable-help" className="mt-1 text-xs text-navy-500">The original client submission is preserved and cannot be overwritten.</p>
          </div>
          <div>
            <label htmlFor="upd" className="text-sm font-semibold">Updated requirements</label>
            <textarea
              id="upd"
              rows={8}
              maxLength={20000}
              className="input mt-1.5"
              value={updated}
              onChange={(event) => setUpdated(event.target.value)}
              disabled={loading}
              placeholder="Paste the client's latest version here."
            />
            <p className="mt-1 text-right text-xs text-navy-500">{updated.length.toLocaleString()} / 20,000</p>
          </div>
        </div>
        <div className="mt-4">
          <label htmlFor="approved-changes" className="text-sm font-semibold">
            Exact sentences the client already approved <span className="font-normal text-navy-500">(optional)</span>
          </label>
          <textarea
            id="approved-changes"
            rows={3}
            maxLength={5000}
            className="input mt-1.5"
            value={approvedText}
            onChange={(event) => setApprovedText(event.target.value)}
            disabled={loading}
            placeholder="One exact sentence from the updated requirements per line."
          />
          <p className="mt-1 text-xs text-navy-500">
            Only user-listed sentences are recorded as approved changes. They are excluded from potential scope-creep flags; ClariScope does not infer client approval.
          </p>
        </div>
        {fieldError && <p className="mt-2 text-sm font-medium text-blush-600" role="alert">{fieldError}</p>}
        {apiError && <div className="mt-4"><ErrorState error={apiError} title="The comparison could not be completed" /></div>}
        <button type="submit" className="btn-primary mt-4" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <GitCompare className="h-4 w-4" aria-hidden="true" />}
          {loading ? 'Comparing…' : 'Compare Requirements'}
        </button>
      </form>

      {result && (
        <div className="mt-6 space-y-5">
          <section aria-label="Scope assessment summary" className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={result.scopeSummary?.potentialScopeCreepCount ? 'high' : 'confirmed'}>
                {result.scopeSummary?.potentialScopeCreepCount || 0} potential scope-creep items
              </Badge>
              <Badge tone="confirmed">{result.scopeSummary?.approvedChangeCount || 0} user-marked approved</Badge>
              <Badge tone="unclear">{REVIEW_LABELS[result.reviewStatus] || REVIEW_LABELS.pending}</Badge>
            </div>
            <p className="mt-2 text-xs text-navy-500">
              Severity and scope classification are AI assessments. Review them against the signed agreement and client decisions.
            </p>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <Block title="Added" icon={Plus} tone="border-emerald-200 bg-emerald-50/60 text-emerald-800" count={result.added.length}>
              <ul className="space-y-3 text-sm text-navy-900">
                {result.added.map((item, index) => (
                  <li key={`${item.text}-${index}`}>
                    <p>{item.text}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <ScopeStatus item={item} />
                    </div>
                    {item.scopeReason && <p className="mt-1 text-xs text-navy-500">{item.scopeReason}</p>}
                    {item.note && <p className="mt-1 text-xs text-navy-500">{item.note}</p>}
                  </li>
                ))}
              </ul>
            </Block>
            <Block title="Removed" icon={Minus} tone="border-blush-200 bg-blush-50 text-blush-600" count={result.removed.length}>
              <ul className="space-y-2 text-sm text-navy-900">
                {result.removed.map((item, index) => <li key={`${item.text}-${index}`}>{item.text}{item.note && <p className="text-xs text-navy-500">{item.note}</p>}</li>)}
              </ul>
            </Block>
            <Block title="Modified" icon={Pencil} tone="border-amber-200 bg-amber-50/60 text-amber-800" count={result.modified.length}>
              <ul className="space-y-4 text-sm text-navy-900">
                {result.modified.map((item, index) => (
                  <li key={`${item.before}-${index}`}>
                    <p className="text-navy-500 line-through">{item.before}</p>
                    <p className="font-medium">{item.after}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2"><ScopeStatus item={item} /></div>
                    {item.scopeReason && <p className="mt-1 text-xs text-navy-500">{item.scopeReason}</p>}
                    {item.explanation && <p className="mt-1 text-xs text-navy-500">{item.explanation}</p>}
                  </li>
                ))}
              </ul>
            </Block>
            <Block title="Unchanged" icon={Equal} tone="border-slate-200 bg-slate-50 text-navy-700" count={result.unchanged.length}>
              <ul className="space-y-2 text-sm text-navy-900">{result.unchanged.map((item, index) => <li key={`${item.text}-${index}`}>{item.text}</li>)}</ul>
            </Block>
          </div>

          {changeCount === 0 && <NoneFound>No scope changes were detected between the two versions.</NoneFound>}

          {impact && (
            <section aria-labelledby="impact-title">
              <div className="mb-3 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
                <h3 id="impact-title" className="font-bold">Potential impact</h3>
              </div>
              <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                {impact.estimateDisclaimer}
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <EstimateCard title="Development complexity" item={impact.developmentComplexity} />
                <EstimateCard title="Timeline" item={impact.timeline} />
                <EstimateCard title="Cost" item={impact.cost} />
                <EstimateCard title="Resources" item={impact.resources} />
                <EstimateCard title="Testing" item={impact.testing} />
              </div>
            </section>
          )}

          <section aria-labelledby="recommendations-title">
            <h3 id="recommendations-title" className="mb-3 font-bold">Recommended next steps</h3>
            {result.recommendations.length === 0 ? (
              <NoneFound>No recommendations were returned for this comparison.</NoneFound>
            ) : (
              <ul className="space-y-2">
                {result.recommendations.map((recommendation, index) => (
                  <li key={`${recommendation.action}-${index}`} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={recommendation.priority} />
                      <Badge tone="unclear">Pending review</Badge>
                    </div>
                    <p className="mt-2 text-sm font-semibold">{recommendation.action}</p>
                    <p className="mt-1 text-xs text-navy-500">{recommendation.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {result.comparisonId && (
            <section aria-labelledby="review-title" className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-sky-700" aria-hidden="true" />
                <h3 id="review-title" className="font-bold">Record your client review</h3>
              </div>
              <p className="mt-1 text-xs text-navy-500">Approval is never assumed. Provide the client's explicit decision or reference before marking this change approved or rejected.</p>
              <div className="mt-3 grid gap-3 md:grid-cols-[1fr_2fr_auto] md:items-end">
                <div>
                  <label htmlFor="review-status" className="text-xs font-semibold">Review status</label>
                  <select
                    id="review-status"
                    className="input mt-1 py-2"
                    value={result.reviewStatus}
                    onChange={(event) => setResult((current) => ({ ...current, reviewStatus: event.target.value }))}
                    disabled={savingReview}
                  >
                    <option value="pending">Pending review</option>
                    <option value="approved">Client approved</option>
                    <option value="rejected">Client declined</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="review-note" className="text-xs font-semibold">Client decision / approval reference</label>
                  <input
                    id="review-note"
                    className="input mt-1 py-2"
                    maxLength={5000}
                    value={result.reviewNote}
                    onChange={(event) => setResult((current) => ({ ...current, reviewNote: event.target.value }))}
                    placeholder="Required for approval or rejection."
                    disabled={savingReview}
                  />
                </div>
                <button type="button" className="btn-secondary" onClick={saveReview} disabled={savingReview}>
                  {savingReview ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  Save review
                </button>
              </div>
              {reviewError && <div className="mt-3"><ErrorState error={reviewError} title="Could not save the review" /></div>}
            </section>
          )}
        </div>
      )}

      {result?.toVersion && (
        <p className="mt-4 text-sm font-semibold text-sky-700">
          Saved as version {result.toVersion}; the original version remains unchanged.
        </p>
      )}
      <div className="mt-8 border-t border-slate-200 pt-5">
        <h3 className="mb-3 flex items-center gap-2 font-bold"><History className="h-4 w-4" aria-hidden="true" /> Requirement version history</h3>
        {versionsError && <ErrorState error={versionsError} title="Could not load version history" />}
        {!versionsError && versions.length === 0 && <p className="text-sm text-navy-500">No version records are available.</p>}
        {!versionsError && versions.length > 0 && (
          <ol className="space-y-2">
            {versions.map((version) => (
              <li key={version.versionNumber} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
                  <span>Version {version.versionNumber}{version.versionNumber === 1 ? ' (original)' : ''}</span>
                  <span className="text-xs font-normal text-navy-500">{formatDate(version.createdAt)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-navy-600">{version.requirementText}</p>
              </li>
            ))}
          </ol>
        )}
        {!versionsError && comparisons.length > 0 && (
          <div className="mt-6">
            <h4 className="mb-2 text-sm font-bold">Saved comparisons</h4>
            <ul className="space-y-2">
              {comparisons.map((comparison) => (
                <li key={comparison.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {comparison.fromVersion
                        ? `Original v${comparison.fromVersion} → v${comparison.toVersion}`
                        : 'Saved comparison'}
                    </p>
                    <Badge tone={comparison.reviewStatus === 'approved' ? 'confirmed' : comparison.reviewStatus === 'rejected' ? 'missing' : 'unclear'}>
                      {REVIEW_LABELS[comparison.reviewStatus] || REVIEW_LABELS.pending}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-navy-500">{formatDate(comparison.createdAt)}</p>
                  <p className="mt-1 text-navy-600">
                    {comparison.comparisonResult.added.length} added · {comparison.comparisonResult.removed.length} removed · {comparison.comparisonResult.modified.length} modified
                  </p>
                  {comparison.reviewNote && <p className="mt-1 text-xs text-navy-500">Decision: {comparison.reviewNote}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
