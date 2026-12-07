export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function downloadTextFile(filename, content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Splits text around the first case-insensitive match of `needle`.
export function splitAround(text, needle) {
  if (!needle) return null;
  const i = text.toLowerCase().indexOf(needle.toLowerCase());
  if (i < 0) return null;
  return [text.slice(0, i), text.slice(i, i + needle.length), text.slice(i + needle.length)];
}

export function buildBriefMarkdown(a) {
  if (typeof a.brief === 'string' && a.brief.trim()) return a.brief;
  const b = a.brief && typeof a.brief === 'object' ? a.brief : {};
  const bullets = (arr) => (arr.length ? arr.map((t) => `- ${t}`).join('\n') : '- To Be Confirmed');
  const asText = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : x?.text ?? x?.question ?? '')).filter(Boolean) : []);
  const confirmed = asText(b.confirmedRequirements).length ? asText(b.confirmedRequirements) : a.classification.confirmed.map((i) => i.text);
  const unresolved = asText(b.unresolvedRequirements).length ? asText(b.unresolvedRequirements) : a.classification.unclear.map((i) => i.text);
  const questions = a.clarifications.map((c) => `${c.question} (${c.priority})`);
  const missing = a.classification.missing.map((i) => `${i.text} — To Be Confirmed`);
  const feats = a.extraction.features.map((i) => i.text);
  const nonFunctional = (a.extraction.nonFunctional || []).map((i) => i.text);
  const dels = a.extraction.deliverables.map((i) => i.text);
  const cons = a.extraction.constraints.map((i) => i.text);
  const objectives = (b.objectives || []).map((i) => i.text).filter(Boolean);
  const assumptions = (a.assumptions || []).map((i) => `${i.text} — AI suggestion to verify`);
  const dependencies = (a.dependencies || []).map((i) => `${i.requirement} depends on ${i.dependsOn}${i.blocked ? ' (blocked pending a decision)' : ''}: ${i.rationale}`);
  const risks = (a.risks || []).map((i) => `${i.severity.toUpperCase()}: ${i.title}. Cause: ${i.cause}. Impact: ${i.impact}. Mitigation to consider: ${i.mitigation || 'To Be Confirmed'}`);
  return [
    '# Project Brief',
    '## Project Overview',
    (typeof b.overview === 'string' && b.overview.trim()) || 'To Be Confirmed',
    '## Objectives', bullets(objectives),
    '## Confirmed Requirements', bullets(confirmed),
    '## Features', bullets(feats),
    '## Non-functional Requirements', bullets(nonFunctional),
    '## Deliverables', bullets(dels),
    '## Constraints', bullets(cons),
    '## Assumptions (AI suggestions; verify with the client)', bullets(assumptions),
    '## Unresolved Requirements', bullets(unresolved),
    '## Missing Information', bullets(missing.length ? missing : []),
    '## Dependencies', bullets(dependencies),
    '## Risks (AI-inferred; validate before treating as fact)', bullets(risks),
    '## Clarification Questions', bullets(questions),
  ].join('\n\n');
}

