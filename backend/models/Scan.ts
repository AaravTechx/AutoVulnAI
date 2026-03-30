import mongoose from 'mongoose';

const scanSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  targetUrl: { type: String, required: true },
  scanType: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Completed', 'Failed'], default: 'Pending' },
  userId: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  severityHits: {
    critical: { type: Number, default: 0 },
    high: { type: Number, default: 0 },
    medium: { type: Number, default: 0 },
    low: { type: Number, default: 0 }
  }
});

export const Scan = mongoose.model('Scan', scanSchema);
