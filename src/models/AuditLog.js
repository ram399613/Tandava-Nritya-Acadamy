import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['general', 'database', 'payments', 'academic', 'security', 'notifications', 'system', 'auth'],
      default: 'system',
    },
    status: {
      type: String,
      enum: ['success', 'warning', 'failed'],
      default: 'success',
    },
    actorEmail: {
      type: String,
      default: 'system',
    },
    actorRole: {
      type: String,
      default: 'system',
    },
    summary: {
      type: String,
      required: true,
    },
    ipAddress: {
      type: String,
      default: 'unknown',
    },
  },
  { timestamps: true }
);

export default mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
