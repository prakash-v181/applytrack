import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieClearOptions,
  getAuthCookieOptions,
} from '../src/config/authCookie.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createAuthToken } from '../src/services/jwt.js';

const frontendOrigin = 'http://localhost:5173';
const jwtSecret = randomBytes(32).toString('base64');
const allowRequest = (_request, _response, next) => next();
const user = {
  id: 'user-123',
  name: 'Pat Example',
  email: 'pat@example.com',
  createdAt: '2026-01-02T03:04:05.000Z',
};
let previousOrigin;
let previousSecret;

before(() => {
  previousOrigin = process.env.CLIENT_ORIGIN;
  previousSecret = process.env.JWT_SECRET;
  process.env.CLIENT_ORIGIN = frontendOrigin;
  process.env.JWT_SECRET = jwtSecret;
});

after(() => {
  if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN;
  else process.env.CLIENT_ORIGIN = previousOrigin;
  if (previousSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousSecret;
});

function makeApp({ registrationResult, loginResult, foundUser = user, cookieOptions = getAuthCookieOptions } = {}) {
  const userModel = { findById: async (id) => id === user.id ? foundUser : null };
  const router = createAuthRouter({
    registrationService: async () => registrationResult ?? { ok: true, user },
    loginService: async () => loginResult ?? { ok: true, user },
    tokenIssuer: (id) => createAuthToken(id),
    userModel,
    cookieOptions,
    loginLimiter: allowRequest,
    registrationLimiter: allowRequest,
  });
  return createApp({ authenticationRouter: router });
}

function browserRequest(app, method, path) {
  return request(app)[method](path).set('Origin', frontendOrigin);
}

function sessionCookie() {
  return `${AUTH_COOKIE_NAME}=${createAuthToken(user.id)}`;
}

test('registration validates through the service, sets the session cookie, and returns only the safe profile', async () => {
  let received;
  const app = createApp({
    authenticationRouter: createAuthRouter({
      registrationService: async (input) => {
        received = input;
        return { ok: true, user };
      },
      tokenIssuer: (id) => createAuthToken(id),
      registrationLimiter: allowRequest,
      loginLimiter: allowRequest,
    }),
  });
  const response = await browserRequest(app, 'post', '/api/auth/register')
    .send({ name: user.name, email: user.email, password: 'not-returned-password' });

  assert.equal(response.status, 201);
  assert.deepEqual(received, { name: user.name, email: user.email, password: 'not-returned-password' });
  assert.deepEqual(response.body, { user });
  assert.equal(JSON.stringify(response.body).includes('passwordHash'), false);
  assert.equal(JSON.stringify(response.body).includes('not-returned-password'), false);
  assert.match(response.headers['set-cookie'][0], new RegExp(`^${AUTH_COOKIE_NAME}=`));
  assert.equal(response.headers['set-cookie'][0].includes('HttpOnly'), true);
});

test('login preserves the generic authentication error for failed credentials', async () => {
  const app = makeApp({ loginResult: {
    ok: false,
    status: 401,
    error: { message: 'Email or password is incorrect.' },
  } });
  const response = await browserRequest(app, 'post', '/api/auth/login')
    .send({ email: user.email, password: 'wrong-password' });

  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { error: { message: 'Email or password is incorrect.' } });
  assert.equal(response.headers['set-cookie'], undefined);
});

test('successful login sets the same cookie and returns only a safe profile', async () => {
  const app = makeApp();
  const response = await browserRequest(app, 'post', '/api/auth/login')
    .send({ email: user.email, password: 'correct-password' });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { user });
  assert.match(response.headers['set-cookie'][0], new RegExp(`^${AUTH_COOKIE_NAME}=`));
  assert.equal(JSON.stringify(response.body).includes('passwordHash'), false);
});

