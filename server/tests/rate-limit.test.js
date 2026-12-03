import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import request from 'supertest';
import { parseTrustedProxyCidrs } from '../src/config/trustedProxies.js';
import { createRateLimitMiddleware, LOGIN_RATE_LIMIT, REGISTRATION_RATE_LIMIT } from '../src/middleware/rateLimit.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createApp } from '../src/app.js';

const frontendOrigin = 'http://localhost:5173';
process.env.CLIENT_ORIGIN = frontendOrigin;
process.env.TRUSTED_PROXY_CIDRS = '';

class TestFixedWindowStore {
  entries = new Map();
  keys = [];

  async consume(key, { windowMs, now }) {
    this.keys.push(key);
    let entry = this.entries.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
    }
    entry.count += 1;
    this.entries.set(key, entry);
    return { ...entry };
  }
}

function makeRateLimitedApp({ now, registrationService, loginService }) {
  const store = new TestFixedWindowStore();
  const registrationLimiter = createRateLimitMiddleware({
    name: 'registration',
    ...REGISTRATION_RATE_LIMIT,
    store,
    clock: () => now.value,
  });
  const loginLimiter = createRateLimitMiddleware({
    name: 'login',
    ...LOGIN_RATE_LIMIT,
    store,
    clock: () => now.value,
  });
  const router = createAuthRouter({
    registrationService,
    loginService,
    registrationLimiter,
    loginLimiter,
    tokenIssuer: () => 'test-token',
  });
  return { app: createApp({ authenticationRouter: router }), store };
}

async function attempt(app, endpoint, body = { email: 'person@example.test', password: 'long-test-password' }, forwardedIp) {
  let call = request(app).post(`/api/auth/${endpoint}`)
    .set('Origin', frontendOrigin)
    .send(body);
  if (forwardedIp) call = call.set('X-Forwarded-For', forwardedIp);
  return call;
}

test('login permits 10 attempts per IP in 15 minutes, then safely returns 429 and resets', async () => {
  const now = { value: 1_000_000 };
  let serviceCalls = 0;
  const { app, store } = makeRateLimitedApp({
    now,
    loginService: async () => {
      serviceCalls += 1;
      return { ok: false, status: 401, error: { message: 'Email or password is incorrect.' } };
    },
    registrationService: async () => ({ ok: false, status: 409 }),
  });

  for (let index = 0; index < 10; index += 1) {
    assert.equal((await attempt(app, 'login')).status, 401);
  }
  const limited = await attempt(app, 'login');
  assert.equal(limited.status, 429);
  assert.deepEqual(limited.body, { error: { message: 'Too many attempts. Please try again later.' } });
  assert.ok(Number(limited.headers['retry-after']) > 0);
  assert.equal(serviceCalls, 10);

  now.value += LOGIN_RATE_LIMIT.windowMs;
  assert.equal((await attempt(app, 'login')).status, 401);
  assert.equal(serviceCalls, 11);
  assert.equal(new Set(store.keys).size, 1);
});

test('registration permits 5 attempts per IP in one hour and resets after the fixed window', async () => {
  const now = { value: 2_000_000 };
  let serviceCalls = 0;
  const { app } = makeRateLimitedApp({
    now,
    loginService: async () => ({ ok: false, status: 401 }),
    registrationService: async () => {
      serviceCalls += 1;
      return { ok: false, status: 409, error: { message: 'An account with this email already exists.' } };
    },
  });

  for (let index = 0; index < 5; index += 1) {
    assert.equal((await attempt(app, 'register', {
      name: 'Test Person', email: 'person@example.test', password: 'long-test-password',
    })).status, 409);
  }
  const limited = await attempt(app, 'register', {
    name: 'Test Person', email: 'person@example.test', password: 'long-test-password',
  });
  assert.equal(limited.status, 429);
  assert.equal(serviceCalls, 5);

  now.value += REGISTRATION_RATE_LIMIT.windowMs;
  const afterReset = await attempt(app, 'register', {
    name: 'Test Person', email: 'person@example.test', password: 'long-test-password',
  });
  assert.equal(afterReset.status, 409);
  assert.equal(serviceCalls, 6);
});

test('untrusted X-Forwarded-For values cannot change the IP bucket when proxy trust is off', async () => {
  const now = { value: 3_000_000 };
  const { app, store } = makeRateLimitedApp({
    now,
    loginService: async () => ({ ok: false, status: 401, error: { message: 'Email or password is incorrect.' } }),
    registrationService: async () => ({ ok: false, status: 409 }),
  });

  await attempt(app, 'login', undefined, '203.0.113.10');
  await attempt(app, 'login', undefined, '198.51.100.20');
  assert.equal(store.keys[0], store.keys[1]);
  assert.equal(store.keys[0].includes('203.0.113.10'), false);
  assert.equal(store.keys[0].includes('198.51.100.20'), false);
});

