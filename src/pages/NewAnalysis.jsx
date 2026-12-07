import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanSearch, Loader2 } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { ErrorState } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { submitAnalysis } from '../services/api';
import { getProjects } from '../services/api';

const MIN = 30;
const MAX = 20000;

export default function NewAnalysis() {
  const [text, setText] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [apiError, setApiError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [projectError, setProjectError] = useState(null);
  const navigate = useNavigate();
  const notify = useToast();

  useEffect(() => {
    let active = true;
    getProjects()
      .then((items) => {
        if (!active) return;
        setProjects(items);
        if (items.length) setProjectId(String(items[0].id));
      })
      .catch((error) => active && setProjectError(error));
    return () => { active = false; };
  }, []);

  const validate = () => {
    const t = text.trim();
    if (!t) return 'Enter the project requirements before analysing.';
    if (t.length < MIN) return `Add more detail. At least ${MIN} characters are needed for a useful analysis.`;
    if (t.length > MAX) return `The text is too long. Shorten it to ${MAX.toLocaleString()} characters or fewer.`;
    return '';
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const problem = validate();
    setFieldError(problem);
    setApiError(null);
    if (problem) return;
    setLoading(true);
    try {
      const id = await submitAnalysis(text.trim(), projectId);
      notify('Analysis complete');
      navigate(`/analysis/${id}`);
    } catch (err) {
      setApiError(err);
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Analyse Project Requirements"
        description="Paste the client's message, brief, email or notes exactly as you received them. ClariScope works best with the original wording."
      />

      <form onSubmit={onSubmit} noValidate className="card p-5 sm:p-6">
        <label htmlFor="requirements" className="text-sm font-semibold">Client's project requirements</label>
        <div className="mt-4">
          <label htmlFor="project" className="text-sm font-semibold">Save in project</label>
          <select
            id="project"
            className="input mt-1.5"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            disabled={loading || projects.length === 0}
          >
            {projects.length === 0 && <option value="">No active projects</option>}
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
          {projectError && <p className="mt-1 text-sm text-blush-600">{projectError.message}</p>}
          {projects.length === 0 && !projectError && (
            <p className="mt-1 text-sm text-navy-500">Create an active project before submitting requirements.</p>
          )}
        </div>
        <textarea
          id="requirements"
          value={text}
          onChange={(e) => { setText(e.target.value); if (fieldError) setFieldError(''); }}
          disabled={loading}
          rows={14}
          placeholder="Paste the client's request here. For example: what they want built, who it is for, deadlines, budget, platforms, integrations and anything they said they like or dislike."
          className={`input mt-2 resize-y leading-relaxed ${fieldError ? '!border-blush-600' : ''}`}
          aria-invalid={Boolean(fieldError)}
          aria-describedby="req-help"
        />
        <div id="req-help" className="mt-2 flex flex-wrap justify-between gap-2 text-xs">
          <span className={fieldError ? 'font-medium text-blush-600' : 'text-navy-500'} role={fieldError ? 'alert' : undefined}>
            {fieldError || 'Do not edit or summarise the text. Original sentences let you verify every result.'}
          </span>
          <span className="text-navy-300">{text.length.toLocaleString()} / {MAX.toLocaleString()}</span>
        </div>

        {apiError && <div className="mt-4"><ErrorState error={apiError} title="The analysis could not be completed" /></div>}

        <div className="mt-5 flex items-center gap-4">
          <button type="submit" className="btn-primary" disabled={loading || !projectId}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ScanSearch className="h-4 w-4" aria-hidden="true" />}
            {loading ? 'Analysing…' : 'Analyse Requirements'}
          </button>
          {loading && <p className="text-sm text-navy-500" role="status">Reading your requirements. This can take a little while.</p>}
        </div>
      </form>
    </>
  );
}
