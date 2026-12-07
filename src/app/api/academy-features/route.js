import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import mongoose from 'mongoose';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import { getAuthUser } from '@/lib/auth';
import { getIstDateKey, formatIstTime } from '@/lib/utils';
import LeaveRequest from '@/models/LeaveRequest';
import ProgressNote from '@/models/ProgressNote';
import Enrollment from '@/models/Enrollment';
import Course from '@/models/Course';
import Attendance from '@/models/Attendance';
import Payment from '@/models/Payment';
import Notification from '@/models/Notification';

export const dynamic = 'force-dynamic';

function getQrSecret() {
  return process.env.JWT_SECRET || 'dance_academy_qr_secret';
}

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'all';

    let leaves = [];
    let notes = [];

    if (type === 'leave' || type === 'all') {
      const leaveQuery = {};
      if (authUser.role === 'student') {
        leaveQuery.student = authUser._id;
      } else if (authUser.role === 'instructor') {
        const fullName = `${authUser.firstName || ''} ${authUser.lastName || ''}`.trim();
        const myCourses = await Course.find({
          $or: [{ instructor: authUser._id }, ...(fullName ? [{ instructorName: fullName }] : [])],
        }).select('_id');
        leaveQuery.course = { $in: myCourses.map((c) => c._id) };
      }
      leaves = await LeaveRequest.find(leaveQuery).sort({ createdAt: -1 }).limit(30);
    }

    if (type === 'notes' || type === 'all') {
      const noteQuery = {};
      if (authUser.role === 'student') {
        noteQuery.student = authUser._id;
      } else if (authUser.role === 'instructor') {
        noteQuery.instructor = authUser._id;
      }
      notes = await ProgressNote.find(noteQuery).sort({ createdAt: -1 }).limit(30);
    }

    return NextResponse.json({ success: true, leaves, notes });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const body = await req.json();
    const { action } = body;
    const actorName = `${authUser.firstName || ''} ${authUser.lastName || ''}`.trim() || authUser.email;

    // 1. Student submits leave request
    if (action === 'submit_leave') {
      if (authUser.role !== 'student') {
        return NextResponse.json({ success: false, message: 'Only students can submit leave requests' }, { status: 403 });
      }
      const { courseId, dateKey, reason } = body;
      if (!courseId || !mongoose.Types.ObjectId.isValid(courseId) || !reason?.trim()) {
        return NextResponse.json({ success: false, message: 'Course and reason are required' }, { status: 400 });
      }
      const enrolled = await Enrollment.findOne({ student: authUser._id, course: courseId, status: { $ne: 'rejected' } });
      if (!enrolled) {
        return NextResponse.json({ success: false, message: 'You are not enrolled in this course' }, { status: 403 });
      }
      const course = await Course.findById(courseId).select('title name');
      const leave = await LeaveRequest.create({
        student: authUser._id,
        studentName: actorName,
        course: courseId,
        courseName: course?.title || course?.name || 'Course',
        dateKey: dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getIstDateKey(),
        reason: reason.trim(),
      });

      if (global.io) {
        global.io.to('role:instructor').emit('leave_updated', leave);
        global.io.to('role:admin').emit('leave_updated', leave);
      }

      return NextResponse.json({ success: true, message: 'Leave request submitted', data: leave }, { status: 201 });
    }

    // 2. Instructor/Admin approves or rejects leave
    if (action === 'review_leave') {
      if (authUser.role !== 'instructor' && authUser.role !== 'admin') {
        return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
      }
      const { leaveId, decision } = body;
      if (!leaveId || !['approved', 'rejected'].includes(decision)) {
        return NextResponse.json({ success: false, message: 'Valid leaveId and decision required' }, { status: 400 });
      }
      const leave = await LeaveRequest.findByIdAndUpdate(
        leaveId,
        { $set: { status: decision, reviewedBy: actorName, reviewedAt: new Date() } },
        { new: true }
      );
      if (!leave) {
        return NextResponse.json({ success: false, message: 'Leave request not found' }, { status: 404 });
      }

      if (global.io) {
        global.io.to(`user:${leave.student.toString()}`).emit('leave_updated', leave);
        global.io.to('role:admin').emit('leave_updated', leave);
      }

      return NextResponse.json({ success: true, message: `Leave request ${decision}`, data: leave });
    }

    // 3. Instructor/Admin adds student progress note
    if (action === 'add_note') {
      if (authUser.role !== 'instructor' && authUser.role !== 'admin') {
        return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
      }
      const { studentId, studentName, courseId, milestone, note } = body;
      if (!studentId || !courseId || !note?.trim()) {
        return NextResponse.json({ success: false, message: 'Student, course, and note are required' }, { status: 400 });
      }
      const course = await Course.findById(courseId).select('title name');
      const created = await ProgressNote.create({
        student: studentId,
        studentName: studentName || 'Student',
        instructor: authUser._id,
        instructorName: actorName,
        course: courseId,
        courseName: course?.title || course?.name || 'Course',
        milestone: milestone?.trim() || 'Technique Update',
        note: note.trim(),
      });

      if (global.io) {
        global.io.to(`user:${studentId}`).emit('progress_note_added', created);
        global.io.to('role:admin').emit('progress_note_added', created);
      }

      return NextResponse.json({ success: true, message: 'Progress note saved', data: created }, { status: 201 });
    }

    // 4. Instructor/Admin generates expiring QR check-in token (5 minutes TTL)
    if (action === 'generate_qr') {
      if (authUser.role !== 'instructor' && authUser.role !== 'admin') {
        return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
      }
      const { courseId } = body;
      if (!courseId || !mongoose.Types.ObjectId.isValid(courseId)) {
        return NextResponse.json({ success: false, message: 'Valid courseId required' }, { status: 400 });
      }
      const course = await Course.findById(courseId).select('title name');
      if (!course) {
        return NextResponse.json({ success: false, message: 'Course not found' }, { status: 404 });
      }
      const dateKey = getIstDateKey();
      const expiresAt = Date.now() + 5 * 60 * 1000;
      const jti = crypto.randomUUID();
      const code = jwt.sign(
        {
          purpose: 'qr_checkin',
          jti,
          courseId,
          courseName: course.title || course.name,
          dateKey,
          instructorName: actorName,
        },
        getQrSecret(),
        { expiresIn: '5m' }
      );
      return NextResponse.json({ success: true, code, expiresAt, dateKey, courseName: course.title || course.name });
    }

    // 5. Student checks in using expiring QR token
    if (action === 'qr_checkin') {
      if (authUser.role !== 'student') {
        return NextResponse.json({ success: false, message: 'Only students can check in with QR code' }, { status: 403 });
      }
      const { code } = body;
      if (!code?.trim()) {
        return NextResponse.json({ success: false, message: 'Check-in code is required' }, { status: 400 });
      }
      let decoded;
      try {
        decoded = jwt.verify(code.trim(), getQrSecret());
      } catch {
        return NextResponse.json({ success: false, message: 'Invalid or expired check-in code' }, { status: 400 });
      }
      if (decoded.purpose !== 'qr_checkin' || !decoded.courseId) {
        return NextResponse.json({ success: false, message: 'Invalid check-in token' }, { status: 400 });
      }

      const enrolled = await Enrollment.findOne({ student: authUser._id, course: decoded.courseId, status: { $ne: 'rejected' } });
      if (!enrolled) {
        return NextResponse.json({ success: false, message: 'You are not enrolled in this class' }, { status: 403 });
      }

      if (decoded.jti) {
        const alreadyUsed = await Attendance.findOne({ student: authUser._id, qrJti: decoded.jti });
        if (alreadyUsed) {
          return NextResponse.json({ success: false, message: 'This QR code has already been used for check-in' }, { status: 409 });
        }
      }

      const now = new Date();
      const doc = await Attendance.findOneAndUpdate(
        { recordType: 'student', student: authUser._id, course: decoded.courseId, dateKey: decoded.dateKey },
        {
          $set: {
            recordType: 'student',
            course: decoded.courseId,
            courseName: decoded.courseName,
            student: authUser._id,
            studentName: actorName,
            status: 'present',
            markedBy: `${decoded.instructorName} (QR Check-In)`,
            qrJti: decoded.jti || '',
            date: now,
            dateKey: decoded.dateKey,
            timeLabel: formatIstTime(now),
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );

      if (global.io) {
        const payload = {
          ...doc.toObject(),
          _id: doc._id.toString(),
          studentId: authUser._id.toString(),
          courseId: decoded.courseId,
        };
        global.io.to(`user:${authUser._id.toString()}`).emit('attendance_marked', payload);
        global.io.to('role:admin').emit('attendance_marked', payload);
        global.io.to('role:instructor').emit('attendance_marked', payload);
      }

      return NextResponse.json({ success: true, message: `Checked in to ${decoded.courseName}`, data: doc });
    }

    // 6. Admin sends private fee reminders to students with pending invoices
    if (action === 'send_fee_reminders') {
      if (authUser.role !== 'admin') {
        return NextResponse.json({ success: false, message: 'Forbidden. Admin required.' }, { status: 403 });
      }
      const pending = await Payment.find({ status: 'pending' });
      let sent = 0;
      for (const p of pending) {
        if (!p.student) continue;
        const notif = await Notification.create({
          recipient: p.student,
          targetRole: 'student',
          title: `Fee Reminder: ${p.courseName || 'Course Tuition'}`,
          message: `Tuition invoice ${p.receiptNumber || ''} for ₹${p.amount} is pending. Please complete payment from My Payments.`,
          priority: 'high',
        });
        if (global.io) {
          global.io.to(`user:${p.student.toString()}`).emit('announcement_received', notif);
        }
        sent += 1;
      }
      return NextResponse.json({ success: true, message: `Sent ${sent} private fee reminder(s)`, sent });
    }

    return NextResponse.json({ success: false, message: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
