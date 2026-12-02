import mongoose from 'mongoose';

const branchSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true },
    city: { type: String, default: '' },
    phone: { type: String, default: '' },
    openTime: { type: String, default: '07:00' },
    closeTime: { type: String, default: '21:30' },
    active: { type: Boolean, default: true },
  },
  { _id: false }
);

const studioSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    branchCode: { type: String, default: 'MAIN' },
    capacity: { type: Number, default: 25, min: 1, max: 200 },
    occupied: { type: Number, default: 0, min: 0 },
    ac: { type: Boolean, default: true },
    audio: { type: Boolean, default: true },
    floor: { type: String, default: 'Sprung Wood' },
    status: { type: String, enum: ['active', 'maintenance'], default: 'active' },
  },
  { _id: false }
);

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true },
    label: { type: String, default: '' },
    discountPercent: { type: Number, required: true, min: 1, max: 100 },
    maxUses: { type: Number, default: 100, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'academy_config',
      unique: true,
    },
    // 1. General Academy Configuration
    academyName: { type: String, default: 'Dance Academy' },
    contactEmail: { type: String, default: 'contact@danceacademy.com' },
    phone: { type: String, default: '+91 91777-0999' },
    address: { type: String, default: 'Phagwara, Punjab, India' },
    branches: {
      type: [branchSchema],
      default: [
        {
          name: 'Main Campus (Phagwara)',
          code: 'MAIN',
          city: 'Phagwara, Punjab',
          phone: '+91 91777-0999',
          openTime: '07:00',
          closeTime: '21:30',
          active: true,
        },
      ],
    },
    homepageAnnouncement: {
      enabled: { type: Boolean, default: false },
      title: { type: String, default: '' },
      message: { type: String, default: '' },
    },

    // 2. Database & Backup
    backupSchedule: { type: String, enum: ['daily', 'weekly', 'manual'], default: 'weekly' },
    lastBackupAt: { type: Date, default: null },

    // 3. Payment & Financial Management
    currency: { type: String, default: 'INR' },
    gstRate: { type: Number, default: 18, min: 0, max: 50 },
    gstin: { type: String, default: '03AABCT8921C1ZR' },
    upiId: { type: String, default: '8712134359@ybl' },
    gatewayMode: { type: String, enum: ['test', 'live'], default: 'test' },
    installmentsEnabled: { type: Boolean, default: false },
    maxInstallments: { type: Number, default: 3, min: 1, max: 12 },
    autoFeeReminders: { type: Boolean, default: true },
    reminderDaysBefore: { type: Number, default: 5, min: 1, max: 30 },
    refundApprovalRequired: { type: Boolean, default: true },

    // 4. Academic & Curriculum Management
    academicYear: { type: String, default: '2026-2027' },
    examPassPercent: { type: Number, default: 70, min: 35, max: 100 },
    autoPromotionEnabled: { type: Boolean, default: false },
    qrCertificateVerification: { type: Boolean, default: true },

    // 5. Student & Instructor Management
    maxBatchSize: { type: Number, default: 25, min: 5, max: 100 },
    allowStudentReschedule: { type: Boolean, default: true },
    instructorEvaluationCycle: { type: String, enum: ['monthly', 'quarterly', 'annual'], default: 'quarterly' },
    rolePermissions: {
      instructorCanMarkAttendance: { type: Boolean, default: true },
      instructorCanEditTimetable: { type: Boolean, default: false },
      studentCanDownloadReceipts: { type: Boolean, default: true },
    },

    // 6. Studio & Facility Management
    studios: {
      type: [studioSchema],
      default: [
        { name: 'Studio 1 - Grand Hall', branchCode: 'MAIN', capacity: 45, occupied: 0, ac: true, audio: true, floor: 'Sprung Teak Wood', status: 'active' },
        { name: 'Studio 2 - Classical Sanctum', branchCode: 'MAIN', capacity: 28, occupied: 0, ac: true, audio: true, floor: 'Cushioned Linoleum', status: 'active' },
        { name: 'Studio 3 - Rhythm Lab', branchCode: 'MAIN', capacity: 30, occupied: 0, ac: true, audio: true, floor: 'Acoustic Hardwood', status: 'active' },
      ],
    },

    // 7. Attendance & Timetable Configuration
    openTime: { type: String, default: '07:00' },
    closeTime: { type: String, default: '21:30' },
    studioBufferMinutes: { type: Number, default: 15, min: 0, max: 120 },
    attendanceMinPercent: { type: Number, default: 75, min: 0, max: 100 },
    lateGraceMinutes: { type: Number, default: 10, min: 0, max: 60 },

    // 8. Scholarships & Discount Management
    coupons: {
      type: [couponSchema],
      default: [
        { code: 'CLASSICAL10', label: 'Classical Merit Scholarship', discountPercent: 10, maxUses: 100, usedCount: 0, active: true },
      ],
    },

    // 9. Notifications & Communication Templates
    enableSocketIO: { type: Boolean, default: true },
    enableAttendanceAlerts: { type: Boolean, default: true },
    enableEmailReceipts: { type: Boolean, default: true },
    enableWhatsAppAlerts: { type: Boolean, default: false },
    emailTemplate: {
      type: String,
      default: 'Dear {{studentName}}, your enrollment for {{courseName}} is confirmed. Fee status: {{status}}.',
    },
    whatsappTemplate: {
      type: String,
      default: 'Dance Academy Notice: {{studentName}}, your class {{courseName}} starts at {{time}}.',
    },

    // 10 & 12. Security & Maintenance
    sessionTimeoutMinutes: { type: Number, default: 60, min: 15, max: 1440 },
    apiRateLimitEnabled: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: {
      type: String,
      default: 'The portal is undergoing scheduled maintenance. Please check back shortly.',
    },

    // Appearance (existing)
    glassOpacity: { type: Number, default: 10, min: 0, max: 100 },
    glassBlur: { type: Number, default: 4, min: 0, max: 40 },
    theme: { type: String, default: 'monochrome' },
  },
  { timestamps: true }
);

export default mongoose.models.Setting || mongoose.model('Setting', settingSchema);
