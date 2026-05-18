import mongoose from 'mongoose';

const quarterlyUpdateSchema = new mongoose.Schema({
  quarter: { type: String, enum: ['Q1', 'Q2', 'Q3', 'Q4'], required: true },
  comment: { type: String, default: '' },
  progress: { type: Number, min: 0, max: 100, default: 0 },
  updatedAt: { type: Date, default: Date.now }
});

const goalSchema = new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  thrustArea: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  target: { type: String, required: true },
  actual: { type: String, default: '0' },
  weightage: { type: Number, required: true, min: 10, max: 100 },
  uom: { type: String, required: true }, // e.g. "Percentage", "Numeric", "Currency", "Date", "Milestone"
  status: { 
    type: String, 
    enum: ['Not Started', 'On Track', 'Completed'], 
    default: 'Not Started' 
  },
  quarterlyUpdates: [quarterlyUpdateSchema],
  approvalStatus: { 
    type: String, 
    enum: ['Draft', 'Pending Approval', 'Approved', 'Rejected'], 
    default: 'Draft' 
  },
  managerComment: { type: String, default: '' },
  isShared: { type: Boolean, default: false },
  sharedGoalId: { type: mongoose.Schema.Types.ObjectId, ref: 'SharedGoal', default: null },
  isLocked: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

const Goal = mongoose.model('Goal', goalSchema);
export default Goal;
