import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'academy_config',
      unique: true,
    },
    academyName: { type: String, default: 'Tandava Nritya Cosmic Academy' },
    contactEmail: { type: String, default: 'director@tandavanritya.academy' },
    phone: { type: String, default: '+91 91777-0999' },
    address: { type: String, default: 'Phagwara, Punjab, India' },
    gstRate: { type: Number, default: 18, min: 0, max: 50 },
    gstin: { type: String, default: '03AABCT8921C1ZR' },
    upiId: { type: String, default: '8712134359@ybl' },
    studioBufferMinutes: { type: Number, default: 15, min: 0, max: 120 },
    attendanceMinPercent: { type: Number, default: 75, min: 0, max: 100 },
    glassOpacity: { type: Number, default: 10, min: 0, max: 100 },
    glassBlur: { type: Number, default: 4, min: 0, max: 40 },
    theme: { type: String, default: 'violet' },
  },
  { timestamps: true }
);

export default mongoose.models.Setting || mongoose.model('Setting', settingSchema);