test('trusted proxy configuration accepts specific IPs/CIDRs and rejects unsafe values', () => {
  assert.equal(parseTrustedProxyCidrs(''), false);
  assert.deepEqual(
    parseTrustedProxyCidrs('10.10.1.5, 10.20.1.0/24, 2001:db8:1234:5678::/64, ::1'),
    ['10.10.1.5', '10.20.1.0/24', '2001:db8:1234:5678::/64', '::1'],
  );
  assert.throws(() => parseTrustedProxyCidrs('*'));
  assert.throws(() => parseTrustedProxyCidrs('0.0.0.0/0'));
  assert.throws(() => parseTrustedProxyCidrs('::/0'));
  assert.throws(() => parseTrustedProxyCidrs('0.0.0.0/1'));
  assert.throws(() => parseTrustedProxyCidrs('::/1'));
  assert.throws(() => parseTrustedProxyCidrs('10.0.0.0/23'));
  assert.throws(() => parseTrustedProxyCidrs('2001:db8::/63'));
  assert.throws(() => parseTrustedProxyCidrs('not-an-ip'));
});

test('Express ignores forwarded IP headers by default', async () => {
  const app = express();
  app.set('trust proxy', parseTrustedProxyCidrs(''));
  app.get('/client-ip', (request, response) => response.json({ ip: request.ip }));

  const response = await request(app).get('/client-ip').set('X-Forwarded-For', '203.0.113.77');
  assert.notEqual(response.body.ip, '203.0.113.77');
});

test('a configured trusted proxy supplies the client IP used by Express', async () => {
  const app = express();
  app.set('trust proxy', parseTrustedProxyCidrs('127.0.0.1/32, ::ffff:127.0.0.1/128'));
  app.get('/client-ip', (request, response) => {
    response.json({ ip: request.ip, peer: request.socket.remoteAddress });
  });

  const response = await request(app).get('/client-ip').set('X-Forwarded-For', '198.51.100.44');
  assert.equal(response.status, 200);
  assert.equal(response.body.ip, '198.51.100.44');
  assert.notEqual(response.body.ip, response.body.peer);
});

test('an untrusted peer cannot spoof X-Forwarded-For when a different proxy is trusted', async () => {
  const app = express();
  app.set('trust proxy', parseTrustedProxyCidrs('192.0.2.10/32'));
  app.get('/client-ip', (request, response) => {
    response.json({ ip: request.ip, peer: request.socket.remoteAddress });
  });

  const response = await request(app).get('/client-ip').set('X-Forwarded-For', '198.51.100.45');
  assert.equal(response.status, 200);
  assert.equal(response.body.ip, response.body.peer);
  assert.notEqual(response.body.ip, '198.51.100.45');
});

test('a trusted proxy with no forwarded client IP is bucketed by its peer IP', async () => {
  const app = express();
  app.set('trust proxy', parseTrustedProxyCidrs('127.0.0.1/32, ::ffff:127.0.0.1/128'));
  app.get('/client-ip', (request, response) => {
    response.json({ ip: request.ip, peer: request.socket.remoteAddress });
  });

  const response = await request(app).get('/client-ip');
  assert.equal(response.status, 200);
  assert.equal(response.body.ip, response.body.peer);
});

test('malformed forwarded IP data fails closed with a safe response', async () => {
  const store = new TestFixedWindowStore();
  const app = express();
  app.set('trust proxy', parseTrustedProxyCidrs('127.0.0.1/32, ::ffff:127.0.0.1/128'));
  app.post('/login', createRateLimitMiddleware({
    name: 'login', limit: 10, windowMs: 60_000, store,
  }), (_request, response) => response.json({ ok: true }));

  const response = await request(app).post('/login').set('X-Forwarded-For', 'not-an-ip');
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { error: { message: 'Request could not be processed right now.' } });
  assert.equal(store.keys.length, 0);
});

test('a successful login consumes one rate-limit slot', async () => {
  const now = { value: 4_000_000 };
  const { app, store } = makeRateLimitedApp({
    now,
    loginService: async () => ({
      ok: true,
      user: { id: 'user-123', name: 'Test Person', email: 'person@example.test' },
    }),
    registrationService: async () => ({ ok: false, status: 409 }),
  });

  const response = await attempt(app, 'login');
  assert.equal(response.status, 200);
  assert.equal(store.keys.length, 1);
  assert.equal(store.entries.get(store.keys[0]).count, 1);
});

test('rate limiting fails safely when shared storage is unavailable', async () => {
  const app = express();
  const limiter = createRateLimitMiddleware({
    name: 'login',
    limit: 10,
    windowMs: 60_000,
    store: { consume: async () => { throw new Error('database detail must stay private'); } },
  });
  app.post('/login', limiter, (_request, response) => response.json({ ok: true }));

  const response = await request(app).post('/login');
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { error: { message: 'Request could not be processed right now.' } });
  assert.equal(JSON.stringify(response.body).includes('database detail'), false);
});
