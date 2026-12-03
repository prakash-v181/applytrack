import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test, { after, before } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AUTH_COOKIE_NAME } from '../src/config/authCookie.js';
import { JWT_ALGORITHM, JWT_AUDIENCE, JWT_ISSUER } from '../src/config/jwt.js';
import { TEST_DATABASE_NAME, validateTestDatabaseUri } from '../src/config/testDatabaseUri.js';
import Application from '../src/models/Application.js';
import RateLimit from '../src/models/RateLimit.js';
import User from '../src/models/User.js';
import { createApplicationsRouter } from '../src/routes/applications.js';
import { createAuthRouter } from '../src/routes/auth.js';
import {
  createMongoRateLimitStore,
  createRateLimitMiddleware,
  LOGIN_RATE_LIMIT,
} from '../src/middleware/rateLimit.js';
import { createLoginService } from '../src/services/login.js';
import { createRegistrationService } from '../src/services/registration.js';
import { createApplicationsService } from '../src/services/applications.js';

const testUri = validateTestDatabaseUri(process.env.MONGODB_TEST_URI);
const frontendOrigin = 'http://localhost:5173';
const jwtSecret = randomBytes(32).toString('base64');
let previousClientOrigin;
let previousJwtSecret;
let testConnection;
let TestUser;
let TestRateLimit;
let TestApplication;
let app;
const ownedUserEmails = new Set();
const ownedRateLimitKeys = new Set();
const ownedApplicationIds = new Set();

before(async () => {
  previousClientOrigin = process.env.CLIENT_ORIGIN;
  previousJwtSecret = process.env.JWT_SECRET;
  process.env.CLIENT_ORIGIN = frontendOrigin;
  process.env.JWT_SECRET = jwtSecret;

  testConnection = await mongoose.createConnection(testUri).asPromise();
  if (testConnection.db.databaseName !== TEST_DATABASE_NAME) {
    await testConnection.close();
    testConnection = undefined;
    throw new Error(`MONGODB_TEST_URI must connect to ${TEST_DATABASE_NAME}.`);
  }

  TestUser = testConnection.model('User', User.schema);
  TestRateLimit = testConnection.model('RateLimit', RateLimit.schema);
  TestApplication = testConnection.model('Application', Application.schema);
  if (TestUser.collection.name !== 'users'
    || TestRateLimit.collection.name !== 'request_rate_limits'
    || TestApplication.collection.name !== 'applications') {
    throw new Error('Integration test cleanup is restricted to users, request_rate_limits, and applications.');
  }
  await TestUser.init();
  await TestRateLimit.init();
  await TestApplication.init();

  const noDatabaseLimit = (_request, _response, next) => next();
  const router = createAuthRouter({
    registrationService: createRegistrationService({ userModel: TestUser }),
    loginService: createLoginService({ userModel: TestUser }),
    userModel: TestUser,
    registrationLimiter: noDatabaseLimit,
    loginLimiter: noDatabaseLimit,
  });
  const applicationRouter = createApplicationsRouter({
    service: createApplicationsService({ applicationModel: TestApplication }),
  });
  app = createApp({ authenticationRouter: router, applicationRouter });
});

after(async () => {
  try {
    if (testConnection) await cleanOwnedTestDocuments();
  } finally {
    try {
      if (testConnection) await testConnection.close();
    } finally {
      if (previousClientOrigin === undefined) delete process.env.CLIENT_ORIGIN;
      else process.env.CLIENT_ORIGIN = previousClientOrigin;
      if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = previousJwtSecret;
    }
  }
});

