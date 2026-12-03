import assert from 'node:assert/strict';
import test from 'node:test';
import { validateApplicationInput } from '../src/validators/application.js';

test('application validation trims required fields and applies the default status', () => {
  const result = validateApplicationInput({ company: '  Northstar  ', jobTitle: ' Product Designer ' });
  assert.equal(result.isValid, true);
  assert.equal(result.value.company, 'Northstar');
  assert.equal(result.value.jobTitle, 'Product Designer');
  assert.equal(result.value.status, 'Applied');
});

test('application validation accepts each allowed status and a valid date and URL', () => {
  for (const status of ['Applied', 'Interviewing', 'Selected', 'Rejected']) {
    const result = validateApplicationInput({
      company: 'Northstar', jobTitle: 'Designer', status,
      jobUrl: 'https://jobs.example.test/role', dateApplied: '2026-12-01',
    });
    assert.equal(result.isValid, true);
    assert.equal(result.value.status, status);
    assert.equal(result.value.dateApplied.toISOString(), '2026-12-01T00:00:00.000Z');
  }
});

test('application validation rejects missing required fields, invalid URL, date, and status', () => {
  const result = validateApplicationInput({ company: ' ', jobTitle: '', jobUrl: 'javascript:alert(1)', dateApplied: '2026-02-30', status: 'Offer' });
  assert.equal(result.isValid, false);
  assert.ok(result.errors.company);
  assert.ok(result.errors.jobTitle);
  assert.ok(result.errors.jobUrl);
  assert.ok(result.errors.dateApplied);
  assert.ok(result.errors.status);
});

test('application validation rejects ownership fields and empty updates', () => {
  assert.equal(validateApplicationInput({ company: 'A', jobTitle: 'B', userId: 'attacker' }).errors.body,
    'Application details contain unsupported fields.');
  assert.equal(validateApplicationInput({}, { partial: true }).isValid, false);
});

test('partial validation accepts only fields supplied for update', () => {
  const result = validateApplicationInput({ status: 'Interviewing', notes: 'Follow up' }, { partial: true });
  assert.equal(result.isValid, true);
  assert.deepEqual(result.value, { status: 'Interviewing', notes: 'Follow up' });
});
