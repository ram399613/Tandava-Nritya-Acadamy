import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Course name is required'],
      trim: true,
      maxlength: 120,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: [true, 'Course description is required'],
      maxlength: 3000,
    },
    category: {
      type: String,
      required: [true, 'Dance category is required'],
      trim: true,
    },
    level: {
      type: String,
      required: true,
      default: 'All Levels',
      trim: true,
    },
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    instructorName: {
      type: String,
      default: '',
    },
    fee: {
      type: Number,
      required: [true, 'Course fee is required'],
      min: 0,
    },
    duration: {
      value: { type: Number, default: 12 },
      unit: { type: String, enum: ['weeks', 'months'], default: 'weeks' },
    },
    durationWeeks: {
      type: Number,
      default: 12,
    },
    capacity: {
      type: Number,
      required: [true, 'Course capacity is required'],
      min: 1,
    },
    maxCapacity: {
      type: Number,
      default: 20,
    },
    enrolledCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    image: {
      type: String,
      default: '',
    },
    photo: {
      type: String,
      default: '',
    },
    icon: {
      type: String,
      default: '🩰',
    },
    studio: {
      type: String,
      default: 'Studio 1 (Grand Hall)',
    },
    studioRoom: {
      type: String,
      default: 'Studio 1 (Grand Hall)',
    },
    schedule: {
      days: [{ type: String }],
      startTime: { type: String, default: '18:00' },
      endTime: { type: String, default: '19:30' },
    },
    scheduleDays: [{ type: String }],
    scheduleTime: {
      type: String,
      default: '18:00 - 19:30',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

courseSchema.index({ category: 1 });
courseSchema.index({ level: 1 });
courseSchema.index({ isActive: 1 });

export default mongoose.models.Course || mongoose.model('Course', courseSchema);
