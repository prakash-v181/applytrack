import jwt from 'jsonwebtoken';
import {
  getJwtSecret,
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_EXPIRY_SECONDS,
  JWT_ISSUER,
  validateJwtSecret,
} from '../config/jwt.js';

export function createAuthToken(userId, secret = getJwtSecret()) {
  if (userId === undefined || userId === null || String(userId).length === 0) {
    throw new TypeError('A user ID is required to create an authentication token.');
  }

  return jwt.sign({}, validateJwtSecret(secret), {
    algorithm: JWT_ALGORITHM,
    subject: String(userId),
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: JWT_EXPIRY_SECONDS,
  });
}

export function verifyAuthToken(token, secret = getJwtSecret()) {
  return jwt.verify(token, validateJwtSecret(secret), {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}
