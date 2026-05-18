import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['employee', 'manager', 'admin'], required: true },
  managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  department: { type: String, default: 'General' },
  designation: { type: String, default: 'Associate' },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
export default User;
