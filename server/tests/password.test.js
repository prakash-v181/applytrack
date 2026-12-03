import assert from 'node:assert/strict';
import test from 'node:test';
import { BCRYPT_SALT_ROUNDS, hashPassword } from '../src/services/password.js';

test('password hashing uses the benchmarked bcrypt cost', async () => {
  const password = 'correct horse battery';
  const hash = await hashPassword(password);

  assert.notEqual(hash, password);
  assert.equal(hash.startsWith('$2'), true);
  assert.equal(BCRYPT_SALT_ROUNDS, 12);
  assert.equal((await import('bcrypt')).default.getRounds(hash), BCRYPT_SALT_ROUNDS);
  assert.equal(await (await import('bcrypt')).default.compare(password, hash), true);
});

test('password hashing independently rejects input above bcrypt’s byte limit', async () => {
  await assert.rejects(
    hashPassword('😀'.repeat(19)),
    /72 UTF-8 bytes/,
  );
});
