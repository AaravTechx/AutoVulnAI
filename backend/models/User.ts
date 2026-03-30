import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  displayName: { type: String, required: true },
  role: { type: String, enum: ['admin', 'developer', 'user'], default: 'developer' },
  createdAt: { type: Date, default: Date.now }
});

export const User = mongoose.model('User', userSchema);
