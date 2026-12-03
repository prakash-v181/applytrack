import { Link } from 'react-router-dom';

export default function AuthShell({ title, subtitle, children, footer }) {
  return <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#f7f8fc] px-5 py-10 text-slate-900">
    <div className="pointer-events-none absolute -right-40 -top-48 size-[30rem] rounded-full bg-indigo-100/70 blur-3xl" />
    <div className="pointer-events-none absolute -bottom-52 -left-40 size-[30rem] rounded-full bg-violet-100/60 blur-3xl" />
    <section className="relative w-full max-w-md rounded-[1.75rem] border border-white bg-white/95 p-7 shadow-[0_30px_100px_-40px_rgba(49,46,129,0.35)] sm:p-9">
      <Link to="/" className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight text-slate-900">
        <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white">
          <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true"><path d="m5 12.5 4.2 4.5L19 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /><path d="M4 4h16v16H4z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" opacity=".55" /></svg>
        </span>
        ApplyTrack
      </Link>
      <h1 className="mt-8 font-display text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">{subtitle}</p>
      <div className="mt-7">{children}</div>
      <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">{footer}</div>
    </section>
  </main>;
}

export const inputClassName = 'mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100';
export const labelClassName = 'block text-sm font-semibold text-slate-700';
export const buttonClassName = 'inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0';
