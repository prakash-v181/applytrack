import bcrypt from 'bcrypt';

// Benchmark in this environment averaged about 297 ms at cost 12.
export const BCRYPT_SALT_ROUNDS = 12;
const maximumBcryptPasswordBytes = 72;

export async function hashPassword(password) {
  if (typeof password !== 'string') {
    throw new TypeError('Password must be a string.');
  }

  if (Buffer.byteLength(password, 'utf8') > maximumBcryptPasswordBytes) {
    throw new RangeError('Password must be no more than 72 UTF-8 bytes.');
  }

  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(password, passwordHash) {
  if (typeof password !== 'string' || typeof passwordHash !== 'string') return false;
  if (Buffer.byteLength(password, 'utf8') > maximumBcryptPasswordBytes) return false;

  return bcrypt.compare(password, passwordHash);
}
