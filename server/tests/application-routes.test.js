import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createApplicationsRouter } from '../src/routes/applications.js';
import { createApplicationsService } from '../src/services/applications.js';

const frontendOrigin = 'http://applytrack-client.example.test';
const ownerA = '507f1f77bcf86cd799439011';
const ownerB = '507f1f77bcf86cd799439012';
let previousOrigin;

before(() => {
  previousOrigin = process.env.CLIENT_ORIGIN;
  process.env.CLIENT_ORIGIN = frontendOrigin;
});

after(() => {
  if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN;
  else process.env.CLIENT_ORIGIN = previousOrigin;
});

function makeModel(initial = []) {
  const records = initial.map((record) => ({ ...record }));
  return {
    records,
    async create(input) {
      const record = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(), updatedAt: new Date(), ...input };
      records.push(record);
      return record;
    },
    find(filter) {
      return Promise.resolve(records.filter((record) => String(record.userId) === filter.userId));
    },
    async findOne(filter) {
      return records.find((record) => String(record._id) === filter._id && String(record.userId) === filter.userId) || null;
    },
    async findOneAndUpdate(filter, update) {
      const record = records.find((item) => String(item._id) === filter._id && String(item.userId) === filter.userId);
      if (!record) return null;
      Object.assign(record, update.$set, { updatedAt: new Date() });
      return record;
    },
    async findOneAndDelete(filter) {
      const index = records.findIndex((item) => String(item._id) === filter._id && String(item.userId) === filter.userId);
      return index < 0 ? null : records.splice(index, 1)[0];
    },
  };
}

function makeAuth(userId = ownerA) {
  return (_request, _response, next) => {
    _request.auth = Object.freeze({ userId });
    next();
  };
}

function makeApp(model = makeModel(), authenticationMiddleware = makeAuth()) {
  const service = createApplicationsService({ applicationModel: model });
  return { app: createApp({ applicationRouter: createApplicationsRouter({ service, authenticationMiddleware }) }), model };
}

function jsonRequest(app, method, path) {
  return request(app)[method](path).set('Origin', frontendOrigin).send({});
}

test('all application endpoints require authentication', async () => {
  const unauthenticated = (_request, response) => response.status(401).json({ error: { message: 'Authentication required.' } });
  const { app } = makeApp(makeModel(), unauthenticated);
  const id = new mongoose.Types.ObjectId().toString();
  const responses = await Promise.all([
    request(app).get('/api/applications'),
    jsonRequest(app, 'post', '/api/applications'),
    request(app).get(`/api/applications/${id}`),
    jsonRequest(app, 'patch', `/api/applications/${id}`),
    jsonRequest(app, 'delete', `/api/applications/${id}`),
  ]);
  assert.deepEqual(responses.map((response) => response.status), [401, 401, 401, 401, 401]);
});

test('authenticated user can create, list, read, update, and delete an application', async () => {
  const { app, model } = makeApp();
  const created = await request(app).post('/api/applications').set('Origin', frontendOrigin).send({
    company: 'Northstar', jobTitle: 'Designer', status: 'Applied', notes: 'First round submitted.',
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.application.company, 'Northstar');
  assert.equal(Object.hasOwn(created.body.application, 'userId'), false);
  assert.equal(String(model.records[0].userId), ownerA);
  const id = created.body.application.id;

  const list = await request(app).get('/api/applications');
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.applications.map((application) => application.id), [id]);

  const read = await request(app).get(`/api/applications/${id}`);
  assert.equal(read.status, 200);
  assert.equal(read.body.application.jobTitle, 'Designer');

  const updated = await request(app).patch(`/api/applications/${id}`).set('Origin', frontendOrigin).send({
    status: 'Interviewing', location: 'Remote',
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.application.status, 'Interviewing');
  assert.equal(updated.body.application.location, 'Remote');

  const removed = await request(app).delete(`/api/applications/${id}`).set('Origin', frontendOrigin).send({});
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body, { message: 'Application deleted.' });
  assert.equal(model.records.length, 0);
});

test('another user cannot list, read, update, or delete an application', async () => {
  const foreignId = new mongoose.Types.ObjectId();
  const model = makeModel([{
    _id: foreignId, userId: ownerB, company: 'Private Co', jobTitle: 'Private role', status: 'Applied',
    jobUrl: '', location: '', notes: '', dateApplied: null,
  }]);
  const { app } = makeApp(model, makeAuth(ownerA));

  assert.deepEqual((await request(app).get('/api/applications')).body.applications, []);
  assert.equal((await request(app).get(`/api/applications/${foreignId}`)).status, 404);
  assert.equal((await request(app).patch(`/api/applications/${foreignId}`).set('Origin', frontendOrigin).send({ status: 'Rejected' })).status, 404);
  assert.equal((await request(app).delete(`/api/applications/${foreignId}`).set('Origin', frontendOrigin).send({})).status, 404);
  assert.equal(model.records.length, 1);
  assert.equal(model.records[0].status, 'Applied');
});

test('client-supplied userId is rejected and untrusted origins cannot change data', async () => {
  const { app, model } = makeApp();
  const spoofedOwner = await request(app).post('/api/applications').set('Origin', frontendOrigin).send({
    company: 'Northstar', jobTitle: 'Designer', userId: ownerB,
  });
  const crossOrigin = await request(app).post('/api/applications').set('Origin', 'https://attacker.example').send({
    company: 'Northstar', jobTitle: 'Designer',
  });

  assert.equal(spoofedOwner.status, 400);
  assert.equal(crossOrigin.status, 403);
  assert.equal(model.records.length, 0);
});

test('application routes return useful validation and invalid-ID errors', async () => {
  const { app } = makeApp();
  const invalidApplication = await request(app).post('/api/applications').set('Origin', frontendOrigin).send({ company: '' });
  const invalidId = await request(app).get('/api/applications/not-an-object-id');

  assert.equal(invalidApplication.status, 400);
  assert.match(invalidApplication.body.error.fields.company, /required/i);
  assert.equal(invalidId.status, 400);
  assert.equal(invalidId.body.error.message, 'Application ID is invalid.');
});
