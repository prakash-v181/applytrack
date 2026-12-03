import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiHealth } from '../../lib/api.js';

const highlights = [
  {
    number: '01',
    title: 'Keep every detail together',
    description: 'Save the role, company, link, and notes in one clear place.',
  },
  {
    number: '02',
    title: 'Know where things stand',
    description: 'See each opportunity move from application to next step.',
  },
  {
    number: '03',
    title: 'Make room for what’s next',
    description: 'Spend less time organizing and more time preparing.',
  },
];

function StatusMark({ connected }) {
  return (
    <span className="relative flex size-2.5" aria-hidden="true">
      <span
        className={`absolute inline-flex size-full rounded-full opacity-50 ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`}
      />
      <span
        className={`relative inline-flex size-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`}
      />
    </span>
  );
}

export default function WelcomePage() {
  const [apiStatus, setApiStatus] = useState('checking');

  useEffect(() => {
    const controller = new AbortController();

    getApiHealth(controller.signal)
      .then(() => setApiStatus('connected'))
      .catch(() => {
        if (!controller.signal.aborted) setApiStatus('disconnected');
      });

    return () => controller.abort();
  }, []);

  const statusLabel = {
    checking: 'Connecting to the API…',
    connected: 'API connected',
    disconnected: 'API unavailable — start the backend to connect',
  }[apiStatus];

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8fc] text-slate-900">
      <div className="pointer-events-none absolute -right-48 -top-52 size-[34rem] rounded-full bg-indigo-100/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-64 -left-48 size-[34rem] rounded-full bg-violet-100/60 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-6 sm:px-10">
        <header className="flex h-20 items-center justify-between border-b border-slate-200/80">
          <a href="#top" className="flex items-center gap-3" aria-label="ApplyTrack home">
            <span className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
              <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
                <path d="M5 12.5 9.2 17 19 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 4h16v16H4z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" opacity=".55" />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight">ApplyTrack</span>
          </a>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3.5 py-2 text-xs font-medium text-slate-600 shadow-sm sm:flex">
              <StatusMark connected={apiStatus === 'connected'} />
              <span role="status">{statusLabel}</span>
            </div>
            <Link to="/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-white">Log in</Link>
            <Link to="/register" className="rounded-xl bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700">Create account</Link>
          </div>
        </header>

        <section id="top" className="grid min-h-[610px] items-center gap-14 py-16 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
          <div className="max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-sm">
              <span className="size-1.5 rounded-full bg-indigo-500" />
              A clearer path through your job search
            </div>
            <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-6xl lg:text-[4.35rem]">
              Your next chapter,
              <span className="block text-indigo-600">more organized.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
              Keep every application, interview, and next step in focus. ApplyTrack gives your job search a calm, organized home.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a href="#how-it-works" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:bg-indigo-700">
                Explore the workflow
                <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </a>
              <span className="text-sm text-slate-500">A focused space for your next move.</span>
            </div>
            <div className="mt-12 flex items-center gap-3 text-sm text-slate-500 sm:hidden">
              <StatusMark connected={apiStatus === 'connected'} />
              <span role="status">{statusLabel}</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-lg lg:ml-auto">
            <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-indigo-200/50 via-white/30 to-violet-200/60 blur-xl" />
            <div className="relative rounded-[1.65rem] border border-white bg-white/90 p-5 shadow-[0_30px_100px_-35px_rgba(49,46,129,0.3)] backdrop-blur sm:p-7">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-500">Your job search</p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight">A little more in focus</h2>
                </div>
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700">Preview</span>
              </div>

              <div className="mt-7 grid grid-cols-3 gap-3">
                {[
                  ['01', 'Applied', 'bg-indigo-50 text-indigo-700'],
                  ['02', 'In progress', 'bg-amber-50 text-amber-700'],
                  ['03', 'Next steps', 'bg-emerald-50 text-emerald-700'],
                ].map(([number, label, style]) => (
                  <div key={label} className="rounded-xl border border-slate-100 bg-white p-3.5">
                    <span className={`grid size-7 place-items-center rounded-lg text-xs font-bold ${style}`}>{number}</span>
                    <p className="mt-3 text-xs font-medium text-slate-500">{label}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 rounded-2xl bg-slate-50 p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-sm font-semibold">Recent opportunities</p>
                  <span className="text-xs font-medium text-slate-400">Your dashboard</span>
                </div>
                <div className="space-y-3">
                  {[
                    ['N', 'Northstar Studio', 'Product Designer', 'Interviewing', 'bg-violet-100 text-violet-700', 'bg-violet-50 text-violet-700'],
                    ['F', 'Fieldwork', 'UX Researcher', 'Applied', 'bg-amber-100 text-amber-700', 'bg-amber-50 text-amber-700'],
                    ['M', 'Monogram', 'Design Lead', 'Interested', 'bg-sky-100 text-sky-700', 'bg-sky-50 text-sky-700'],
                  ].map(([initial, company, role, status, iconStyle, badgeStyle]) => (
                    <div key={company} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${iconStyle}`}>{initial}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{company}</p>
                        <p className="truncate text-xs text-slate-500">{role}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${badgeStyle}`}>{status}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-4 text-center text-xs text-slate-400">A thoughtful overview, at a glance.</p>
            </div>
            <div className="absolute -bottom-5 -left-5 hidden items-center gap-3 rounded-2xl border border-white bg-white px-4 py-3 shadow-xl shadow-indigo-100 sm:flex">
              <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <svg viewBox="0 0 20 20" fill="none" className="size-5" aria-hidden="true"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              <span><span className="block text-sm font-semibold">One step at a time</span><span className="block text-xs text-slate-500">Your progress, made visible</span></span>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-t border-slate-200/80 py-14 sm:py-16">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">A simpler routine</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Bring your search into focus</h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-slate-500">A clear overview helps you spend your energy on the opportunities that matter.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {highlights.map((item) => (
              <article key={item.number} className="rounded-2xl border border-slate-200/80 bg-white/75 p-6 shadow-sm shadow-slate-200/30">
                <span className="text-xs font-bold tracking-wider text-indigo-500">{item.number}</span>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-col gap-2 border-t border-slate-200/80 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} ApplyTrack</span>
          <span>Made to make your next move feel clearer.</span>
        </footer>
      </div>
    </main>
  );
}