test('session cookie persists across protected requests and logout removes it from the client', async () => {
  const browser = request.agent(makeApp());
  const login = await browser.post('/api/auth/login')
    .set('Origin', frontendOrigin)
    .send({ email: user.email, password: 'correct-password' });

  assert.equal(login.status, 200);
  assert.match(login.headers['set-cookie'][0], new RegExp(`^${AUTH_COOKIE_NAME}=`));

  const session = await browser.get('/api/auth/me');
  assert.equal(session.status, 200);
  assert.deepEqual(session.body, { user });

  const logout = await browser.post('/api/auth/logout')
    .set('Origin', frontendOrigin)
    .send({});
  assert.equal(logout.status, 200);
  assert.match(logout.headers['set-cookie'][0], /Expires=Thu, 01 Jan 1970/i);

  const afterLogout = await browser.get('/api/auth/me');
  assert.equal(afterLogout.status, 401);
});

test('authentication routes accept the exact configured LAN frontend origin', async () => {
  const previousOrigin = process.env.CLIENT_ORIGIN;
  const lanOrigin = 'http://192.168.1.5:5173';
  process.env.CLIENT_ORIGIN = lanOrigin;

  try {
    const allowed = await request(makeApp()).post('/api/auth/login')
      .set('Origin', lanOrigin)
      .send({ email: user.email, password: 'correct-password' });
    const rejected = await request(makeApp()).post('/api/auth/login')
      .set('Origin', `${lanOrigin}.attacker.example`)
      .send({ email: user.email, password: 'correct-password' });

    assert.equal(allowed.status, 200);
    assert.equal(rejected.status, 403);
  } finally {
    if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN;
    else process.env.CLIENT_ORIGIN = previousOrigin;
  }
});

test('session cookie uses the approved flags for local and production deployment', async () => {
  const app = makeApp();
  const response = await browserRequest(app, 'post', '/api/auth/login')
    .send({ email: user.email, password: 'correct-password' });
  const cookie = response.headers['set-cookie'][0];

  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Max-Age=900/);
  assert.doesNotMatch(cookie, /; Secure/i);
  assert.doesNotMatch(cookie, /; Domain=/i);

  assert.deepEqual(getAuthCookieOptions({ environment: 'production' }), {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 900000,
  });
  assert.deepEqual(getAuthCookieOptions({ environment: 'production', sameSite: 'none' }), {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: 900000,
  });
});

test('GET /me returns the profile for the verified session user', async () => {
  const app = makeApp();
  const token = createAuthToken(user.id);
  const response = await request(app).get('/api/auth/me').set('Cookie', `${AUTH_COOKIE_NAME}=${token}`);

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { user });
  assert.equal(JSON.stringify(response.body).includes(token), false);
  assert.equal(JSON.stringify(response.body).includes('passwordHash'), false);
});

test('GET /me rejects requests without an authenticated session', async () => {
  const response = await request(makeApp()).get('/api/auth/me');

  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { error: { message: 'Authentication required.' } });
});

test('GET /me returns 401 when the authenticated account no longer exists', async () => {
  const app = makeApp({ foundUser: null });
  const token = createAuthToken(user.id);
  const response = await request(app).get('/api/auth/me').set('Cookie', `${AUTH_COOKIE_NAME}=${token}`);

  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { error: { message: 'Authentication required.' } });
});

test('state-changing auth requests reject non-JSON bodies and untrusted origins', async () => {
  const app = makeApp();
  const wrongType = await browserRequest(app, 'post', '/api/auth/login').type('text').send('hello');
  const wrongOrigin = await request(app).post('/api/auth/login')
    .set('Origin', 'https://attacker.example')
    .send({ email: user.email, password: 'correct-password' });

  assert.equal(wrongType.status, 415);
  assert.equal(wrongOrigin.status, 403);
});

test('registration and logout accept only the exact configured Origin', async () => {
  let registrationCalls = 0;
  const app = createApp({
    authenticationRouter: createAuthRouter({
      registrationService: async () => {
        registrationCalls += 1;
        return { ok: true, user };
      },
      registrationLimiter: allowRequest,
      loginLimiter: allowRequest,
    }),
  });
  const accepted = await browserRequest(app, 'post', '/api/auth/register')
    .send({ name: user.name, email: user.email, password: 'valid-password' });
  const rejected = await request(app).post('/api/auth/logout')
    .set('Origin', 'https://attacker.example')
    .send({});

  assert.equal(accepted.status, 201);
  assert.equal(registrationCalls, 1);
  assert.equal(rejected.status, 403);
});

