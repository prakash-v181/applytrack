import mongoose from 'mongoose';
import Application from '../models/Application.js';
import { validateApplicationInput } from '../validators/application.js';

function safeApplication(application) {
  return {
    id: application.id ?? application._id?.toString?.(),
    company: application.company,
    jobTitle: application.jobTitle,
    jobUrl: application.jobUrl || '',
    location: application.location || '',
    status: application.status,
    dateApplied: application.dateApplied ? new Date(application.dateApplied).toISOString().slice(0, 10) : null,
    notes: application.notes || '',
    createdAt: application.createdAt,
    updatedAt: application.updatedAt,
  };
}

function validationFailure(errors) {
  return { ok: false, status: 400, error: { message: 'Application details are invalid.', fields: errors } };
}

function notFound() {
  return { ok: false, status: 404, error: { message: 'Application not found.' } };
}

export function createApplicationsService({ applicationModel = Application } = {}) {
  return {
    async list(userId) {
      try {
        const query = applicationModel.find({ userId });
        const sortedQuery = typeof query.sort === 'function' ? query.sort({ updatedAt: -1 }) : query;
        const records = await sortedQuery;
        return { ok: true, applications: records.map(safeApplication) };
      } catch {
        return { ok: false, status: 500, error: { message: 'Unable to load applications right now.' } };
      }
    },

    async create(userId, input) {
      const validation = validateApplicationInput(input);
      if (!validation.isValid) return validationFailure(validation.errors);
      if (!mongoose.isValidObjectId(userId)) return { ok: false, status: 401, error: { message: 'Authentication required.' } };

      try {
        const application = await applicationModel.create({ ...validation.value, userId });
        return { ok: true, status: 201, application: safeApplication(application) };
      } catch {
        return { ok: false, status: 500, error: { message: 'Unable to save this application right now.' } };
      }
    },

    async getById(userId, id) {
      try {
        const application = await applicationModel.findOne({ _id: id, userId });
        return application ? { ok: true, application: safeApplication(application) } : notFound();
      } catch {
        return { ok: false, status: 500, error: { message: 'Unable to load this application right now.' } };
      }
    },

    async update(userId, id, input) {
      const validation = validateApplicationInput(input, { partial: true });
      if (!validation.isValid) return validationFailure(validation.errors);

      try {
        const application = await applicationModel.findOneAndUpdate(
          { _id: id, userId },
          { $set: validation.value },
          { new: true, runValidators: true },
        );
        return application ? { ok: true, application: safeApplication(application) } : notFound();
      } catch {
        return { ok: false, status: 500, error: { message: 'Unable to update this application right now.' } };
      }
    },

    async remove(userId, id) {
      try {
        const application = await applicationModel.findOneAndDelete({ _id: id, userId });
        return application ? { ok: true } : notFound();
      } catch {
        return { ok: false, status: 500, error: { message: 'Unable to delete this application right now.' } };
      }
    },
  };
}

export const applicationsService = createApplicationsService();
