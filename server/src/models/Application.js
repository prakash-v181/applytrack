import mongoose from 'mongoose';

export const APPLICATION_STATUSES = Object.freeze(['Applied', 'Interviewing', 'Selected', 'Rejected']);

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    jobTitle: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    jobUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    location: { type: String, trim: true, maxlength: 120, default: '' },
    status: { type: String, enum: APPLICATION_STATUSES, required: true, default: 'Applied' },
    dateApplied: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 5000, default: '' },
  },
  { timestamps: true, versionKey: false },
);

applicationSchema.index({ userId: 1, updatedAt: -1 });

const Application = mongoose.models.Application || mongoose.model('Application', applicationSchema);

export default Application;
