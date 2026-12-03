import { AUTH_COOKIE_NAME } from '../config/authCookie.js';
import { verifyAuthToken } from '../services/jwt.js';

const unauthorizedResponse = {
  error: { message: 'Authentication required.' },
};

function readAuthCookie(cookieHeader) {
  if (typeof cookieHeader !== 'string' || cookieHeader.length === 0) return null;

  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;

    const name = part.slice(0, separator).trim();
    if (name !== AUTH_COOKIE_NAME) continue;

    const value = part.slice(separator + 1).trim();
    return value.length > 0 ? value : null;
  }

  return null;
}

export function authenticate(request, response, next) {
  const token = readAuthCookie(request.headers?.cookie);
  if (!token) return response.status(401).json(unauthorizedResponse);

  try {
    const claims = verifyAuthToken(token);
    if (typeof claims.sub !== 'string' || claims.sub.length === 0) {
      return response.status(401).json(unauthorizedResponse);
    }

    request.auth = Object.freeze({ userId: claims.sub });
    return next();
  } catch {
    return response.status(401).json(unauthorizedResponse);
  }
}
