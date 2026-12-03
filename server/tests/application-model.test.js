import assert from 'node:assert/strict';
import test from 'node:test';
import Application, { APPLICATION_STATUSES } from '../src/models/Application.js';

test('application schema requires an owner and required job details with approved status values', () => {
  assert.equal(Application.schema.path('userId').isRequired, true);
  assert.equal(Application.schema.path('company').isRequired, true);
  assert.equal(Application.schema.path('jobTitle').isRequired, true);
  assert.deepEqual(Application.schema.path('status').enumValues, APPLICATION_STATUSES);
  assert.deepEqual(APPLICATION_STATUSES, ['Applied', 'Interviewing', 'Selected', 'Rejected']);
  assert.equal(Application.schema.path('userId').options.ref, 'User');
});

test('application schema indexes owner and recency for private dashboard queries', () => {
  assert.equal(Application.schema.indexes().some(([fields]) => fields.userId === 1 && fields.updatedAt === -1), true);
});

test('application documents validate locally without a MongoDB connection', () => {
  const application = new Application({
    userId: '507f1f77bcf86cd799439011', company: 'Northstar', jobTitle: 'Designer', status: 'Applied',
  });
  assert.equal(application.validateSync(), undefined);

  const invalid = new Application({
    userId: '507f1f77bcf86cd799439011', company: 'Northstar', jobTitle: 'Designer', status: 'Offer',
  });
  assert.equal(Boolean(invalid.validateSync()?.errors.status), true);
});
