import mongoose from 'mongoose';

const sharedGoalSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  thrustArea: { type: String, required: true },
  target: { type: String, required: true },
  uom: { type: String, required: true },
  assignedEmployees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  globalAchievement: { type: Number, default: 0, min: 0, max: 100 },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

const SharedGoal = mongoose.model('SharedGoal', sharedGoalSchema);
export default SharedGoal;