async function cleanOwnedTestDocuments() {
  const cleanupOperations = [];
  if (TestUser && ownedUserEmails.size > 0) {
    if (TestUser.collection.name !== 'users') throw new Error('Refusing to clean a collection other than users.');
    cleanupOperations.push(TestUser.deleteMany({ email: { $in: [...ownedUserEmails] } }));
  }
  if (TestRateLimit && ownedRateLimitKeys.size > 0) {
    if (TestRateLimit.collection.name !== 'request_rate_limits') {
      throw new Error('Refusing to clean a collection other than request_rate_limits.');
    }
    cleanupOperations.push(TestRateLimit.deleteMany({ key: { $in: [...ownedRateLimitKeys] } }));
  }
  if (TestApplication && ownedApplicationIds.size > 0) {
    if (TestApplication.collection.name !== 'applications') {
      throw new Error('Refusing to clean a collection other than applications.');
    }
    cleanupOperations.push(TestApplication.deleteMany({ _id: { $in: [...ownedApplicationIds] } }));
  }

  const results = await Promise.allSettled(cleanupOperations);
  const failedCleanup = results.find((result) => result.status === 'rejected');
  if (failedCleanup) throw failedCleanup.reason;
}

function jsonPost(path, body) {
  return request(app).post(path).set('Origin', frontendOrigin).send(body);
}

function cookieFrom(response) {
  const cookie = response.headers['set-cookie']?.[0];
  assert.ok(cookie, 'expected an authentication cookie');
  return cookie.split(';', 1)[0];
}

function registrationInput(email, name = 'Integration User') {
  ownedUserEmails.add(email.toLowerCase());
  return { name, email, password: 'integration-password-12' };
}

function trackedMongoRateLimitStore() {
  const store = createMongoRateLimitStore(TestRateLimit);
  return {
    consume(key, options) {
      // The MongoDB store persists a digest; retain only this unique test key's digest for teardown.
      ownedRateLimitKeys.add(createHash('sha256').update(key).digest('hex'));
      return store.consume(key, options);
    },
  };
}

test('MongoDB integration: registration and login create a safe session', async () => {
  const input = registrationInput(`register-${randomBytes(6).toString('hex')}@example.test`);
  const registered = await jsonPost('/api/auth/register', input);

  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.email, input.email);
  assert.equal(JSON.stringify(registered.body).includes('passwordHash'), false);
  assert.equal(JSON.stringify(registered.body).includes(input.password), false);
  assert.match(registered.headers['set-cookie'][0], new RegExp(`^${AUTH_COOKIE_NAME}=`));

  const login = await jsonPost('/api/auth/login', {
    email: input.email.toUpperCase(),
    password: input.password,
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.id, registered.body.user.id);
  assert.equal(JSON.stringify(login.body).includes('passwordHash'), false);
  assert.match(login.headers['set-cookie'][0], new RegExp(`^${AUTH_COOKIE_NAME}=`));
});

test('MongoDB integration: the real unique email index rejects duplicate records', async () => {
  const email = `unique-${randomBytes(6).toString('hex')}@example.test`;
  ownedUserEmails.add(email);
  const document = { name: 'Index Test', email, passwordHash: 'test-only-hash-value' };
  const results = await Promise.allSettled([
    TestUser.create(document),
    TestUser.create(document),
  ]);

  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  const duplicate = results.find((result) => result.status === 'rejected');
  assert.equal(duplicate.reason.code, 11000);
});

test('MongoDB integration: the shared rate-limit store counts and resets fixed windows', async () => {
  const store = trackedMongoRateLimitStore();
  const key = `rate-test:${randomBytes(8).toString('hex')}`;
  const now = Date.now();
  const windowMs = 30_000;

  assert.deepEqual(await store.consume(key, { windowMs, now }), { count: 1, resetAt: now + windowMs });
  assert.deepEqual(await store.consume(key, { windowMs, now: now + 1_000 }), { count: 2, resetAt: now + windowMs });
  assert.deepEqual(await store.consume(key, { windowMs, now: now + windowMs }), {
    count: 1,
    resetAt: now + windowMs * 2,
  });
});

