export function resolveApiBaseUrl({
  production = import.meta.env.PROD,
  configuredBaseUrl = import.meta.env.VITE_API_BASE_URL,
} = {}) {
  if (production) return '';
  return (configuredBaseUrl || '').replace(/\/$/, '');
}

const apiBaseUrl = resolveApiBaseUrl();

export class ApiError extends Error {
  constructor(message, { status = 0, fields = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}/api${path}`, {
      method,
      signal,
      credentials: 'include',
      ...(body === undefined ? {} : {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Unable to reach ApplyTrack. Check your connection and try again.');
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    // Some network and proxy failures return a non-JSON body.
  }

  if (!response.ok) {
    throw new ApiError(data.error?.message || 'The request could not be completed. Try again.', {
      status: response.status,
      fields: data.error?.fields || {},
    });
  }

  return data;
}

export function getCurrentUser(signal) {
  return request('/auth/me', { signal });
}

export function registerAccount(details) {
  return request('/auth/register', { method: 'POST', body: details });
}

export function loginAccount(credentials) {
  return request('/auth/login', { method: 'POST', body: credentials });
}

export function logoutAccount() {
  return request('/auth/logout', { method: 'POST', body: {} });
}

export function listApplications(signal) {
  return request('/applications', { signal });
}

export function createApplication(details) {
  return request('/applications', { method: 'POST', body: details });
}

export function updateApplication(id, details) {
  return request(`/applications/${encodeURIComponent(id)}`, { method: 'PATCH', body: details });
}

export function deleteApplication(id) {
  return request(`/applications/${encodeURIComponent(id)}`, { method: 'DELETE', body: {} });
}

export async function getApiHealth(signal) {
  const response = await fetch(`${apiBaseUrl}/api/health`, { signal });

  if (!response.ok) {
    throw new Error(`The API returned ${response.status}.`);
  }

  return response.json();
}
