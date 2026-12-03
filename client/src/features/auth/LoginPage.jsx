import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import AuthShell, { buttonClassName, inputClassName, labelClassName } from './AuthShell.jsx';

export default function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return <AuthShell title="Welcome back" subtitle="Sign in to pick up where your job search left off." footer={<>New to ApplyTrack? <Link className="font-semibold text-indigo-700 hover:text-indigo-800" to="/register">Create an account</Link></>}>
    <form className="space-y-5" onSubmit={submit} noValidate>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      <div>
        <label className={labelClassName} htmlFor="email">Email</label>
        <input className={inputClassName} id="email" name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>
      <div>
        <label className={labelClassName} htmlFor="password">Password</label>
        <input className={inputClassName} id="password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </div>
      <button className={buttonClassName} disabled={submitting || status === 'loading'} type="submit">{submitting ? 'Signing in…' : 'Log in'}</button>
    </form>
  </AuthShell>;
}
