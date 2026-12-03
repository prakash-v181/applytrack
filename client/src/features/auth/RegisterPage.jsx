import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import AuthShell, { buttonClassName, inputClassName, labelClassName } from './AuthShell.jsx';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistrationForm({ name, email, password, confirmPassword }) {
  const errors = {};
  const cleanName = name.trim();
  const cleanEmail = email.trim();

  if (!cleanName) errors.name = 'Enter your full name.';
  else if ([...cleanName].length > 80) errors.name = 'Name must be 80 characters or fewer.';
  if (!cleanEmail || cleanEmail.length > 254 || !emailPattern.test(cleanEmail)) errors.email = 'Enter a valid email address.';
  if ([...password].length < 12) errors.password = 'Password must be at least 12 characters.';
  else if (new TextEncoder().encode(password).length > 72) errors.password = 'Password must be no more than 72 UTF-8 bytes.';
  if (!confirmPassword) errors.confirmPassword = 'Confirm your password.';
  else if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';

  return { errors, value: { name: cleanName, email: cleanEmail.toLowerCase(), password } };
}

export default function RegisterPage() {
  const { status, register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    const validation = validateRegistrationForm(values);
    setErrors(validation.errors);
    setFormError('');
    if (Object.keys(validation.errors).length > 0) return;

    setSubmitting(true);
    try {
      await register(validation.value);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setFormError(error.message);
      setErrors(error.fields || {});
    } finally {
      setSubmitting(false);
    }
  }

  return <AuthShell title="Create your account" subtitle="Keep every opportunity and next step in one place." footer={<>Already have an account? <Link className="font-semibold text-indigo-700 hover:text-indigo-800" to="/login">Log in</Link></>}>
    <form className="space-y-4" onSubmit={submit} noValidate>
      {formError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{formError}</p>}
      <div>
        <label className={labelClassName} htmlFor="name">Full name</label>
        <input className={inputClassName} id="name" name="name" autoComplete="name" maxLength={80} value={values.name} onChange={update} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} />
        {errors.name && <p id="name-error" className="mt-1.5 text-xs text-rose-700">{errors.name}</p>}
      </div>
      <div>
        <label className={labelClassName} htmlFor="email">Email</label>
        <input className={inputClassName} id="email" name="email" type="email" autoComplete="email" maxLength={254} value={values.email} onChange={update} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} />
        {errors.email && <p id="email-error" className="mt-1.5 text-xs text-rose-700">{errors.email}</p>}
      </div>
      <div>
        <label className={labelClassName} htmlFor="password">Password</label>
        <input className={inputClassName} id="password" name="password" type="password" autoComplete="new-password" value={values.password} onChange={update} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'password-error' : 'password-hint'} />
        <p id="password-hint" className="mt-1.5 text-xs text-slate-500">At least 12 characters and no more than 72 UTF-8 bytes.</p>
        {errors.password && <p id="password-error" className="mt-1.5 text-xs text-rose-700">{errors.password}</p>}
      </div>
      <div>
        <label className={labelClassName} htmlFor="confirmPassword">Confirm password</label>
        <input className={inputClassName} id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" value={values.confirmPassword} onChange={update} aria-invalid={Boolean(errors.confirmPassword)} aria-describedby={errors.confirmPassword ? 'confirm-password-error' : undefined} />
        {errors.confirmPassword && <p id="confirm-password-error" className="mt-1.5 text-xs text-rose-700">{errors.confirmPassword}</p>}
      </div>
      <button className={buttonClassName} disabled={submitting || status === 'loading'} type="submit">{submitting ? 'Creating account…' : 'Create account'}</button>
    </form>
  </AuthShell>;
}
