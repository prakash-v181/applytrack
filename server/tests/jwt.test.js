import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import {
  assertJwtSecret,
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_EXPIRY_SECONDS,
  JWT_ISSUER,
  validateJwtSecret,
} from '../src/config/jwt.js';
import { createAuthToken, verifyAuthToken } from '../src/services/jwt.js';

const testSecret = randomBytes(32).toString('base64');

function withJwtSecret(value, callback) {
  const previousSecret = process.env.JWT_SECRET;
  if (value === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = value;

  try {
    return callback();
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
}

test('JWT includes the required subject, issue time, expiry, issuer, and audience', () => {
  const token = createAuthToken('user-123', testSecret);
  const claims = verifyAuthToken(token, testSecret);
  const decoded = jwt.decode(token, { complete: true });

  assert.equal(decoded.header.alg, JWT_ALGORITHM);
  assert.equal(claims.sub, 'user-123');
  assert.equal(Number.isInteger(claims.iat), true);
  assert.equal(Number.isInteger(claims.exp), true);
  assert.equal(claims.exp - claims.iat, JWT_EXPIRY_SECONDS);
  assert.equal(claims.iss, JWT_ISSUER);
  assert.equal(claims.aud, JWT_AUDIENCE);
});

test('JWT secret validation rejects a missing secret', () => {
  assert.throws(() => validateJwtSecret(undefined), /at least 32 bytes/);
  withJwtSecret(undefined, () => assert.throws(() => assertJwtSecret(), /at least 32 bytes/));
});

test('JWT secret validation rejects a weak secret and accepts 32 random bytes', () => {
  assert.throws(() => validateJwtSecret('too-short'), /at least 32 bytes/);
  assert.equal(validateJwtSecret(testSecret), testSecret);
});

test('JWT verification rejects an invalid signature', () => {
  const token = createAuthToken('user-123', testSecret);
  const otherSecret = randomBytes(32).toString('base64');

  assert.throws(() => verifyAuthToken(token, otherSecret), /invalid signature/i);
});

test('JWT verification rejects expired tokens', () => {
  const expiredToken = jwt.sign(
    { sub: 'user-123' },
    testSecret,
    {
      algorithm: JWT_ALGORITHM,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: -1,
    },
  );

  assert.throws(() => verifyAuthToken(expiredToken, testSecret), jwt.TokenExpiredError);
});

test('JWT verification rejects tokens signed with an algorithm other than HS256', () => {
  const alternateAlgorithmToken = jwt.sign(
    { sub: 'user-123' },
    testSecret,
    {
      algorithm: 'HS384',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: '15m',
    },
  );

  assert.throws(() => verifyAuthToken(alternateAlgorithmToken, testSecret), /invalid algorithm/i);
});
