export const JWT_ALGORITHM = 'HS256';
export const JWT_ISSUER = 'applytrack-api';
export const JWT_AUDIENCE = 'applytrack-web';
export const JWT_EXPIRY_SECONDS = 15 * 60;

const minimumJwtSecretBytes = 32;

export function validateJwtSecret(secret) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < minimumJwtSecretBytes) {
    throw new Error('JWT_SECRET must contain at least 32 bytes of cryptographically random data.');
  }

  return secret;
}

export function assertJwtSecret() {
  return validateJwtSecret(process.env.JWT_SECRET);
}

export function getJwtSecret() {
  return assertJwtSecret();
}
