import { APPLICATION_STATUSES } from '../models/Application.js';

const allowedFields = new Set(['company', 'jobTitle', 'jobUrl', 'location', 'status', 'dateApplied', 'notes']);
const limits = Object.freeze({ company: 120, jobTitle: 120, jobUrl: 2048, location: 120, notes: 5000 });

function validUrl(value) {
  if (value === '') return true;
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

function parseDate(value) {
  if (value === null || value === '') return { valid: true, value: null };
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { valid: false };
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return { valid: false };
  return { valid: true, value: parsed };
}

export function validateApplicationInput(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { isValid: false, errors: { body: 'Provide application details as a JSON object.' } };
  }

  const errors = {};
  const value = {};

  if (Object.keys(input).some((field) => !allowedFields.has(field))) {
    errors.body = 'Application details contain unsupported fields.';
  }
  if (partial && Object.keys(input).length === 0) {
    errors.body = 'Provide at least one application field to update.';
  }

  for (const field of ['company', 'jobTitle', 'location', 'jobUrl', 'notes']) {
    if (partial && !Object.hasOwn(input, field)) continue;
    const required = !partial && ['company', 'jobTitle'].includes(field);
    const raw = input[field];
    if (typeof raw !== 'string') {
      if (required || Object.hasOwn(input, field)) errors[field] = `${field === 'jobTitle' ? 'Job title' : field[0].toUpperCase() + field.slice(1)} must be text.`;
      continue;
    }
    const cleaned = raw.trim();
    const label = field === 'jobTitle' ? 'Job title' : field[0].toUpperCase() + field.slice(1);
    if (required && !cleaned) errors[field] = `${label} is required.`;
    else if (cleaned.length > limits[field]) errors[field] = `${label} must be ${limits[field]} characters or fewer.`;
    else if (field === 'jobUrl' && !validUrl(cleaned)) errors[field] = 'Job URL must use HTTP or HTTPS.';
    else value[field] = cleaned;
  }

  if (!partial && !Object.hasOwn(input, 'status')) value.status = 'Applied';
  else if (Object.hasOwn(input, 'status')) {
    if (typeof input.status !== 'string' || !APPLICATION_STATUSES.includes(input.status)) {
      errors.status = `Status must be one of: ${APPLICATION_STATUSES.join(', ')}.`;
    } else value.status = input.status;
  }

  if (partial && !Object.hasOwn(input, 'dateApplied')) {
    // Leave omitted dates unchanged during partial updates.
  } else if (!Object.hasOwn(input, 'dateApplied') && !partial) {
    value.dateApplied = null;
  } else {
    const parsed = parseDate(input.dateApplied);
    if (!parsed.valid) errors.dateApplied = 'Application date must be a real calendar date in YYYY-MM-DD format.';
    else value.dateApplied = parsed.value;
  }

  if (Object.keys(errors).length) return { isValid: false, errors };
  return { isValid: true, errors: {}, value };
}
