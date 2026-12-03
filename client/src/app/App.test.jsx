import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { AppRoutes } from './App.jsx';
import { validateRegistrationForm } from '../features/auth/RegisterPage.jsx';

const account = { id: 'user-1', name: 'Riley Example', email: 'riley@example.test' };

function apiResponse(status, data) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><AppRoutes /></AuthProvider></MemoryRouter>);
}

function mockFetch(handler) {
  vi.stubGlobal('fetch', vi.fn(handler));
}

afterEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe('registration form', () => {
  it('validates required fields, email, password length, UTF-8 byte limit, and confirmation', () => {
    expect(validateRegistrationForm({ name: '', email: 'bad', password: 'short', confirmPassword: 'different' }).errors)
      .toMatchObject({ name: 'Enter your full name.', email: 'Enter a valid email address.' });
    expect(validateRegistrationForm({ name: 'Riley', email: 'r@example.test', password: 'short', confirmPassword: 'short' }).errors.password)
      .toMatch(/12 characters/);
    expect(validateRegistrationForm({ name: 'Riley', email: 'r@example.test', password: '123456789012', confirmPassword: 'nope' }).errors.confirmPassword)
      .toBe('Passwords do not match.');
    expect(validateRegistrationForm({ name: 'Riley', email: 'r@example.test', password: `${'a'.repeat(70)}😀`, confirmPassword: `${'a'.repeat(70)}😀` }).errors.password)
      .toMatch(/72 UTF-8 bytes/);
    expect(validateRegistrationForm({ name: 'Riley', email: 'r@example.test', password: '123456789012', confirmPassword: '123456789012' }).errors)
      .toEqual({});
    const exactly72Bytes = `${'a'.repeat(60)}${'😀'.repeat(3)}`;
    expect(validateRegistrationForm({ name: 'Riley', email: 'r@example.test', password: exactly72Bytes, confirmPassword: exactly72Bytes }).errors)
      .toEqual({});
  });

  it('does not submit invalid form values', async () => {
    const user = userEvent.setup();
    mockFetch(async () => apiResponse(401, { error: { message: 'Authentication required.' } }));
    renderAt('/register');
    await screen.findByRole('heading', { name: 'Create your account' });

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Enter your full name.')).toBeTruthy();
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/register'))).toBe(false);
  });

  it('registers with validated values and moves to the protected dashboard', async () => {
    const user = userEvent.setup();
    mockFetch(async (url) => url.endsWith('/api/auth/me')
      ? apiResponse(401, { error: { message: 'Authentication required.' } })
      : apiResponse(201, { user: account }));
    renderAt('/register');
    await screen.findByRole('heading', { name: 'Create your account' });

    await user.type(screen.getByLabelText('Full name'), ' Riley Example ');
    await user.type(screen.getByLabelText('Email'), 'Riley@Example.test');
    await user.type(screen.getByLabelText('Password'), 'long-password-12');
    await user.type(screen.getByLabelText('Confirm password'), 'long-password-12');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Welcome, Riley Example' })).toBeTruthy();
    const registerCall = fetch.mock.calls.find(([url]) => url.endsWith('/api/auth/register'));
    expect(registerCall[1].credentials).toBe('include');
    expect(JSON.parse(registerCall[1].body)).toEqual({
      name: 'Riley Example', email: 'riley@example.test', password: 'long-password-12',
    });
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});

describe('authentication state and routes', () => {
  it('shows a loading state and redirects an unauthenticated dashboard visit to login', async () => {
    let finishRequest;
    mockFetch(() => new Promise((resolve) => { finishRequest = resolve; }));
    renderAt('/dashboard');

    expect(screen.getByRole('status').textContent).toContain('Checking your session');
    finishRequest(apiResponse(401, { error: { message: 'Authentication required.' } }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeTruthy();
  });

  it('restores a user from /me at startup and shows no fabricated application records', async () => {
    mockFetch(async () => apiResponse(200, { user: account }));
    renderAt('/dashboard');

    expect(await screen.findByRole('heading', { name: 'Welcome, Riley Example' })).toBeTruthy();
    expect(screen.getByText('No applications yet')).toBeTruthy();
    expect(screen.queryByText('Northstar Studio')).toBeNull();
    expect(fetch.mock.calls[0][0]).toBe('/api/auth/me');
    expect(fetch.mock.calls[0][1].credentials).toBe('include');
  });

  it('shows a login API error and a link to registration', async () => {
    const user = userEvent.setup();
    mockFetch(async (url, options) => {
      if (url.endsWith('/api/auth/me')) return apiResponse(401, { error: { message: 'Authentication required.' } });
      if (options.method === 'POST') return apiResponse(401, { error: { message: 'Email or password is incorrect.' } });
      return apiResponse(500, {});
    });
    renderAt('/login');
    await screen.findByRole('heading', { name: 'Welcome back' });
    await user.type(screen.getByLabelText('Email'), 'riley@example.test');
    await user.type(screen.getByLabelText('Password'), 'long-password-12');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Email or password is incorrect.');
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe('/register');
  });

  it('logs in successfully and opens the user dashboard', async () => {
    const user = userEvent.setup();
    mockFetch(async (url, options) => {
      if (url.endsWith('/api/auth/me')) return apiResponse(401, { error: { message: 'Authentication required.' } });
      if (options.method === 'POST') return apiResponse(200, { user: account });
      return apiResponse(500, {});
    });
    renderAt('/login');
    await screen.findByRole('heading', { name: 'Welcome back' });
    await user.type(screen.getByLabelText('Email'), 'Riley@Example.test');
    await user.type(screen.getByLabelText('Password'), 'long-password-12');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Welcome, Riley Example' })).toBeTruthy();
    const loginCall = fetch.mock.calls.find(([url]) => url.endsWith('/api/auth/login'));
    expect(loginCall[1].credentials).toBe('include');
    expect(JSON.parse(loginCall[1].body)).toEqual({ email: 'riley@example.test', password: 'long-password-12' });
  });

  it('keeps the dashboard unavailable and offers retry when session lookup has a server error', async () => {
    const user = userEvent.setup();
    let meRequests = 0;
    mockFetch(async () => {
      meRequests += 1;
      return meRequests === 1
        ? apiResponse(503, { error: { message: 'Unable to reach ApplyTrack. Check your connection and try again.' } })
        : apiResponse(200, { user: account });
    });
    renderAt('/dashboard');

    expect(await screen.findByRole('heading', { name: 'We couldn’t check your session' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Welcome, Riley Example' })).toBeTruthy();
  });

  it('logs out, clears auth state, and returns to login', async () => {
    const user = userEvent.setup();
    mockFetch(async (url) => {
      if (url.endsWith('/api/auth/me')) return apiResponse(200, { user: account });
      return apiResponse(200, { message: 'Signed out successfully.' });
    });
    renderAt('/dashboard');
    await screen.findByRole('heading', { name: 'Welcome, Riley Example' });
    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeTruthy();
    const logoutCall = fetch.mock.calls.find(([url]) => url.endsWith('/api/auth/logout'));
    expect(logoutCall[1].credentials).toBe('include');
    expect(logoutCall[1].method).toBe('POST');
  });
});
