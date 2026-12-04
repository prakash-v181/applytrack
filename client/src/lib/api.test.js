import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  createApplication,
  deleteApplication,
  getCurrentUser,
  listApplications,
  loginAccount,
  logoutAccount,
  registerAccount,
  resolveApiBaseUrl,
  updateApplication,
} from './api.js';
import vercelConfig from '../../vercel.json';

function response(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

describe('authentication API requests', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(200, { user: { id: 'u1' } })));
  });

  it('uses relative API paths in production even if an absolute API URL is configured', () => {
    expect(resolveApiBaseUrl({
      production: true,
      configuredBaseUrl: 'https://applytrack-api-51cw.onrender.com',
    })).toBe('');
  });

  it('keeps the Vite proxy as the default local API base', () => {
    expect(resolveApiBaseUrl({ production: false, configuredBaseUrl: undefined })).toBe('');
    expect(resolveApiBaseUrl({ production: false, configuredBaseUrl: 'https://api.example.test/' }))
      .toBe('https://api.example.test');
  });

  it('proxies API routes before falling back to the React SPA and disables API caching', () => {
    expect(vercelConfig.rewrites).toEqual([
      {
        source: '/api/(.*)',
        destination: 'https://applytrack-api-51cw.onrender.com/api/$1',
      },
      { source: '/(.*)', destination: '/index.html' },
    ]);
    expect(vercelConfig.headers).toContainEqual({
      source: '/api/(.*)',
      headers: [
        { key: 'x-vercel-enable-rewrite-caching', value: '0' },
        { key: 'Cache-Control', value: 'no-store' },
      ],
    });
  });

  it('includes credentials on session, registration, login, and logout requests', async () => {
    await getCurrentUser();
    await registerAccount({ name: 'A User', email: 'a@example.test', password: 'long-password-12' });
    await loginAccount({ email: 'a@example.test', password: 'long-password-12' });
    await logoutAccount();

    expect(fetch).toHaveBeenCalledTimes(4);
    for (const [, options] of fetch.mock.calls) expect(options.credentials).toBe('include');
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/me', '/api/auth/register', '/api/auth/login', '/api/auth/logout',
    ]);
    expect(fetch.mock.calls[1][1].headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(fetch.mock.calls[1][1].body)).not.toHaveProperty('confirmPassword');
  });

  it('turns backend validation and authentication responses into safe API errors', async () => {
    fetch.mockResolvedValueOnce(response(400, {
      error: { message: 'Registration details are invalid.', fields: { email: 'A valid email address is required.' } },
    }));

    await expect(registerAccount({})).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      message: 'Registration details are invalid.',
      fields: { email: 'A valid email address is required.' },
    });
  });

  it('provides a clear message when the API cannot be reached', async () => {
    fetch.mockRejectedValueOnce(new TypeError('network failure'));

    await expect(loginAccount({})).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      message: 'Unable to reach ApplyTrack. Check your connection and try again.',
    });
  });

  it('uses credentialed requests for application CRUD endpoints', async () => {
    await listApplications();
    await createApplication({ company: 'Northstar', jobTitle: 'Designer' });
    await updateApplication('application-1', { status: 'Interviewing' });
    await deleteApplication('application-1');

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/applications',
      '/api/applications',
      '/api/applications/application-1',
      '/api/applications/application-1',
    ]);
    for (const [, options] of fetch.mock.calls) expect(options.credentials).toBe('include');
    expect(fetch.mock.calls[1][1].method).toBe('POST');
    expect(fetch.mock.calls[2][1].method).toBe('PATCH');
    expect(fetch.mock.calls[3][1].method).toBe('DELETE');
  });
});
