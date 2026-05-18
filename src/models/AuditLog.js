import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actorName: { type: String, required: true },
  actorRole: { type: String, required: true },
  action: { type: String, required: true }, // e.g., "GOAL_CREATE", "GOAL_SUBMIT", "GOAL_APPROVE", "GOAL_REJECT", "GOAL_UPDATE", "GOAL_UNLOCK", "SHARED_GOAL_ASSIGN"
  details: { type: String, required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
  entityType: { type: String, enum: ['User', 'Goal', 'SharedGoal', 'System'], default: 'System' },
  timestamp: { type: Date, default: Date.now }
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
