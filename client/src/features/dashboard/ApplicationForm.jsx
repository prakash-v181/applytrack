import { useEffect, useState } from 'react';
import { buttonClassName, inputClassName, labelClassName } from '../auth/AuthShell.jsx';

export const APPLICATION_STATUSES = ['Applied', 'Interviewing', 'Selected', 'Rejected'];

const emptyForm = {
  company: '', jobTitle: '', jobUrl: '', location: '', status: 'Applied', dateApplied: '', notes: '',
};

export function validateApplicationForm(values) {
  const errors = {};
  if (!values.company.trim()) errors.company = 'Company is required.';
  else if ([...values.company.trim()].length > 120) errors.company = 'Company must be 120 characters or fewer.';
  if (!values.jobTitle.trim()) errors.jobTitle = 'Job title is required.';
  else if ([...values.jobTitle.trim()].length > 120) errors.jobTitle = 'Job title must be 120 characters or fewer.';
  if (values.jobUrl.trim()) {
    try {
      const url = new URL(values.jobUrl.trim());
      if (!['http:', 'https:'].includes(url.protocol)) errors.jobUrl = 'Use an HTTP or HTTPS job link.';
    } catch {
      errors.jobUrl = 'Enter a valid job link.';
    }
  }
  if (!APPLICATION_STATUSES.includes(values.status)) errors.status = 'Choose a valid application status.';
  if (values.notes.length > 5000) errors.notes = 'Notes must be 5,000 characters or fewer.';
  if (values.dateApplied && !/^\d{4}-\d{2}-\d{2}$/.test(values.dateApplied)) errors.dateApplied = 'Enter a valid application date.';
  return errors;
}

export default function ApplicationForm({ application, onSave, onCancel }) {
  const [values, setValues] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValues(application ? {
      company: application.company,
      jobTitle: application.jobTitle,
      jobUrl: application.jobUrl || '',
      location: application.location || '',
      status: application.status,
      dateApplied: application.dateApplied || '',
      notes: application.notes || '',
    } : emptyForm);
    setErrors({});
    setFormError('');
  }, [application]);

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    const validationErrors = validateApplicationForm(values);
    setErrors(validationErrors);
    setFormError('');
    if (Object.keys(validationErrors).length) return;

    setSaving(true);
    try {
      await onSave({
        company: values.company.trim(),
        jobTitle: values.jobTitle.trim(),
        jobUrl: values.jobUrl.trim(),
        location: values.location.trim(),
        status: values.status,
        dateApplied: values.dateApplied || null,
        notes: values.notes.trim(),
      });
      if (!application) setValues(emptyForm);
    } catch (error) {
      setErrors(error.fields || {});
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <form onSubmit={submit} noValidate className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="text-lg font-bold">{application ? 'Edit application' : 'Add an application'}</h2>
        <p className="mt-1 text-sm text-slate-500">Keep the key details in one place.</p>
      </div>
      {application && <button type="button" onClick={onCancel} className="text-sm font-semibold text-slate-500 hover:text-slate-800">Cancel</button>}
    </div>
    {formError && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{formError}</p>}
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <Field id="company" label="Company" value={values.company} error={errors.company} onChange={update} maxLength={120} />
      <Field id="jobTitle" label="Job title" value={values.jobTitle} error={errors.jobTitle} onChange={update} maxLength={120} />
      <Field id="jobUrl" label="Job link (optional)" value={values.jobUrl} error={errors.jobUrl} onChange={update} type="url" maxLength={2048} />
      <Field id="location" label="Location (optional)" value={values.location} error={errors.location} onChange={update} maxLength={120} />
      <div>
        <label className={labelClassName} htmlFor="status">Status</label>
        <select className={inputClassName} id="status" name="status" value={values.status} onChange={update}>
          {APPLICATION_STATUSES.map((status) => <option key={status}>{status}</option>)}
        </select>
      </div>
      <Field id="dateApplied" label="Date applied (optional)" value={values.dateApplied} error={errors.dateApplied} onChange={update} type="date" />
      <div className="sm:col-span-2">
        <label className={labelClassName} htmlFor="notes">Notes (optional)</label>
        <textarea className={`${inputClassName} min-h-24 resize-y`} id="notes" name="notes" maxLength={5000} value={values.notes} onChange={update} />
        {errors.notes && <p className="mt-1.5 text-xs text-rose-700">{errors.notes}</p>}
      </div>
    </div>
    <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      {application && <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>}
      <button type="submit" disabled={saving} className={`${buttonClassName} sm:w-auto`}>{saving ? 'Saving…' : application ? 'Save changes' : 'Add application'}</button>
    </div>
  </form>;
}

function Field({ id, label, value, error, onChange, type = 'text', maxLength }) {
  return <div>
    <label className={labelClassName} htmlFor={id}>{label}</label>
    <input className={inputClassName} id={id} name={id} type={type} maxLength={maxLength} value={value} onChange={onChange} aria-invalid={Boolean(error)} />
    {error && <p className="mt-1.5 text-xs text-rose-700">{error}</p>}
  </div>;
}
