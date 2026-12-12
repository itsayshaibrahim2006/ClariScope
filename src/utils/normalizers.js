// Converts backend responses into the shapes the UI needs.
// Accepts several common field names so small backend differences don't break the UI.
// Anything the backend does not send stays empty - nothing is invented here.
import { ApiError } from '../services/httpClient';

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const list = (v) => (Array.isArray(v) ? v : []);
const unwrap = (raw) => (raw && typeof raw === 'object' ? raw.data ?? raw.analysis ?? raw.result ?? raw : raw);

export const PRIORITIES = ['critical', 'high', 'medium', 'low'];
export const CLARIFICATION_PRIORITIES = ['critical', 'high', 'medium'];

function toItem(x) {
  if (typeof x === 'string') return { text: x.trim(), source: '', note: '' };
  if (!x || typeof x !== 'object') return { text: '', source: '', note: '' };
  return {
    text: str(x.text ?? x.requirement ?? x.statement ?? x.description ?? x.name),
    source: str(x.source ?? x.sourceSentence ?? x.originalSentence ?? x.sentence),
    note: str(x.note ?? x.reason ?? x.explanation),
    category: str(x.category ?? x.type),
    evidenceStatus: str(x.evidenceStatus),
    requirementId: str(x.requirementId),
  };
}
const items = (v) => list(v).map(toItem).filter((i) => i.text);

function toPriority(p) {
  const v = str(p).toLowerCase();
  return PRIORITIES.includes(v) ? v : 'medium';
}

function toClarificationPriority(priority) {
  const value = str(priority).toLowerCase();
  return CLARIFICATION_PRIORITIES.includes(value) ? value : 'medium';
}

export function normalizeAnalysis(raw) {
  const r = unwrap(raw);
  const id = r && (r.id ?? r.analysisId);
  if (!r || typeof r !== 'object' || id === undefined || id === null) {
    throw new ApiError('The server returned an analysis in an unexpected format.', { kind: 'invalid' });
  }
  const ex = r.extraction ?? {};
  const cl = r.classification ?? {};
  const extraction = {
    features: items(ex.features ?? r.features),
    deliverables: items(ex.deliverables ?? r.deliverables),
    constraints: items(ex.constraints ?? r.constraints),
    nonFunctional: items(ex.nonFunctional ?? r.nonFunctional),
  };
  const traceabilityRows = list(r.traceability ?? r.traceabilityMap).length
    ? list(r.traceability ?? r.traceabilityMap).map(toItem).filter((i) => i.text)
    : [
        ...extraction.features.map((i) => ({ ...i, category: 'Feature' })),
        ...extraction.nonFunctional.map((i) => ({ ...i, category: 'Non-functional requirement' })),
        ...extraction.deliverables.map((i) => ({ ...i, category: 'Deliverable' })),
        ...extraction.constraints.map((i) => ({ ...i, category: 'Constraint' })),
        ...items(cl.confirmed).map((i) => ({ ...i, category: 'Confirmed' })),
        ...items(cl.unclear).map((i) => ({ ...i, category: 'Unclear' })),
      ];
  const traceability = traceabilityRows.map((item, index) => ({
    ...item,
    requirementId: item.requirementId || `REQ-${id}-UI-${String(index + 1).padStart(3, '0')}`,
  }));

  return {
    id: String(id),
    createdAt: r.createdAt ?? r.created_at ?? null,
    title: str(r.title ?? r.projectName),
    requirementText: str(r.requirementText ?? r.requirements ?? r.originalText ?? r.input),
    extraction,
    classification: {
      confirmed: items(cl.confirmed ?? r.confirmed),
      unclear: items(cl.unclear ?? r.unclear),
      missing: items(cl.missing ?? cl.missingInformation ?? r.missing),
    },
    vagueTerms: list(r.vagueTerms ?? r.vague_terms).map((x) => ({
      term: str(x?.term ?? x?.expression ?? x?.phrase),
      sentence: str(x?.sentence ?? x?.source ?? x?.originalSentence),
      reason: str(x?.reason ?? x?.explanation ?? x?.why),
    })).filter((x) => x.term),
    conflicts: list(r.conflicts).map((x) => ({
      a: str(x?.statementA ?? x?.a ?? x?.statements?.[0]),
      b: str(x?.statementB ?? x?.b ?? x?.statements?.[1]),
      explanation: str(x?.explanation ?? x?.reason),
      clarification: str(x?.clarification ?? x?.clarificationNeeded ?? x?.needsClarification),
    })).filter((x) => x.a || x.b),
    traceability,
    clarifications: list(r.clarifications ?? r.clarificationQuestions ?? r.questions).map((x) => ({
      question: str(typeof x === 'string' ? x : x?.question ?? x?.text),
      priority: toClarificationPriority(x?.priority),
      reason: str(x?.reason ?? x?.explanation ?? x?.rationale),
      status: str(x?.status) || 'pending',
      decisionText: str(x?.decisionText),
      decisionHistory: list(x?.decisionHistory),
    })).filter((x) => x.question),
    brief: r.brief && typeof r.brief === 'object'
      ? { ...r.brief, objectives: items(r.brief.objectives) }
      : r.brief ?? r.projectBrief ?? null,
    assumptions: items(r.assumptions),
    dependencies: list(r.dependencies).map((x) => ({
      requirement: str(x?.requirement),
      dependsOn: str(x?.dependsOn),
      rationale: str(x?.rationale),
      blocked: x?.blocked === true,
      evidenceStatus: str(x?.evidenceStatus),
    })).filter((x) => x.requirement && x.dependsOn),
    risks: list(r.risks).map((x) => ({
      title: str(x?.title),
      severity: toPriority(x?.severity),
      cause: str(x?.cause),
      impact: str(x?.impact),
      mitigation: str(x?.mitigation),
      evidenceStatus: str(x?.evidenceStatus),
    })).filter((x) => x.title),
    projectId: r.projectId ?? null,
  };
}