export function buildClientReportMarkdown(analysis, brief, comparisons, versions, { briefIsUnsaved = false } = {}) {
  const bullets = (items, render = (item) => item?.text ?? item) => (
    items?.length ? items.map((item) => `- ${render(item)}`).join('\n') : '- None recorded.'
  );
  const scopeStatusLabel = (status) => ({
    potential_scope_creep: 'Potential scope creep',
    approved_change: 'Approved scope change (not scope creep)',
    not_scope_creep: 'No scope creep flagged',
  }[status] || 'Not assessed');
  const evidenceItem = (item) => {
    const lines = [`- ${item.text}`];
    if (item.source) lines.push(`  - Client source: “${item.source}”`);
    else lines.push('  - Source: No exact client sentence attached.');
    if (item.note) lines.push(`  - Note: ${item.note}`);
    return lines.join('\n');
  };
  const comparisonRows = comparisons.map((comparison) => {
    const result = typeof comparison.comparisonResult === 'string'
      ? JSON.parse(comparison.comparisonResult)
      : comparison.comparisonResult || {};
    const section = [
      `## Comparison: Original v${comparison.fromVersion || 1} → v${comparison.toVersion || 'unknown'}`,
      `- Compared: ${formatDate(comparison.createdAt) || 'Date unavailable'}`,
      `- Review status: ${comparison.reviewStatus || 'pending'}`,
      comparison.reviewNote ? `- Client decision / reference: ${comparison.reviewNote}` : '- Client decision / reference: Not recorded.',
      '',
      '### Scope assessment',
      bullets([
        ...[...(result.added || [])].map((item) => ({ ...item, changeType: 'Added' })),
        ...[...(result.modified || [])].map((item) => ({ ...item, changeType: 'Modified' })),
      ], (item) => {
        const change = item.changeType === 'Modified'
          ? `from “${item.before}” to “${item.after}”`
          : item.text;
        const severity = item.severity ? `; severity: ${item.severity}` : '';
        return `${item.changeType}: ${change} — ${scopeStatusLabel(item.scopeStatus)}${severity}${item.scopeReason ? `. ${item.scopeReason}` : ''}`;
      }),
      '',
      '### Added requirements',
      bullets(result.added, (item) => {
        const status = item.scopeStatus || 'Not assessed in this comparison';
        const severity = item.severity ? `; severity: ${item.severity}` : '';
        return `${item.text} — ${status}${severity}${item.scopeReason ? `. ${item.scopeReason}` : ''}`;
      }),
      '',
      '### Removed requirements',
      bullets(result.removed, (item) => item.text ?? item),
      '',
      '### Modified requirements',
      bullets(result.modified, (item) => {
        const status = item.scopeStatus || 'Not assessed in this comparison';
        return `Before: ${item.before}; after: ${item.after} — ${status}${item.scopeReason ? `. ${item.scopeReason}` : ''}`;
      }),
      '',
      '### Impact estimates (AI-generated; unverified)',
    ];
    const estimates = result.impactAssessment;
    if (estimates) {
      for (const [label, estimate] of [
        ['Development complexity', estimates.developmentComplexity],
        ['Timeline', estimates.timeline],
        ['Cost', estimates.cost],
        ['Resources', estimates.resources],
        ['Testing', estimates.testing],
      ]) {
        if (estimate?.estimate) {
          section.push(`- ${label}: ${estimate.estimate} (${estimate.confidence || 'unspecified'} confidence). ${estimate.rationale || ''}`.trim());
        }
      }
      if (estimates.estimateDisclaimer) section.push(`- ${estimates.estimateDisclaimer}`);
    } else {
      section.push('- No impact estimates were saved for this comparison.');
    }
    section.push('', '### Recommendations');
    section.push(bullets(result.recommendations, (item) =>
      `${item.action} (${item.priority || 'priority unspecified'}; ${item.reviewStatus || 'pending review'}): ${item.reason || 'No rationale recorded.'}`
    ));
    return section.join('\n');
  });
  const versionRows = [...versions].sort((a, b) => Number(a.versionNumber) - Number(b.versionNumber)).map((version) => [
    `### Version ${version.versionNumber}${Number(version.versionNumber) === 1 ? ' (original)' : ''}`,
    `- Saved: ${formatDate(version.createdAt) || 'Date unavailable'}`,
    version.createdBy ? `- Recorded by: ${version.createdBy}` : '',
    '',
    ...(version.requirementText || '').split(/\r?\n/).map((line) => `> ${line}`),
  ].filter(Boolean).join('\n'));
  const questionRows = analysis.clarifications.map((question) => {
    const lines = [
      `- [${question.priority}] ${question.question}`,
      `  - Status: ${question.status || 'pending'}`,
      question.reason ? `  - Why it matters: ${question.reason}` : '',
      question.decisionText ? `  - Client response/decision: ${question.decisionText}` : '  - Client response/decision: Not recorded.',
    ];
    return lines.filter(Boolean).join('\n');
  });
  const riskRows = analysis.risks.map((risk) =>
    `- [${risk.severity}] ${risk.title}. Cause: ${risk.cause}. Impact: ${risk.impact}. Mitigation: ${risk.mitigation || 'To be confirmed.'} Basis: ${risk.evidenceStatus || 'AI inference; review with the client.'}`
  );
  const dependencyRows = analysis.dependencies.map((dependency) =>
    `- ${dependency.requirement} depends on ${dependency.dependsOn}${dependency.blocked ? ' (blocked pending a decision)' : ''}. ${dependency.rationale}`
  );

  return [
    `# Client Project Report: ${analysis.title || 'Untitled Project'}`,
    `Generated: ${new Date().toISOString()}`,
    `Analysis ID: ${analysis.id}`,
    `Brief status: ${briefIsUnsaved ? 'Includes unsaved edits from the current editor.' : 'Saved or generated brief content.'}`,
    '',
    '> This report combines client-provided text with AI-generated interpretations. Only quoted source text is evidence from the client. Estimates and risk assessments are not verified facts, quotes, or commitments. Confirm decisions with the client before treating them as approved.',
    '',
    '## Structured Project Brief',
    brief || 'No brief content is available.',
    '',
    '## Original client request (verbatim)',
    analysis.requirementText
      ? analysis.requirementText.split(/\r?\n/).map((line) => `> ${line}`).join('\n')
      : 'Original request text unavailable.',
    '',
    '## Traceable requirements',
    '### Functional requirements and features',
    bullets(analysis.extraction.features, evidenceItem),
    '',
    '### Non-functional requirements',
    bullets(analysis.extraction.nonFunctional, evidenceItem),
    '',
    '### Deliverables',
    bullets(analysis.extraction.deliverables, evidenceItem),
    '',
    '### Constraints',
    bullets(analysis.extraction.constraints, evidenceItem),
    '',
    '## Requirement status',
    '### Confirmed',
    bullets(analysis.classification.confirmed, evidenceItem),
    '',
    '### Unclear',
    bullets(analysis.classification.unclear, evidenceItem),
    '',
    '### Missing information',
    bullets(analysis.classification.missing, evidenceItem),
    '',
    '## Clarification questions and client decisions',
    questionRows.length ? questionRows.join('\n') : '- No clarification questions recorded.',
    '',
    '## Risks (AI assessments; validate before acting)',
    riskRows.length ? riskRows.join('\n') : '- No risks recorded.',
    '',
    '## Dependencies',
    dependencyRows.length ? dependencyRows.join('\n') : '- No dependencies recorded.',
    '',
    '## Requirement version history',
    versionRows.length ? versionRows.join('\n\n') : '- No version history is available.',
    '',
    '## Saved scope comparisons',
    comparisonRows.length ? comparisonRows.join('\n\n---\n\n') : '- No scope comparisons have been saved.',
  ].join('\n');
}
