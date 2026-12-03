function jsonError(response, status, message) {
  return response.status(status).json({ error: { message } });
}

function isAllowedOrigin(request) {
  const configuredOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  let allowedOrigin;

  try {
    allowedOrigin = new URL(configuredOrigin).origin;
  } catch {
    return false;
  }

  const origin = request.get('origin');
  if (origin !== undefined) return origin === allowedOrigin;

  const referer = request.get('referer');
  if (referer === undefined) return false;

  try {
    return new URL(referer).origin === allowedOrigin;
  } catch {
    return false;
  }
}

export function requireTrustedBrowserRequest(request, response, next) {
  const fetchSite = request.get('sec-fetch-site')?.toLowerCase();
  if (fetchSite === 'cross-site' || !isAllowedOrigin(request)) {
    return jsonError(response, 403, 'Request origin is not allowed.');
  }
  return next();
}

export function requireJsonBody(request, response, next) {
  if (!request.is('application/json')) {
    return jsonError(response, 415, 'A JSON request body is required.');
  }
  return next();
}
