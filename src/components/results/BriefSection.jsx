import { useEffect, useMemo, useState } from 'react';
import { Pencil, Save, Download, RotateCcw, Loader2 } from 'lucide-react';
import { SectionCard } from './Section';
import CopyButton from '../ui/CopyButton';
import ConfirmDialog from '../ui/ConfirmDialog';
import { ErrorState, Spinner } from '../ui/States';
import { useToast } from '../ui/Toast';
import { buildBriefMarkdown, buildClientReportMarkdown, downloadTextFile } from '../../utils/helpers';
import { getComparisons, getSavedBrief, getVersions, saveBrief } from '../../services/api';

export default function BriefSection({ analysis }) {
  const generated = useMemo(() => buildBriefMarkdown(analysis), [analysis]);
  const [content, setContent] = useState(generated);
  const [savedContent, setSavedContent] = useState(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exportingReport, setExportingReport] = useState(false);
  const [error, setError] = useState(null);
  const [reportError, setReportError] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const notify = useToast();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getSavedBrief(analysis.id)
      .then((saved) => {
        if (!alive) return;
        if (saved) { setContent(saved); setSavedContent(saved); }
      })
      .catch((e) => alive && setError(e))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [analysis.id]);

  const dirty = content !== (savedContent ?? generated);

  const onSave = async () => {
    setSaving(true);
    try {
      await saveBrief(analysis.id, content);
      setSavedContent(content);
      setEditing(false);
      notify('Project brief saved');
    } catch (e) {
      notify(e.message || 'The brief could not be saved.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setContent(savedContent ?? generated);
    setEditing(false);
    setConfirmReset(false);
  };

  const exportClientReport = async () => {
    setExportingReport(true);
    setReportError(null);
    try {
      const [comparisons, versions] = await Promise.all([
        getComparisons(analysis.id),
        getVersions(analysis.id),
      ]);
      const report = buildClientReportMarkdown(analysis, content, comparisons, versions, { briefIsUnsaved: dirty });
      const filename = (analysis.title || `analysis-${analysis.id}`)
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
        .trim()
        .replace(/\s+/g, '-')
        .slice(0, 80);
      downloadTextFile(`clariscope-client-report-${filename || analysis.id}.md`, report);
      notify(dirty ? 'Client report exported with the current unsaved brief draft' : 'Client report exported');
    } catch (exportError) {
      setReportError(exportError);
      notify(exportError.message || 'The client report could not be exported.', 'error');
    } finally {
      setExportingReport(false);
    }
  };

  return (
    <SectionCard
      title="Structured Project Brief"
      description="Review the brief, edit anything that needs correcting, then save, copy or export it. Missing information is marked To Be Confirmed."
    >
      {loading && <Spinner label="Checking for a saved brief…" />}
      {error && <div className="mb-4"><ErrorState error={error} title="Could not load the saved brief. Showing the generated version." /></div>}
      {!loading && (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing((v) => !v)}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> {editing ? 'Stop editing' : 'Edit'}
            </button>
            <button type="button" className="btn-primary" onClick={onSave} disabled={saving || !dirty}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              {saving ? 'Saving…' : 'Save brief'}
            </button>
            <CopyButton text={content} label="Copy" className="btn-secondary" />
            <button type="button" className="btn-secondary" onClick={() => { downloadTextFile(`clariscope-brief-${analysis.id}.md`, content); notify('Brief exported as Markdown'); }}>
              <Download className="h-4 w-4" aria-hidden="true" /> Export (.md)
            </button>
            <button type="button" className="btn-secondary" onClick={exportClientReport} disabled={exportingReport}>
              {exportingReport ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
              {exportingReport ? 'Preparing report…' : 'Export client report (.md)'}
            </button>
            {dirty && (
              <button type="button" className="btn-ghost" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Discard changes
              </button>
            )}
          </div>

          {reportError && <div className="mb-4"><ErrorState error={reportError} title="Could not prepare the client report" /></div>}

          {editing ? (
            <textarea aria-label="Project brief" className="input min-h-[28rem] font-mono leading-relaxed" value={content} onChange={(e) => setContent(e.target.value)} />
          ) : (
            <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-sky-50/40 p-4 font-sans text-sm leading-relaxed">{content}</pre>
          )}
          {dirty && <p className="mt-2 text-xs font-medium text-amber-700">You have unsaved changes.</p>}
        </>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Discard your changes?"
        message="Your unsaved edits to this brief will be lost."
        confirmLabel="Discard changes"
        onConfirm={reset}
        onCancel={() => setConfirmReset(false)}
      />
    </SectionCard>
  );
}
