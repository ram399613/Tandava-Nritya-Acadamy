import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    recordType: {
      type: String,
      enum: ['student', 'instructor'],
      default: 'student',
    },
    classSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassSession',
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
    },
    courseName: {
      type: String,
      default: '',
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    studentName: {
      type: String,
      default: '',
    },
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    instructorName: {
      type: String,
      default: '',
    },
    date: {
      type: Date,
      default: Date.now,
    },
    dateKey: {
      type: String,
      index: true,
    },
    timeLabel: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'late'],
      required: true,
    },
    markedBy: {
      type: String,
      default: 'Instructor',
    },
    markedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    notes: {
      type: String,
      default: '',
    },
    qrJti: {
      type: String,
      default: '',
    },
    editHistory: [
      {
        previousStatus: String,
        newStatus: String,
        changedBy: String,
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

attendanceSchema.index({ student: 1, date: 1 });
attendanceSchema.index({ instructor: 1, dateKey: 1 });
attendanceSchema.index(
  { recordType: 1, student: 1, course: 1, dateKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      recordType: 'student',
      student: { $exists: true },
      course: { $exists: true },
      dateKey: { $exists: true },
    },
  }
);
attendanceSchema.index(
  { recordType: 1, instructor: 1, dateKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      recordType: 'instructor',
      instructor: { $exists: true },
      dateKey: { $exists: true },
    },
  }
);

export default mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema);