export function normalizeHistory(raw) {
  const arr = Array.isArray(raw) ? raw : raw?.data ?? raw?.analyses ?? raw?.items;
  if (!Array.isArray(arr)) throw new ApiError('The server returned history in an unexpected format.', { kind: 'invalid' });
  return arr
    .map((r) => {
      const id = r?.id ?? r?.analysisId;
      if (id === undefined || id === null) return null;
      const text = str(r.requirementText ?? r.requirements ?? r.originalText ?? r.input);
      return {
        id: String(id),
        title: str(r.title ?? r.projectName),
        createdAt: r.createdAt ?? r.created_at ?? null,
        snippet: text.length > 160 ? `${text.slice(0, 160)}…` : text,
      };
    })
    .filter(Boolean);
}

export function normalizeComparison(raw) {
  const r = unwrap(raw);
  if (!r || typeof r !== 'object') throw new ApiError('The server returned a comparison in an unexpected format.', { kind: 'invalid' });
  const normalizeEstimate = (estimate) => ({
    estimate: str(estimate?.estimate),
    rationale: str(estimate?.rationale),
    confidence: toPriority(estimate?.confidence),
  });
  const impact = r.impactAssessment;
  return {
    added: list(r.added).map((x) => ({
      ...toItem(x),
      likelyScopeCreep: x?.likelyScopeCreep === true,
      scopeStatus: str(x?.scopeStatus),
      scopeReason: str(x?.scopeReason),
      severity: toPriority(x?.severity),
      approvalStatus: str(x?.approvalStatus) || 'pending',
    })).filter((item) => item.text),
    removed: items(r.removed),
    unchanged: items(r.unchanged),
    modified: list(r.modified).map((x) => ({
      before: str(x?.before ?? x?.original ?? x?.from),
      after: str(x?.after ?? x?.updated ?? x?.to),
      explanation: str(x?.explanation ?? x?.reason ?? x?.note),
      likelyScopeCreep: x?.likelyScopeCreep === true,
      scopeStatus: str(x?.scopeStatus),
      scopeReason: str(x?.scopeReason),
      severity: toPriority(x?.severity),
      approvalStatus: str(x?.approvalStatus) || 'pending',
    })).filter((x) => x.before || x.after),
    impactAssessment: impact && typeof impact === 'object' ? {
      developmentComplexity: normalizeEstimate(impact.developmentComplexity),
      timeline: normalizeEstimate(impact.timeline),
      cost: normalizeEstimate(impact.cost),
      resources: normalizeEstimate(impact.resources),
      testing: normalizeEstimate(impact.testing),
      estimateDisclaimer: str(impact.estimateDisclaimer),
    } : null,
    recommendations: list(r.recommendations).map((item) => ({
      action: str(item?.action),
      reason: str(item?.reason),
      priority: toPriority(item?.priority),
      reviewStatus: str(item?.reviewStatus) || 'pending',
    })).filter((item) => item.action),
    approvedChanges: list(r.approvedChanges).map(str).filter(Boolean),
    scopeSummary: r.scopeSummary && typeof r.scopeSummary === 'object' ? {
      potentialScopeCreepCount: Number(r.scopeSummary.potentialScopeCreepCount) || 0,
      approvedChangeCount: Number(r.scopeSummary.approvedChangeCount) || 0,
      requiresReview: r.scopeSummary.requiresReview === true,
    } : null,
    fromVersion: r.fromVersion ?? null,
    toVersion: r.toVersion ?? null,
    comparisonId: r.comparisonId ?? r.id ?? null,
    reviewStatus: str(r.reviewStatus) || 'pending',
    reviewNote: str(r.reviewNote),
  };
}

// Returns the saved brief text, or '' when nothing is saved.
export function normalizeBrief(raw) {
  const r = unwrap(raw);
  if (!r) return '';
  if (typeof r === 'string') return r;
  return str(r.content ?? r.brief ?? r.text);
}
