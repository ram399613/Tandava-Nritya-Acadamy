import mongoose from 'mongoose';

const progressNoteSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    studentName: { type: String, required: true },
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    instructorName: { type: String, required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    courseName: { type: String, required: true },
    milestone: { type: String, default: 'Technique Update' },
    note: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

progressNoteSchema.index({ student: 1, createdAt: -1 });

export default mongoose.models.ProgressNote || mongoose.model('ProgressNote', progressNoteSchema);
