import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import Enrollment from '@/models/Enrollment';
import Course from '@/models/Course';
import Payment from '@/models/Payment';
import Student from '@/models/Student';
import Notification from '@/models/Notification';
import '@/models/User';
import { getAuthUser } from '@/lib/auth';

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

    const query = {};
    if (authUser.role === 'student') {
      query.student = authUser._id;
    }

    const enrollments = await Enrollment.find(query)
      .populate('student', 'firstName lastName fullName email phone')
      .populate('course', 'name title fee duration durationWeeks category level photo studio studioRoom scheduleDays scheduleTime instructorName')
      .sort({ createdAt: -1 });

    const enrollmentIds = enrollments.map((e) => e._id);
    const payments = await Payment.find({ enrollment: { $in: enrollmentIds } }).select('enrollment status amount receiptNumber transactionId');
    const paymentByEnrollment = new Map();
    payments.forEach((p) => {
      if (p.enrollment) paymentByEnrollment.set(p.enrollment.toString(), p);
    });

    const formatted = enrollments.map((e) => {
      const doc = e.toObject();
      const pay = paymentByEnrollment.get(doc._id.toString());
      const studentName = doc.student
        ? `${doc.student.firstName || ''} ${doc.student.lastName || ''}`.trim() || doc.student.fullName
        : 'Student';
      const courseTitle = doc.course?.title || doc.course?.name || 'Course';

      return {
        ...doc,
        studentName,
        courseTitle,
        paymentStatus: pay?.status || 'pending',
        receiptNumber: pay?.receiptNumber || '',
      };
    });

    return NextResponse.json({
      success: true,
      count: formatted.length,
      enrollments: formatted,
      data: formatted,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Please sign in to enroll in a course' }, { status: 401 });
    }

    const body = await req.json();
    const { courseId, notes = '' } = body;
    const studentId = authUser.role === 'admin' && body.studentId ? body.studentId : authUser._id;

    if (!courseId) {
      return NextResponse.json({ success: false, message: 'Course ID is required' }, { status: 400 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const course = await Course.findById(courseId);
    if (!course || !course.isActive) {
      return NextResponse.json({ success: false, message: 'Course not found or inactive' }, { status: 404 });
    }

    const existing = await Enrollment.findOne({ student: studentId, course: courseId });
    if (existing) {
      return NextResponse.json({
        success: false,
        message: 'You are already enrolled or have a pending application for this course',
      }, { status: 400 });
    }

    const maxCap = course.maxCapacity || course.capacity || 20;
    const updatedCourse = await Course.findOneAndUpdate(
      { _id: courseId, enrolledCount: { $lt: maxCap } },
      { $inc: { enrolledCount: 1 } },
      { new: true }
    );

    if (!updatedCourse) {
      return NextResponse.json({
        success: false,
        message: 'This course batch is currently at full capacity',
      }, { status: 400 });
    }

    const enrollment = await Enrollment.create({
      student: studentId,
      course: courseId,
      enrollmentDate: new Date(),
      status: 'approved',
      notes,
    });

    await Student.findOneAndUpdate(
      { user: studentId },
      { $addToSet: { enrolledCourses: courseId } }
    );

    const studentName = authUser.name || `${authUser.firstName || ''} ${authUser.lastName || ''}`.trim() || 'Student';
    const courseTitle = course.title || course.name;
    const receiptNumber = `RCP-${Date.now().toString().slice(-6)}`;

    const payment = await Payment.create({
      student: studentId,
      studentName,
      course: courseId,
      enrollment: enrollment._id,
      courseName: courseTitle,
      amount: Number(course.fee) || 0,
      status: 'pending',
      paymentMethod: 'upi',
      paymentMethodLabel: 'Pending Payment',
      receiptNumber,
    });

    await Notification.create({
      recipient: studentId,
      targetRole: 'student',
      title: `Enrolled in ${courseTitle}`,
      message: `Your seat in ${courseTitle} is confirmed. Please complete tuition payment (${receiptNumber}).`,
      priority: 'medium',
    });

    await enrollment.populate('student', 'firstName lastName fullName email');
    await enrollment.populate('course', 'name title fee category level studio studioRoom scheduleDays scheduleTime');

    const formattedEnrollment = {
      ...enrollment.toObject(),
      studentName,
      courseTitle,
      paymentStatus: payment.status,
      receiptNumber,
    };

    if (global.io) {
      const stuRoom = `user:${studentId.toString()}`;
      global.io.to(stuRoom).emit('enrollment_created', formattedEnrollment);
      global.io.to('role:admin').emit('enrollment_created', formattedEnrollment);
      global.io.to(stuRoom).emit('new_enrollment', formattedEnrollment);
      global.io.to('role:admin').emit('new_enrollment', formattedEnrollment);
      global.io.emit('course_updated', { action: 'seat_updated', course: updatedCourse });
      const paymentPayload = { ...payment.toObject(), courseTitle };
      global.io.to(stuRoom).emit('payment_updated', paymentPayload);
      global.io.to('role:admin').emit('payment_updated', paymentPayload);
    }

    return NextResponse.json({
      success: true,
      message: 'Enrolled successfully! Tuition invoice generated in My Payments.',
      enrollment: formattedEnrollment,
      pendingInvoice: payment,
      data: formattedEnrollment,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Forbidden. Admin required.' }, { status: 403 });
    }

    const body = await req.json();
    const { id, status } = body;
    if (!id || !['pending', 'approved', 'rejected', 'completed', 'dropped'].includes(status)) {
      return NextResponse.json({ success: false, message: 'Valid enrollment ID and status are required' }, { status: 400 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const existing = await Enrollment.findById(id);
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Enrollment not found' }, { status: 404 });
    }

    const wasCounting = existing.status === 'approved' || existing.status === 'pending';
    const willCount = status === 'approved' || status === 'pending';

    existing.status = status;
    await existing.save();

    if (wasCounting && !willCount) {
      await Course.findOneAndUpdate(
        { _id: existing.course, enrolledCount: { $gt: 0 } },
        { $inc: { enrolledCount: -1 } }
      );
    } else if (!wasCounting && willCount) {
      await Course.findByIdAndUpdate(existing.course, { $inc: { enrolledCount: 1 } });
    }

    if (global.io) {
      global.io.emit('enrollment_updated', { _id: existing._id.toString(), status });
      global.io.emit('new_enrollment', existing);
      global.io.emit('course_updated', { action: 'seat_updated', courseId: existing.course.toString() });
    }

    return NextResponse.json({
      success: true,
      message: `Enrollment status updated to ${status}`,
      data: existing,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}
