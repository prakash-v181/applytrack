import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { createApplication, deleteApplication, listApplications, updateApplication } from '../../lib/api.js';
import ApplicationForm from './ApplicationForm.jsx';

const statusStyles = {
  Applied: 'bg-indigo-50 text-indigo-700',
  Interviewing: 'bg-amber-50 text-amber-700',
  Selected: 'bg-emerald-50 text-emerald-700',
  Rejected: 'bg-rose-50 text-rose-700',
};

export default function DashboardPage() {
  const { user, logout, refreshUser } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [editingApplication, setEditingApplication] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await listApplications();
      setApplications(Array.isArray(result.applications) ? result.applications : []);
    } catch (error) {
      if (error.status === 401) await refreshUser();
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }, [refreshUser]);

  useEffect(() => { loadApplications(); }, [loadApplications]);

  async function saveApplication(details) {
    setActionError('');
    try {
      if (editingApplication) {
        const result = await updateApplication(editingApplication.id, details);
        setApplications((current) => current.map((item) => item.id === result.application.id ? result.application : item));
      } else {
        const result = await createApplication(details);
        setApplications((current) => [result.application, ...current]);
      }
      setEditingApplication(null);
    } catch (error) {
      if (error.status === 401) await refreshUser();
      throw error;
    }
  }

  async function removeApplication(application) {
    setActionError('');
    try {
      await deleteApplication(application.id);
      setApplications((current) => current.filter((item) => item.id !== application.id));
      setPendingDelete(null);
      if (editingApplication?.id === application.id) setEditingApplication(null);
    } catch (error) {
      if (error.status === 401) await refreshUser();
      setActionError(error.message);
      setPendingDelete(null);
    }
  }

  async function handleLogout() {
    setActionError('');
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      setActionError(error.message);
      setSigningOut(false);
    }
  }

  const displayName = user.name || user.email;

  return <main className="min-h-screen bg-[#f7f8fc] text-slate-900">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-18 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link to="/dashboard" className="flex shrink-0 items-center gap-3 text-base font-bold tracking-tight">
          <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white"><svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true"><path d="m5 12.5 4.2 4.5L19 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          ApplyTrack
        </Link>
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden max-w-48 truncate text-sm text-slate-600 sm:inline" title={displayName}>{displayName}</span>
          <button type="button" onClick={handleLogout} disabled={signingOut} className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-60">{signingOut ? 'Signing out…' : 'Log out'}</button>
        </div>
      </div>
    </header>

    <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
      <p className="text-sm font-semibold text-indigo-700">Your workspace</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Welcome, {displayName}</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Keep your opportunities and next steps organized in one place.</p>
      {actionError && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{actionError}</p>}

      <div className="mt-8 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,.72fr)]">
        <section aria-labelledby="applications-heading" className="min-w-0">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 id="applications-heading" className="text-xl font-bold tracking-tight">Your applications</h2>
              <p className="mt-1 text-sm text-slate-500">{applications.length} {applications.length === 1 ? 'saved opportunity' : 'saved opportunities'}</p>
            </div>
            <button type="button" onClick={() => { setEditingApplication(null); document.getElementById('application-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700">Add application</button>
          </div>

          {loading && <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading your applications…</p>}
          {loadError && !loading && <div className="rounded-2xl border border-rose-200 bg-white p-6"><p role="alert" className="text-sm text-rose-700">{loadError}</p><button type="button" onClick={loadApplications} className="mt-3 text-sm font-semibold text-indigo-700">Try again</button></div>}
          {!loading && !loadError && applications.length === 0 && <div className="rounded-3xl border border-dashed border-slate-300 bg-white/75 px-6 py-12 text-center sm:px-10">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><svg viewBox="0 0 24 24" fill="none" className="size-6" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></span>
            <h3 className="mt-4 text-lg font-bold">No applications yet</h3>
            <p className="mt-2 text-sm text-slate-500">Add your first opportunity to start building your tracker.</p>
          </div>}

          {!loading && !loadError && applications.length > 0 && <ul className="space-y-3">
            {applications.map((application) => <li key={application.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-bold">{application.jobTitle}</h3>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[application.status] || 'bg-slate-100 text-slate-700'}`}>{application.status}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-700">{application.company}</p>
                  <p className="mt-1 text-sm text-slate-500">{[application.location, application.dateApplied && `Applied ${application.dateApplied}`].filter(Boolean).join(' · ') || 'No location or application date'}</p>
                  {application.jobUrl && <a className="mt-2 inline-block break-all text-sm font-semibold text-indigo-700 hover:underline" href={application.jobUrl} target="_blank" rel="noreferrer">View job posting</a>}
                  {application.notes && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{application.notes}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => setEditingApplication(application)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Edit</button>
                  <button type="button" onClick={() => setPendingDelete(application)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Delete</button>
                </div>
              </div>
              {pendingDelete?.id === application.id && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-sm text-slate-600">Delete this application?</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setPendingDelete(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">Cancel</button>
                  <button type="button" onClick={() => removeApplication(application)} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700">Confirm delete</button>
                </div>
              </div>}
            </li>)}
          </ul>}
        </section>

        <div id="application-form" className="scroll-mt-6">
          <ApplicationForm key={editingApplication?.id || 'new'} application={editingApplication} onSave={saveApplication} onCancel={() => setEditingApplication(null)} />
        </div>
      </div>
    </section>
  </main>;
}