test('MongoDB integration: concurrent login attempts cannot exceed the configured limit', async () => {
  const store = trackedMongoRateLimitStore();
  const noDatabaseLimit = (_request, _response, next) => next();
  let loginServiceCalls = 0;
  const loginLimiter = createRateLimitMiddleware({
    name: `concurrent-login-${randomBytes(8).toString('hex')}`,
    ...LOGIN_RATE_LIMIT,
    store,
  });
  const router = createAuthRouter({
    loginService: async () => {
      loginServiceCalls += 1;
      return { ok: false, status: 401, error: { message: 'Email or password is incorrect.' } };
    },
    registrationService: async () => ({ ok: false, status: 409 }),
    loginLimiter,
    registrationLimiter: noDatabaseLimit,
  });
  const concurrentApp = createApp({ authenticationRouter: router });
  const responses = await Promise.all(Array.from({ length: 25 }, () => request(concurrentApp)
    .post('/api/auth/login')
    .set('Origin', frontendOrigin)
    .send({ email: 'person@example.test', password: 'integration-password-12' })));

  assert.equal(responses.filter((response) => response.status === 401).length, LOGIN_RATE_LIMIT.limit);
  assert.equal(responses.filter((response) => response.status === 429).length, 25 - LOGIN_RATE_LIMIT.limit);
  assert.equal(loginServiceCalls, LOGIN_RATE_LIMIT.limit);
});

test('MongoDB integration: /me returns the account from the verified JWT', async () => {
  const input = registrationInput(`me-${randomBytes(6).toString('hex')}@example.test`);
  const registered = await jsonPost('/api/auth/register', input);
  const cookie = cookieFrom(registered);
  const response = await request(app)
    .get('/api/auth/me')
    .set('Cookie', cookie);

  assert.equal(response.status, 200);
  assert.equal(response.body.user.id, registered.body.user.id);
  assert.equal(response.body.user.email, input.email);
  assert.equal(JSON.stringify(response.body).includes('passwordHash'), false);
});

test('MongoDB integration: logout expires the session cookie', async () => {
  const input = registrationInput(`logout-${randomBytes(6).toString('hex')}@example.test`);
  const registered = await jsonPost('/api/auth/register', input);
  const response = await request(app)
    .post('/api/auth/logout')
    .set('Origin', frontendOrigin)
    .set('Cookie', cookieFrom(registered))
    .send({});
  const clearedCookie = response.headers['set-cookie']?.[0] || '';

  assert.equal(response.status, 200);
  assert.match(clearedCookie, new RegExp(`^${AUTH_COOKIE_NAME}=`));
  assert.match(clearedCookie, /Expires=Thu, 01 Jan 1970/i);
  assert.equal(JSON.stringify(response.body).includes(jwtSecret), false);
});

