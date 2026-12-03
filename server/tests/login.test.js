import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import { hashPassword } from '../src/services/password.js';
import { createLoginService } from '../src/services/login.js';

const password = 'correct horse battery';
let passwordHash;

before(async () => {
  passwordHash = await hashPassword(password);
});

function createUserModel(user) {
  const calls = { queries: [], selectedFields: [] };

  return {
    calls,
    model: {
      findOne(query) {
        calls.queries.push(query);
        return {
          async select(fields) {
            calls.selectedFields.push(fields);
            return user;
          },
        };
      },
    },
  };
}

const storedUser = () => ({
  _id: 'user-123',
  name: 'Sam Jobseeker',
  email: 'sam@example.com',
  passwordHash,
  createdAt: new Date('2026-01-02T03:04:05.000Z'),
});

test('login normalizes email, explicitly selects passwordHash, and returns a safe profile', async () => {
  const fake = createUserModel(storedUser());
  const login = createLoginService({ userModel: fake.model });

  const result = await login({ email: '  SAM@example.com  ', password });

  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.deepEqual(fake.calls.queries, [{ email: 'sam@example.com' }]);
  assert.deepEqual(fake.calls.selectedFields, ['+passwordHash']);
  assert.deepEqual(result.user, {
    id: 'user-123',
    name: 'Sam Jobseeker',
    email: 'sam@example.com',
    createdAt: new Date('2026-01-02T03:04:05.000Z'),
  });
  assert.equal(Object.hasOwn(result.user, 'passwordHash'), false);
  assert.equal(Object.hasOwn(result, 'token'), false);
  assert.equal(Object.hasOwn(result, 'jwt'), false);
});

test('login rejects an incorrect password with a generic authentication error', async () => {
  const fake = createUserModel(storedUser());
  const login = createLoginService({ userModel: fake.model });

  const result = await login({ email: 'sam@example.com', password: 'incorrect password' });

  assert.deepEqual(result, {
    ok: false,
    status: 401,
    error: { message: 'Email or password is incorrect.' },
  });
});

test('login returns the same generic authentication error for an unknown email', async () => {
  const fake = createUserModel(null);
  const login = createLoginService({ userModel: fake.model });

  const result = await login({ email: 'unknown@example.com', password });

  assert.deepEqual(result, {
    ok: false,
    status: 401,
    error: { message: 'Email or password is incorrect.' },
  });
});

test('unknown email and incorrect password have identical public errors', async () => {
  const wrongPasswordLogin = createLoginService({ userModel: createUserModel(storedUser()).model });
  const unknownEmailLogin = createLoginService({ userModel: createUserModel(null).model });

  const wrongPassword = await wrongPasswordLogin({ email: 'sam@example.com', password: 'incorrect password' });
  const unknownEmail = await unknownEmailLogin({ email: 'unknown@example.com', password });

  assert.deepEqual(wrongPassword, unknownEmail);
});

test('login returns the generic authentication error for invalid credentials input', async () => {
  const fake = createUserModel(storedUser());
  const login = createLoginService({ userModel: fake.model });

  const result = await login({ email: 'not-an-email', password });

  assert.equal(result.status, 401);
  assert.equal(fake.calls.queries.length, 0);
});
