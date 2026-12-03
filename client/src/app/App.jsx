import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../auth/AuthContext.jsx';
import ProtectedRoute from '../auth/ProtectedRoute.jsx';
import DashboardPage from '../features/dashboard/DashboardPage.jsx';
import LoginPage from '../features/auth/LoginPage.jsx';
import RegisterPage from '../features/auth/RegisterPage.jsx';
import WelcomePage from '../features/welcome/WelcomePage.jsx';

function HomeRoute() {
  const { status, sessionError, refreshUser } = useAuth();
  if (status === 'loading') return <main className="grid min-h-screen place-items-center bg-[#f7f8fc]"><p role="status" className="text-sm text-slate-600">Checking your session…</p></main>;
  if (status === 'error') return <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-6">
    <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-indigo-100/60">
      <h1 className="text-xl font-bold text-slate-900">We couldn’t check your session</h1>
      <p role="alert" className="mt-3 text-sm leading-6 text-slate-600">{sessionError}</p>
      <button type="button" onClick={refreshUser} className="mt-6 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700">Try again</button>
      <p className="mt-5 text-sm text-slate-600">You can also <Link to="/login" className="font-semibold text-indigo-700">go to login</Link>.</p>
    </section>
  </main>;
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <WelcomePage />;
}

export function AppRoutes() {
  return <Routes>
    <Route path="/" element={<HomeRoute />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

export default function App() {
  return <AuthProvider><BrowserRouter><AppRoutes /></BrowserRouter></AuthProvider>;
}
