import assert from 'node:assert/strict';
import test from 'node:test';
import { createApplicationsService } from '../src/services/applications.js';

const ownerA = '507f1f77bcf86cd799439011';
const ownerB = '507f1f77bcf86cd799439012';

function fakeModel(initial = []) {
  const records = initial.map((record) => ({ ...record }));
  const model = {
    records,
    async create(record) {
      const created = { id: `id-${records.length + 1}`, createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'), ...record };
      records.push(created);
      return created;
    },
    find(filter) {
      return Promise.resolve(records.filter((record) => record.userId === filter.userId));
    },
    async findOne(filter) {
      return records.find((record) => record.id === filter._id && record.userId === filter.userId) || null;
    },
    async findOneAndUpdate(filter, update) {
      const record = records.find((item) => item.id === filter._id && item.userId === filter.userId);
      if (!record) return null;
      Object.assign(record, update.$set);
      return record;
    },
    async findOneAndDelete(filter) {
      const index = records.findIndex((item) => item.id === filter._id && item.userId === filter.userId);
      return index < 0 ? null : records.splice(index, 1)[0];
    },
  };
  return model;
}

test('create assigns the authenticated owner and returns no owner field', async () => {
  const model = fakeModel();
  const service = createApplicationsService({ applicationModel: model });
  const result = await service.create(ownerA, { company: 'Northstar', jobTitle: 'Designer' });

  assert.equal(result.ok, true);
  assert.equal(model.records[0].userId, ownerA);
  assert.equal(Object.hasOwn(result.application, 'userId'), false);
});

test('list, read, update, and delete only match the authenticated owner', async () => {
  const model = fakeModel([
    { id: 'owned', userId: ownerA, company: 'A', jobTitle: 'Designer', status: 'Applied' },
    { id: 'foreign', userId: ownerB, company: 'B', jobTitle: 'Engineer', status: 'Interviewing' },
  ]);
  const service = createApplicationsService({ applicationModel: model });

  assert.deepEqual((await service.list(ownerA)).applications.map((item) => item.id), ['owned']);
  assert.equal((await service.getById(ownerA, 'foreign')).status, 404);
  assert.equal((await service.update(ownerA, 'foreign', { status: 'Rejected' })).status, 404);
  assert.equal(model.records.find((item) => item.id === 'foreign').status, 'Interviewing');
  assert.equal((await service.remove(ownerA, 'foreign')).status, 404);
  assert.equal(model.records.some((item) => item.id === 'foreign'), true);
});

test('service reports validation errors without writing a record', async () => {
  const model = fakeModel();
  const service = createApplicationsService({ applicationModel: model });
  const result = await service.create(ownerA, { company: '', jobTitle: '' });

  assert.equal(result.status, 400);
  assert.equal(model.records.length, 0);
});