test('MongoDB integration: invalid and expired sessions cannot access /me', async () => {
  const wrongSecretToken = jwt.sign({ sub: new mongoose.Types.ObjectId().toString() }, randomBytes(32).toString('base64'), {
    algorithm: JWT_ALGORITHM,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: '15m',
  });
  const expiredToken = jwt.sign({ sub: new mongoose.Types.ObjectId().toString() }, jwtSecret, {
    algorithm: JWT_ALGORITHM,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: -1,
  });

  for (const token of [wrongSecretToken, expiredToken]) {
    const response = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${token}`);
    assert.equal(response.status, 401);
    assert.deepEqual(response.body, { error: { message: 'Authentication required.' } });
  }
});

test('MongoDB integration: caller-supplied IDs cannot change which /me account is returned', async () => {
  const firstInput = registrationInput(`first-${randomBytes(6).toString('hex')}@example.test`, 'First User');
  const secondInput = registrationInput(`second-${randomBytes(6).toString('hex')}@example.test`, 'Second User');
  const first = await jsonPost('/api/auth/register', firstInput);
  const second = await jsonPost('/api/auth/register', secondInput);
  const response = await request(app)
    .get(`/api/auth/me?userId=${second.body.user.id}`)
    .set('Cookie', cookieFrom(first))
    .set('X-User-Id', second.body.user.id);

  assert.equal(response.status, 200);
  assert.equal(response.body.user.id, first.body.user.id);
  assert.equal(response.body.user.email, firstInput.email);
});

test('MongoDB integration: application CRUD persists only the authenticated owner’s records', async () => {
  const input = registrationInput(`application-owner-${randomBytes(6).toString('hex')}@example.test`);
  const registered = await jsonPost('/api/auth/register', input);
  assert.equal(registered.status, 201);
  const cookie = cookieFrom(registered);

  const created = await request(app)
    .post('/api/applications')
    .set('Origin', frontendOrigin)
    .set('Cookie', cookie)
    .send({ company: 'Northstar', jobTitle: 'Product Designer', status: 'Applied' });

  assert.equal(created.status, 201);
  assert.equal(created.body.application.company, 'Northstar');
  assert.equal(Object.hasOwn(created.body.application, 'userId'), false);
  const applicationId = created.body.application.id;
  assert.ok(applicationId);
  ownedApplicationIds.add(new mongoose.Types.ObjectId(applicationId));

  const listed = await request(app).get('/api/applications').set('Cookie', cookie);
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body.applications.map((record) => record.id), [applicationId]);

  const updated = await request(app)
    .patch(`/api/applications/${applicationId}`)
    .set('Origin', frontendOrigin)
    .set('Cookie', cookie)
    .send({ status: 'Interviewing', notes: 'Technical interview scheduled' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.application.status, 'Interviewing');
  assert.equal(updated.body.application.notes, 'Technical interview scheduled');

  const removed = await request(app)
    .delete(`/api/applications/${applicationId}`)
    .set('Origin', frontendOrigin)
    .set('Cookie', cookie)
    .send({});
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body, { message: 'Application deleted.' });
  assert.equal(await TestApplication.exists({ _id: applicationId }), null);
});

test('MongoDB integration: one user cannot read, update, or delete another user’s application', async () => {
  const ownerInput = registrationInput(`owner-${randomBytes(6).toString('hex')}@example.test`);
  const otherInput = registrationInput(`other-${randomBytes(6).toString('hex')}@example.test`);
  const owner = await jsonPost('/api/auth/register', ownerInput);
  const other = await jsonPost('/api/auth/register', otherInput);
  const ownerCookie = cookieFrom(owner);
  const otherCookie = cookieFrom(other);

  const created = await request(app)
    .post('/api/applications')
    .set('Origin', frontendOrigin)
    .set('Cookie', ownerCookie)
    .send({ company: 'Private Company', jobTitle: 'Engineer' });
  assert.equal(created.status, 201);
  const applicationId = created.body.application.id;
  ownedApplicationIds.add(new mongoose.Types.ObjectId(applicationId));

  const ownerRecord = await TestApplication.findById(applicationId).lean();
  assert.equal(ownerRecord.userId.toString(), owner.body.user.id);

  const read = await request(app).get(`/api/applications/${applicationId}`).set('Cookie', otherCookie);
  assert.equal(read.status, 404);

  const update = await request(app)
    .patch(`/api/applications/${applicationId}`)
    .set('Origin', frontendOrigin)
    .set('Cookie', otherCookie)
    .send({ status: 'Rejected' });
  assert.equal(update.status, 404);

  const remove = await request(app)
    .delete(`/api/applications/${applicationId}`)
    .set('Origin', frontendOrigin)
    .set('Cookie', otherCookie)
    .send({});
  assert.equal(remove.status, 404);

  const stillOwned = await TestApplication.findById(applicationId).lean();
  assert.ok(stillOwned);
  assert.equal(stillOwned.userId.toString(), owner.body.user.id);
  assert.equal(stillOwned.status, 'Applied');
  const otherList = await request(app).get('/api/applications').set('Cookie', otherCookie);
  assert.deepEqual(otherList.body.applications, []);
});
