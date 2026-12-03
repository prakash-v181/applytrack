import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import RateLimit from '../models/RateLimit.js';

export const LOGIN_RATE_LIMIT = Object.freeze({ limit: 10, windowMs: 15 * 60 * 1000 });
export const REGISTRATION_RATE_LIMIT = Object.freeze({ limit: 5, windowMs: 60 * 60 * 1000 });

export function createMongoRateLimitStore(model = RateLimit) {
  return {
    async consume(key, { windowMs, now = Date.now() }) {
      const storageKey = createHash('sha256').update(key).digest('hex');
      const nowDate = new Date(now);
      const resetDate = new Date(now + windowMs);
      const activeWindow = { $gt: ['$expiresAt', nowDate] };
      const update = [
        {
          $set: {
            key: storageKey,
            count: {
              $cond: [
                activeWindow,
                { $add: [{ $ifNull: ['$count', 0] }, 1] },
                1,
              ],
            },
            expiresAt: { $cond: [activeWindow, '$expiresAt', resetDate] },
          },
        },
      ];

      let document;
      try {
        document = await model.findOneAndUpdate(
          { key: storageKey },
          update,
          { upsert: true, new: true, lean: true, timestamps: false },
        );
      } catch (error) {
        // Concurrent first requests can race to create the same unique key.
        if (error?.code !== 11000) throw error;
        document = await model.findOneAndUpdate(
          { key: storageKey },
          update,
          { new: true, lean: true, timestamps: false },
        );
      }

      return { count: document.count, resetAt: new Date(document.expiresAt).getTime() };
    },
  };
}

export function createRateLimitMiddleware({
  name,
  limit,
  windowMs,
  store = createMongoRateLimitStore(),
  clock = Date.now,
} = {}) {
  if (!name || !Number.isInteger(limit) || limit < 1 || !Number.isInteger(windowMs) || windowMs < 1) {
    throw new TypeError('A rate-limit name, positive limit, and positive window are required.');
  }

  return async function rateLimitRequest(request, response, next) {
    try {
      const ipAddress = request.ip || request.socket?.remoteAddress;
      if (!ipAddress || isIP(ipAddress) === 0) {
        return response.status(503).json({ error: { message: 'Request could not be processed right now.' } });
      }

      const currentTime = clock();
      const result = await store.consume(`${name}:${ipAddress}`, { windowMs, now: currentTime });
      if (result.count > limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil((result.resetAt - currentTime) / 1000));
        response.set('Retry-After', String(retryAfterSeconds));
        return response.status(429).json({
          error: { message: 'Too many attempts. Please try again later.' },
        });
      }

      return next();
    } catch {
      return response.status(503).json({ error: { message: 'Request could not be processed right now.' } });
    }
  };
}

const sharedMongoRateLimitStore = createMongoRateLimitStore();

export const loginRateLimit = createRateLimitMiddleware({
  name: 'login',
  ...LOGIN_RATE_LIMIT,
  store: sharedMongoRateLimitStore,
});

export const registrationRateLimit = createRateLimitMiddleware({
  name: 'registration',
  ...REGISTRATION_RATE_LIMIT,
  store: sharedMongoRateLimitStore,
});
