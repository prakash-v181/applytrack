import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AUTH_COOKIE_NAME } from '../src/config/authCookie.js';
import { JWT_ALGORITHM, JWT_AUDIENCE, JWT_ISSUER } from '../src/config/jwt.js';
import { createAuthToken } from '../src/services/jwt.js';
import { authenticate } from '../src/middleware/authenticate.js';

const jwtSecret = randomBytes(32).toString('base64');
let previousJwtSecret;

before(() => {
  previousJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = jwtSecret;
});

after(() => {
  if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousJwtSecret;
});

function makeRequest(cookie, extra = {}) {
  return {
    headers: cookie === undefined ? {} : { cookie, ...extra.headers },
    body: extra.body ?? {},
    query: extra.query ?? {},
  };
}

function runMiddleware(request) {
  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  let nextCalled = false;

  authenticate(request, response, () => {
    nextCalled = true;
  });

  return { request, response, nextCalled };
}

function cookieFor(token) {
  return `${AUTH_COOKIE_NAME}=${token}`;
}

function tokenWith(overrides = {}) {
  return jwt.sign(
    { sub: 'user-verified-123' },
    jwtSecret,
    {
      algorithm: JWT_ALGORITHM,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: '15m',
      ...overrides,
    },
  );
}

function assertUnauthorized(result) {
  assert.equal(result.response.statusCode, 401);
  assert.deepEqual(result.response.body, {
    error: { message: 'Authentication required.' },
  });
  assert.equal(result.nextCalled, false);
}

test('middleware rejects a missing authentication cookie safely', () => {
  assertUnauthorized(runMiddleware(makeRequest(undefined)));
});

test('middleware rejects a malformed token safely', () => {
  assertUnauthorized(runMiddleware(makeRequest(cookieFor('not-a-jwt'))));
});

test('middleware rejects a token with an invalid signature', () => {
  const token = createAuthToken('user-verified-123', randomBytes(32).toString('base64'));
  assertUnauthorized(runMiddleware(makeRequest(cookieFor(token))));
});

test('middleware rejects an expired token', () => {
  const token = tokenWith({ expiresIn: -1 });
  assertUnauthorized(runMiddleware(makeRequest(cookieFor(token))));
});

test('middleware rejects a token with the wrong issuer', () => {
  const token = tokenWith({ issuer: 'other-api' });
  assertUnauthorized(runMiddleware(makeRequest(cookieFor(token))));
});

test('middleware rejects a token with the wrong audience', () => {
  const token = tokenWith({ audience: 'other-client' });
  assertUnauthorized(runMiddleware(makeRequest(cookieFor(token))));
});

test('middleware rejects an unsupported JWT algorithm', () => {
  const token = tokenWith({ algorithm: 'HS384' });
  assertUnauthorized(runMiddleware(makeRequest(cookieFor(token))));
});

test('middleware attaches the user ID from the verified sub claim', () => {
  const token = createAuthToken('user-verified-123');
  const result = runMiddleware(makeRequest(`other=value; ${cookieFor(token)}`));

  assert.equal(result.nextCalled, true);
  assert.deepEqual(result.request.auth, { userId: 'user-verified-123' });
  assert.equal(Object.isFrozen(result.request.auth), true);
});

test('request-supplied user IDs cannot override the verified identity', () => {
  const token = createAuthToken('user-verified-123');
  const request = makeRequest(cookieFor(token), {
    headers: { 'x-user-id': 'user-attacker-456' },
    body: { userId: 'user-attacker-456' },
    query: { userId: 'user-attacker-456' },
  });
  const result = runMiddleware(request);

  assert.equal(result.nextCalled, true);
  assert.equal(result.request.auth.userId, 'user-verified-123');
  assert.equal(result.request.body.userId, 'user-attacker-456');
  assert.equal(result.request.query.userId, 'user-attacker-456');
  assert.equal(result.request.headers['x-user-id'], 'user-attacker-456');
});
