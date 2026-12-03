// Shared by authentication middleware and cookie setting/clearing routes.
export const AUTH_COOKIE_NAME = 'applytrack_session';

export function getAuthCookieOptions({
  environment = process.env.NODE_ENV || 'development',
  sameSite = process.env.AUTH_COOKIE_SAME_SITE || 'lax',
  domain = process.env.AUTH_COOKIE_DOMAIN,
} = {}) {
  const normalizedSameSite = sameSite.toLowerCase();
  if (!['lax', 'none'].includes(normalizedSameSite)) {
    throw new Error('AUTH_COOKIE_SAME_SITE must be either lax or none.');
  }

  const options = {
    httpOnly: true,
    secure: environment === 'production' || normalizedSameSite === 'none',
    sameSite: normalizedSameSite,
    path: '/',
    maxAge: 15 * 60 * 1000,
  };

  if (typeof domain === 'string' && domain.trim().length > 0) {
    options.domain = domain.trim();
  }

  return options;
}

// Cookie removal must match the original cookie's scope and security flags.
// Max-Age is intentionally omitted so clearCookie can expire it immediately.
export function getAuthCookieClearOptions(options = getAuthCookieOptions()) {
  const { httpOnly, secure, sameSite, path, domain } = options;
  return {
    httpOnly,
    secure,
    sameSite,
    path,
    ...(domain === undefined ? {} : { domain }),
  };
}
