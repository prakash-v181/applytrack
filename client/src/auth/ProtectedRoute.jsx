import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { status, sessionError, refreshUser } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-6" aria-busy="true">
      <p role="status" className="text-sm font-medium text-slate-600">Checking your session…</p>
    </main>;
  }

  if (status === 'error') {
    return <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-6">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-indigo-100/60">
        <h1 className="text-xl font-bold text-slate-900">We couldn’t check your session</h1>
        <p role="alert" className="mt-3 text-sm leading-6 text-slate-600">{sessionError}</p>
        <button type="button" onClick={refreshUser} className="mt-6 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700">Try again</button>
      </section>
    </main>;
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}
