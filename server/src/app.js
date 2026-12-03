import express from 'express';
import cors from 'cors';
import authRouter from './routes/auth.js';
import applicationsRouter from './routes/applications.js';
import { parseTrustedProxyCidrs } from './config/trustedProxies.js';

export function createApp({ authenticationRouter = authRouter, applicationRouter = applicationsRouter } = {}) {
  const app = express();
  const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

  app.set('trust proxy', parseTrustedProxyCidrs());

  app.use(cors({
    origin: (requestOrigin, callback) => {
      callback(null, requestOrigin !== undefined && requestOrigin === allowedOrigin);
    },
    credentials: true,
  }));
  app.use(express.json());
  app.use('/api/auth', authenticationRouter);
  app.use('/api/applications', applicationRouter);

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', service: 'applytrack-api' });
  });

  app.use((error, _request, response, _next) => {
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
      return response.status(400).json({ error: { message: 'Request body must be valid JSON.' } });
    }

    if (error?.status === 413) {
      return response.status(413).json({ error: { message: 'Request body is too large.' } });
    }

    return response.status(500).json({ error: { message: 'Request could not be processed.' } });
  });

  return app;
}

const app = createApp();

export default app;