test('same-origin Vercel proxy registration passes browser checks and sets a secure production cookie', async () => {
  const productionOrigin = 'https://applytrack-ruby-xi.vercel.app';
  const previousOrigin = process.env.CLIENT_ORIGIN;
  process.env.CLIENT_ORIGIN = productionOrigin;

  try {
    const app = makeApp({
      cookieOptions: () => getAuthCookieOptions({ environment: 'production', sameSite: 'lax' }),
    });
    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', productionOrigin)
      .set('Sec-Fetch-Site', 'same-origin')
      .send({ name: user.name, email: user.email, password: 'valid-password-12' });
    const cookie = response.headers['set-cookie']?.[0] || '';

    assert.equal(response.status, 201);
    assert.equal(response.headers['access-control-allow-origin'], productionOrigin);
    assert.equal(response.headers['access-control-allow-credentials'], 'true');
    assert.match(cookie, new RegExp(`^${AUTH_COOKIE_NAME}=`));
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /; Secure/i);
    assert.match(cookie, /Path=\//);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Max-Age=900/);
    assert.doesNotMatch(cookie, /; Domain=/i);
  } finally {
    if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN;
    else process.env.CLIENT_ORIGIN = previousOrigin;
  }
});

test('a valid Referer is accepted when Origin is absent', async () => {
  const app = makeApp();
  const response = await request(app).post('/api/auth/logout')
    .set('Referer', `${frontendOrigin}/settings`)
    .set('Cookie', sessionCookie())
    .send({});

  assert.equal(response.status, 200);
});

test('missing or invalid Origin and Referer are rejected', async () => {
  const app = makeApp();
  const missing = await request(app).post('/api/auth/logout').send({});
  const invalidReferer = await request(app).post('/api/auth/logout')
    .set('Referer', 'not-a-url')
    .send({});

  assert.equal(missing.status, 403);
  assert.equal(invalidReferer.status, 403);
});

test('cross-site Fetch Metadata blocks state-changing auth requests', async () => {
  const app = makeApp();
  const response = await browserRequest(app, 'post', '/api/auth/logout')
    .set('Sec-Fetch-Site', 'cross-site')
    .send({});

  assert.equal(response.status, 403);
});

test('logout requires an authenticated session even when Origin is valid', async () => {
  const response = await browserRequest(makeApp(), 'post', '/api/auth/logout').send({});

  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { error: { message: 'Authentication required.' } });
  assert.equal(response.headers['set-cookie'], undefined);
});

test('logout clears the session cookie with matching scope and security settings', async () => {
  const configuredCookieOptions = () => getAuthCookieOptions({
    environment: 'production',
    sameSite: 'none',
    domain: 'applytrack.example',
  });
  const app = makeApp({ cookieOptions: configuredCookieOptions });
  const response = await browserRequest(app, 'post', '/api/auth/logout')
    .set('Cookie', sessionCookie())
    .send({});
  const cookie = response.headers['set-cookie'][0];
  const setOptions = configuredCookieOptions();
  const clearOptions = getAuthCookieClearOptions(setOptions);

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { message: 'Signed out successfully.' });
  assert.match(cookie, new RegExp(`^${AUTH_COOKIE_NAME}=`));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /SameSite=None/);
  assert.match(cookie, /; Secure/i);
  assert.match(cookie, /; Domain=applytrack\.example/i);
  assert.match(cookie, /Expires=Thu, 01 Jan 1970/i);
  assert.doesNotMatch(JSON.stringify(response.body), /jwt|token|secret/i);
  assert.deepEqual(clearOptions, {
    httpOnly: setOptions.httpOnly,
    secure: setOptions.secure,
    sameSite: setOptions.sameSite,
    path: setOptions.path,
    domain: setOptions.domain,
  });
});
