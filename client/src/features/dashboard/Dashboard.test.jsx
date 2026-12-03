import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../auth/AuthContext.jsx';
import { AppRoutes } from '../../app/App.jsx';
import { validateApplicationForm } from './ApplicationForm.jsx';

const userProfile = { id: 'user-1', name: 'Riley Example', email: 'riley@example.test' };
const savedApplication = {
  id: 'application-1', company: 'Northstar', jobTitle: 'Designer', jobUrl: '', location: 'Remote',
  status: 'Applied', dateApplied: null, notes: '',
};

function response(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function renderDashboard(handler) {
  vi.stubGlobal('fetch', vi.fn(handler));
  return render(<MemoryRouter initialEntries={['/dashboard']}><AuthProvider><AppRoutes /></AuthProvider></MemoryRouter>);
}

describe('application dashboard', () => {
  it('validates required company/title fields and HTTP(S) job links', () => {
    expect(validateApplicationForm({ company: ' ', jobTitle: '', jobUrl: 'javascript:alert(1)', status: 'Applied', dateApplied: '', notes: '' }))
      .toMatchObject({ company: 'Company is required.', jobTitle: 'Job title is required.', jobUrl: 'Use an HTTP or HTTPS job link.' });
  });

  it('creates and displays a real API response without sending an owner ID', async () => {
    const user = userEvent.setup();
    const created = { ...savedApplication, id: 'application-new', status: 'Interviewing' };
    renderDashboard(async (url, options = {}) => {
      if (url.endsWith('/api/auth/me')) return response(200, { user: userProfile });
      if (url.endsWith('/api/applications') && options.method === 'POST') return response(201, { application: created });
      return response(200, { applications: [] });
    });

    await screen.findByRole('heading', { name: 'Welcome, Riley Example' });
    await user.type(screen.getByLabelText('Company'), 'Northstar');
    await user.type(screen.getByLabelText('Job title'), 'Designer');
    await user.selectOptions(screen.getByLabelText('Status'), 'Interviewing');
    await user.click(screen.getAllByRole('button', { name: 'Add application' }).at(-1));

    expect(await screen.findByText('Northstar')).toBeTruthy();
    expect(screen.getAllByText('Interviewing').length).toBeGreaterThanOrEqual(2);
    const createCall = fetch.mock.calls.find(([url, options]) => url.endsWith('/api/applications') && options.method === 'POST');
    expect(createCall[1].credentials).toBe('include');
    expect(JSON.parse(createCall[1].body)).toEqual({
      company: 'Northstar', jobTitle: 'Designer', jobUrl: '', location: '', status: 'Interviewing', dateApplied: null, notes: '',
    });
    expect(JSON.parse(createCall[1].body)).not.toHaveProperty('userId');
  });

  it('loads the signed-in user’s applications and edits a selected record', async () => {
    const user = userEvent.setup();
    renderDashboard(async (url, options = {}) => {
      if (url.endsWith('/api/auth/me')) return response(200, { user: userProfile });
      if (url.endsWith('/api/applications/application-1') && options.method === 'PATCH') {
        return response(200, { application: { ...savedApplication, jobTitle: 'Senior Designer', status: 'Selected' } });
      }
      return response(200, { applications: [savedApplication] });
    });

    expect(await screen.findByRole('heading', { name: 'Designer' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const titleInput = screen.getByLabelText('Job title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Senior Designer');
    await user.selectOptions(screen.getByLabelText('Status'), 'Selected');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('heading', { name: 'Senior Designer' })).toBeTruthy();
    expect(screen.getAllByText('Selected').length).toBeGreaterThanOrEqual(2);
    const updateCall = fetch.mock.calls.find(([, options]) => options.method === 'PATCH');
    expect(updateCall[1].credentials).toBe('include');
  });

  it('confirms deletion, removes the saved application, and shows an empty state', async () => {
    const user = userEvent.setup();
    renderDashboard(async (url, options = {}) => {
      if (url.endsWith('/api/auth/me')) return response(200, { user: userProfile });
      if (url.endsWith('/api/applications/application-1') && options.method === 'DELETE') return response(200, { message: 'Application deleted.' });
      return response(200, { applications: [savedApplication] });
    });

    await screen.findByRole('heading', { name: 'Designer' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Confirm delete' }));

    expect(await screen.findByText('No applications yet')).toBeTruthy();
    expect(fetch.mock.calls.some(([, options]) => options.method === 'DELETE' && options.credentials === 'include')).toBe(true);
  });

  it('shows server validation errors beside the form and as a useful message', async () => {
    const user = userEvent.setup();
    renderDashboard(async (url, options = {}) => {
      if (url.endsWith('/api/auth/me')) return response(200, { user: userProfile });
      if (url.endsWith('/api/applications') && options.method === 'POST') {
        return response(400, { error: { message: 'Application details are invalid.', fields: { company: 'Company is required.' } } });
      }
      return response(200, { applications: [] });
    });
    await screen.findByRole('heading', { name: 'Welcome, Riley Example' });
    await user.type(screen.getByLabelText('Company'), 'Northstar');
    await user.type(screen.getByLabelText('Job title'), 'Designer');
    await user.click(screen.getAllByRole('button', { name: 'Add application' }).at(-1));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Company is required.')).toBeTruthy();
  });
});
