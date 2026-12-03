import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcrypt';
import { createRegistrationService } from '../src/services/registration.js';
import { BCRYPT_SALT_ROUNDS } from '../src/services/password.js';

const validInput = {
  name: '  Sam Jobseeker  ',
  email: '  SAM@example.com  ',
  password: 'correct horse battery',
};

function makeUserModel({ existingUser = null, createError = null } = {}) {
  const calls = { findOne: [], create: [] };
  let savedUser;

  return {
    calls,
    get savedUser() {
      return savedUser;
    },
    model: {
      async findOne(query) {
        calls.findOne.push(query);
        return existingUser;
      },
      async create(document) {
        calls.create.push(document);
        if (createError) throw createError;
        savedUser = {
          _id: 'user-123',
          ...document,
          createdAt: new Date('2026-01-02T03:04:05.000Z'),
        };
        return savedUser;
      },
    },
  };
}

test('registration hashes the password and returns only a safe profile', async () => {
  const fake = makeUserModel();
  const registerUser = createRegistrationService({ userModel: fake.model });
  const result = await registerUser(validInput);

  assert.equal(result.ok, true);
  assert.equal(result.status, 201);
  assert.deepEqual(result.user, {
    id: 'user-123',
    name: 'Sam Jobseeker',
    email: 'sam@example.com',
    createdAt: new Date('2026-01-02T03:04:05.000Z'),
  });
  assert.equal(Object.hasOwn(result.user, 'passwordHash'), false);
  assert.equal(Object.hasOwn(result.user, 'password'), false);

  assert.equal(Object.hasOwn(fake.savedUser, 'password'), false);
  assert.notEqual(fake.savedUser.passwordHash, validInput.password);
  assert.equal(bcrypt.getRounds(fake.savedUser.passwordHash), BCRYPT_SALT_ROUNDS);
  assert.equal(await bcrypt.compare(validInput.password, fake.savedUser.passwordHash), true);
  assert.deepEqual(fake.calls.findOne, [{ email: 'sam@example.com' }]);
});

test('registration rejects invalid input before database or hashing work', async () => {
  const fake = makeUserModel();
  let hashCalled = false;
  const registerUser = createRegistrationService({
    userModel: fake.model,
    passwordHasher: async () => {
      hashCalled = true;
      return 'unused-hash';
    },
  });

  const result = await registerUser({ ...validInput, password: 'too short' });

  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
  assert.ok(result.error.fields.password);
  assert.equal(hashCalled, false);
  assert.equal(fake.calls.findOne.length, 0);
  assert.equal(fake.calls.create.length, 0);
});

test('registration returns a safe conflict when the normalized email already exists', async () => {
  const fake = makeUserModel({ existingUser: { email: 'sam@example.com' } });
  let hashCalled = false;
  const registerUser = createRegistrationService({
    userModel: fake.model,
    passwordHasher: async () => {
      hashCalled = true;
      return 'unused-hash';
    },
  });

  const result = await registerUser(validInput);

  assert.deepEqual(result, {
    ok: false,
    status: 409,
    error: { message: 'An account with this email already exists.' },
  });
  assert.equal(hashCalled, false);
  assert.equal(fake.calls.create.length, 0);
});

test('registration safely handles a duplicate-key race without exposing database details', async () => {
  const privateDatabaseMessage = 'private database error detail';
  const fake = makeUserModel({
    createError: Object.assign(new Error(privateDatabaseMessage), { code: 11000 }),
  });
  const registerUser = createRegistrationService({
    userModel: fake.model,
    passwordHasher: async () => 'bcrypt-hash-placeholder',
  });

  const result = await registerUser(validInput);

  assert.equal(result.status, 409);
  assert.equal(JSON.stringify(result).includes(privateDatabaseMessage), false);
  assert.equal(JSON.stringify(result).includes('bcrypt-hash-placeholder'), false);
});

test('registration hides unexpected database errors behind a generic response', async () => {
  const privateDatabaseMessage = 'private database error detail';
  const fake = makeUserModel({
    createError: new Error(privateDatabaseMessage),
  });
  const registerUser = createRegistrationService({
    userModel: fake.model,
    passwordHasher: async () => 'bcrypt-hash-placeholder',
  });

  const result = await registerUser(validInput);

  assert.deepEqual(result, {
    ok: false,
    status: 500,
    error: { message: 'Unable to create the account right now.' },
  });
  assert.equal(JSON.stringify(result).includes(privateDatabaseMessage), false);
});
