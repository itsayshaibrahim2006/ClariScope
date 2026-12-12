import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import Badge, { PriorityBadge } from '../ui/Badge';
import CopyButton from '../ui/CopyButton';
import { SectionCard, NoneFound } from './Section';
import { CLARIFICATION_PRIORITIES } from '../../utils/normalizers';
import { saveDecision } from '../../services/api';
import { useToast } from '../ui/Toast';

export default function QuestionsSection({ analysis }) {
  const [filter, setFilter] = useState('all');
  const [drafts, setDrafts] = useState({});
  const [savedDecisions, setSavedDecisions] = useState({});
  const [savingQuestion, setSavingQuestion] = useState('');
  const notify = useToast();

  useEffect(() => {
    setDrafts(Object.fromEntries(analysis.clarifications.map((question) => [
      question.question,
      { status: question.status || 'pending', decisionText: question.decisionText || '' },
    ])));
    setSavedDecisions(Object.fromEntries(analysis.clarifications.map((question) => [
      question.question,
      {
        status: question.status || 'pending',
        decisionText: question.decisionText || '',
        history: question.decisionHistory || [],
      },
    ])));
  }, [analysis.id, analysis.clarifications]);

  const sorted = [...analysis.clarifications].sort((a, b) =>
    CLARIFICATION_PRIORITIES.indexOf(a.priority) - CLARIFICATION_PRIORITIES.indexOf(b.priority)
  );
  const shown = filter === 'all' ? sorted : sorted.filter((q) => q.priority === filter);
  const allText = shown.map((q, i) => `${i + 1}. ${q.question}`).join('\n');

  const save = async (question) => {
    const draft = drafts[question.question] || { status: 'pending', decisionText: '' };
    setSavingQuestion(question.question);
    try {
      const saved = await saveDecision(analysis.id, { question: question.question, ...draft });
      setSavedDecisions((current) => ({
        ...current,
        [question.question]: {
          ...draft,
          history: [...(current[question.question]?.history || []), saved.history],
        },
      }));
      notify('Client decision saved');
    } catch (error) {
      notify(error.message || 'The decision could not be saved.', 'error');
    } finally {
      setSavingQuestion('');
    }
  };

  return (
    <SectionCard
      title="Questions to Ask the Client"
      description="Copy a question, or copy the whole list, and send it to your client."
      right={shown.length > 0 && <CopyButton text={allText} label="Copy all" className="btn-secondary" />}
    >
      {sorted.length === 0 ? (
        <NoneFound>There are no clarification questions for this request.</NoneFound>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by priority">
            {['all', ...CLARIFICATION_PRIORITIES].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${filter === f ? 'border-sky-600 bg-sky-100 text-sky-700' : 'border-slate-200 text-navy-500 hover:bg-sky-50'}`}
              >
                {f}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <NoneFound>No questions with this priority.</NoneFound>
          ) : (
            <ol className="space-y-2">
              {shown.map((q, i) => {
                const saved = savedDecisions[q.question] || q;
                return (
                <li key={q.question} className="rounded-xl border border-slate-200 p-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={q.priority} />
                      <Badge tone={saved.status === 'approved' ? 'confirmed' : saved.status === 'pending' ? 'unclear' : 'default'}>
                        {saved.status || 'pending'}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed">{q.question}</p>
                    {q.reason && <p className="mt-1 text-xs text-navy-500">Why this matters: {q.reason}</p>}
                  </div>
                  <div className="mt-3 grid gap-2 md:grid-cols-[1fr_2fr_auto] md:items-end">
                    <div>
                      <label htmlFor={`decision-status-${analysis.id}-${i}`} className="text-xs font-semibold">Client decision</label>
                      <select
                        id={`decision-status-${analysis.id}-${i}`}
                        className="input mt-1 py-2"
                        value={(drafts[q.question] || {}).status || saved.status || 'pending'}
                        onChange={(event) => setDrafts((current) => ({
                          ...current,
                          [q.question]: { ...(current[q.question] || {}), status: event.target.value },
                        }))}
                      >
                        <option value="pending">Pending</option>
                        <option value="answered">Answered</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`decision-text-${analysis.id}-${i}`} className="text-xs font-semibold">Client response / decision</label>
                      <input
                        id={`decision-text-${analysis.id}-${i}`}
                        className="input mt-1 py-2"
                        maxLength={5000}
                        value={(drafts[q.question] || {}).decisionText || ''}
                        onChange={(event) => setDrafts((current) => ({
                          ...current,
                          [q.question]: { ...(current[q.question] || {}), decisionText: event.target.value },
                        }))}
                        placeholder="Leave blank while pending."
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => save(q)}
                      disabled={savingQuestion === q.question || (
                        (drafts[q.question]?.status || saved.status) !== 'pending' &&
                        !(drafts[q.question]?.decisionText || '').trim()
                      )}
                    >
                      {savingQuestion === q.question
                        ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        : <Check className="h-4 w-4" aria-hidden="true" />}
                      Save decision
                    </button>
                    <div className="md:col-span-3">
                      <CopyButton text={q.question} label="Copy question" className="btn-ghost !px-0" />
                    </div>
                  </div>
                  {saved.history?.length > 0 && (
                    <details className="mt-3 border-t border-slate-100 pt-3">
                      <summary className="cursor-pointer text-xs font-semibold text-navy-500">
                        Decision history ({saved.history.length})
                      </summary>
                      <ol className="mt-2 space-y-2">
                        {saved.history.map((entry, historyIndex) => (
                          <li key={`${entry.createdAt}-${historyIndex}`} className="text-xs text-navy-500">
                            <span className="font-semibold capitalize">{entry.status}</span>
                            {entry.createdAt && ` · ${new Date(entry.createdAt).toLocaleString()}`}
                            {entry.decisionText && <p className="mt-1 text-sm text-navy-700">{entry.decisionText}</p>}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </SectionCard>
  );
}
