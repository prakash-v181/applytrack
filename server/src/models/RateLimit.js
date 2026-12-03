import mongoose from 'mongoose';

const rateLimitSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  {
    collection: 'request_rate_limits',
    versionKey: false,
    timestamps: false,
  },
);

const RateLimit = mongoose.models.RateLimit || mongoose.model('RateLimit', rateLimitSchema);

export default RateLimit;
