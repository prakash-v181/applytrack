import express from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/authenticate.js';
import { requireJsonBody, requireTrustedBrowserRequest } from '../middleware/trustedBrowserRequest.js';
import { applicationsService } from '../services/applications.js';

function sendResult(response, result, successStatus = 200, key) {
  if (!result.ok) {
    const error = { message: result.error?.message || 'Application request could not be completed.' };
    if (result.error?.fields) error.fields = result.error.fields;
    return response.status(result.status || 500).json({ error });
  }
  if (key) return response.status(result.status || successStatus).json({ [key]: result[key] });
  return response.status(successStatus).json({ message: 'Application deleted.' });
}

export function createApplicationsRouter({ service = applicationsService, authenticationMiddleware = authenticate } = {}) {
  const router = express.Router();
  router.use(authenticationMiddleware);

  router.get('/', async (request, response) => {
    const result = await service.list(request.auth.userId);
    return sendResult(response, result, 200, 'applications');
  });

  router.post('/', requireTrustedBrowserRequest, requireJsonBody, async (request, response) => {
    const result = await service.create(request.auth.userId, request.body);
    return sendResult(response, result, 201, 'application');
  });

  router.get('/:id', async (request, response) => {
    if (!mongoose.isObjectIdOrHexString(request.params.id)) {
      return response.status(400).json({ error: { message: 'Application ID is invalid.' } });
    }
    const result = await service.getById(request.auth.userId, request.params.id);
    return sendResult(response, result, 200, 'application');
  });

  router.patch('/:id', requireTrustedBrowserRequest, requireJsonBody, async (request, response) => {
    if (!mongoose.isObjectIdOrHexString(request.params.id)) {
      return response.status(400).json({ error: { message: 'Application ID is invalid.' } });
    }
    const result = await service.update(request.auth.userId, request.params.id, request.body);
    return sendResult(response, result, 200, 'application');
  });

  router.delete('/:id', requireTrustedBrowserRequest, requireJsonBody, async (request, response) => {
    if (!mongoose.isObjectIdOrHexString(request.params.id)) {
      return response.status(400).json({ error: { message: 'Application ID is invalid.' } });
    }
    const result = await service.remove(request.auth.userId, request.params.id);
    return sendResult(response, result, 200);
  });

  return router;
}

export default createApplicationsRouter();
