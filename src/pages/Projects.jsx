import { useState } from 'react';
import { FolderKanban, Loader2, Pencil, Plus, Archive } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { EmptyState, ErrorState, Spinner } from '../components/ui/States';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import useFetch from '../hooks/useFetch';
import { createProject, deleteProject, getProjects, updateProject } from '../services/api';

const emptyForm = { name: '', description: '' };

export default function Projects() {
  const { data: projects, error, loading, reload } = useFetch(getProjects, []);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const notify = useToast();

  const saveNew = async (event) => {
    event.preventDefault();
    setSaving(true);
    setRequestError(null);
    try {
      await createProject(form);
      setForm(emptyForm);
      reload();
      notify('Project created');
    } catch (saveError) {
      setRequestError(saveError);
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setRequestError(null);
    try {
      await updateProject(editing.id, editing);
      setEditing(null);
      reload();
      notify('Project updated');
    } catch (saveError) {
      setRequestError(saveError);
    } finally {
      setSaving(false);
    }
  };

  const archive = async () => {
    if (!archiveTarget) return;
    setSaving(true);
    try {
      await deleteProject(archiveTarget.id);
      setArchiveTarget(null);
      reload();
      notify('Project archived; its analyses are preserved');
    } catch (saveError) {
      setRequestError(saveError);
      setArchiveTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Projects" description="Keep related client requirements and analyses together in your private workspace." />
      {requestError && <div className="mb-5"><ErrorState error={requestError} title="Project change failed" /></div>}

      <form onSubmit={saveNew} className="card mb-6 grid gap-3 p-5 md:grid-cols-[1fr_2fr_auto] md:items-end">
        <div>
          <label htmlFor="project-name" className="text-sm font-semibold">Project name</label>
          <input id="project-name" className="input mt-1.5" required maxLength={255} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </div>
        <div>
          <label htmlFor="project-description" className="text-sm font-semibold">Description <span className="font-normal text-navy-400">(optional)</span></label>
          <input id="project-description" className="input mt-1.5" maxLength={5000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Create project
        </button>
      </form>

      {loading && <Spinner label="Loading your projects…" />}
      {error && <ErrorState error={error} onRetry={reload} title="Could not load projects" />}
      {!loading && !error && projects?.length === 0 && (
        <EmptyState icon={FolderKanban} title="No active projects" text="Create a project above to organize your analyses." />
      )}
      {!loading && !error && projects?.length > 0 && (
        <ul className="space-y-3">
          {projects.map((project) => (
            <li key={project.id} className="card p-5">
              {editing?.id === project.id ? (
                <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-[1fr_2fr_auto_auto] md:items-end">
                  <div>
                    <label htmlFor={`edit-name-${project.id}`} className="text-sm font-semibold">Name</label>
                    <input id={`edit-name-${project.id}`} className="input mt-1.5" required maxLength={255} value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`edit-description-${project.id}`} className="text-sm font-semibold">Description</label>
                    <input id={`edit-description-${project.id}`} className="input mt-1.5" maxLength={5000} value={editing.description || ''} onChange={(event) => setEditing({ ...editing, description: event.target.value })} />
                  </div>
                  <button className="btn-primary" type="submit" disabled={saving}>Save</button>
                  <button className="btn-secondary" type="button" onClick={() => setEditing(null)}>Cancel</button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-bold">{project.name}</h2>
                    {project.description && <p className="mt-1 text-sm text-navy-500">{project.description}</p>}
                    <p className="mt-2 text-xs text-navy-400">{project.analysisCount} saved analysis{Number(project.analysisCount) === 1 ? '' : 'es'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button className="btn-secondary" type="button" onClick={() => setEditing({ ...project })}>
                      <Pencil className="h-4 w-4" /> Edit
                    </button>
                    <button className="btn-secondary" type="button" onClick={() => setArchiveTarget(project)} disabled={saving}>
                      <Archive className="h-4 w-4" /> Archive
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive this project?"
        message="The project will leave your active list. Its saved analyses will remain in your history."
        confirmLabel="Archive project"
        onConfirm={archive}
        onCancel={() => setArchiveTarget(null)}
      />
    </>
  );
}
