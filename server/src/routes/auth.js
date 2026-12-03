import express from 'express';
import User from '../models/User.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieClearOptions,
  getAuthCookieOptions,
} from '../config/authCookie.js';
import { authenticate } from '../middleware/authenticate.js';
import { createAuthToken } from '../services/jwt.js';
import { loginUser } from '../services/login.js';
import { registerUser } from '../services/registration.js';
import { loginRateLimit, registrationRateLimit } from '../middleware/rateLimit.js';
import { requireJsonBody, requireTrustedBrowserRequest } from '../middleware/trustedBrowserRequest.js';

function jsonError(response, status, message, fields) {
  const error = { message };
  if (fields) error.fields = fields;
  return response.status(status).json({ error });
}

function safeUserProfile(user) {
  return {
    id: user.id ?? user._id?.toString?.(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function sendServiceError(response, result, fallbackMessage) {
  if (result.status === 400) {
    return jsonError(response, 400, result.error?.message || fallbackMessage, result.error?.fields);
  }

  if (result.status === 401) {
    return jsonError(response, 401, result.error?.message || 'Email or password is incorrect.');
  }

  if (result.status === 409) {
    return jsonError(response, 409, result.error?.message || fallbackMessage);
  }

  return jsonError(response, 500, fallbackMessage);
}

export function createAuthRouter({
  registrationService = registerUser,
  loginService = loginUser,
  tokenIssuer = createAuthToken,
  userModel = User,
  authenticationMiddleware = authenticate,
  cookieOptions = getAuthCookieOptions,
  loginLimiter = loginRateLimit,
  registrationLimiter = registrationRateLimit,
} = {}) {
  const router = express.Router();

  router.post('/register', requireTrustedBrowserRequest, requireJsonBody, registrationLimiter, async (request, response) => {
    try {
      const result = await registrationService(request.body);
      if (!result.ok) return sendServiceError(response, result, 'Unable to register right now.');

      const safeProfile = safeUserProfile(result.user);
      const token = tokenIssuer(safeProfile.id);
      response.cookie(AUTH_COOKIE_NAME, token, cookieOptions());
      return response.status(201).json({ user: safeProfile });
    } catch {
      return jsonError(response, 500, 'Unable to register right now.');
    }
  });

  router.post('/login', requireTrustedBrowserRequest, requireJsonBody, loginLimiter, async (request, response) => {
    try {
      const result = await loginService(request.body);
      if (!result.ok) return sendServiceError(response, result, 'Unable to sign in right now.');

      const safeProfile = safeUserProfile(result.user);
      const token = tokenIssuer(safeProfile.id);
      response.cookie(AUTH_COOKIE_NAME, token, cookieOptions());
      return response.status(200).json({ user: safeProfile });
    } catch {
      return jsonError(response, 500, 'Unable to sign in right now.');
    }
  });

  router.post('/logout', requireTrustedBrowserRequest, requireJsonBody, authenticationMiddleware, (_request, response) => {
    const options = cookieOptions();
    response.clearCookie(AUTH_COOKIE_NAME, getAuthCookieClearOptions(options));
    return response.status(200).json({ message: 'Signed out successfully.' });
  });

  router.get('/me', authenticationMiddleware, async (request, response) => {
    try {
      const user = await userModel.findById(request.auth.userId);
      if (!user) return jsonError(response, 401, 'Authentication required.');

      return response.status(200).json({ user: safeUserProfile(user) });
    } catch {
      return jsonError(response, 500, 'Unable to load the account right now.');
    }
  });

  return router;
}

export default createAuthRouter();
