import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import Attendance from '@/models/Attendance';
import User from '@/models/User';
import { getAuthUser } from '@/lib/auth';
import { attendanceSchema } from '@/lib/validations';

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get('studentId');

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const query = {};
    if (authUser.role === 'student') {
      query.student = authUser._id;
    } else if (studentId) {
      query.student = studentId;
    }

    const attendances = await Attendance.find(query)
      .populate('student', 'firstName lastName email')
      .sort({ date: -1, createdAt: -1 });

    return NextResponse.json({
      success: true,
      count: attendances.length,
      attendance: attendances,
      data: attendances,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || (authUser.role !== 'instructor' && authUser.role !== 'admin')) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const validatedData = attendanceSchema.parse(body);

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    let studentName = validatedData.studentName;
    if (!studentName) {
      const stu = await User.findById(validatedData.studentId).select('firstName lastName');
      studentName = stu ? `${stu.firstName || ''} ${stu.lastName || ''}`.trim() : 'Student';
    }

    const markedBy = authUser.firstName ? `${authUser.firstName} ${authUser.lastName || ''}`.trim() : 'Faculty Instructor';

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const existingFilter = {
      student: validatedData.studentId,
      date: { $gte: startOfDay, $lte: endOfDay },
    };
    if (validatedData.classSessionId) {
      existingFilter.classSession = validatedData.classSessionId;
    } else if (validatedData.courseName) {
      existingFilter.courseName = validatedData.courseName;
    }

    const attendance = await Attendance.findOneAndUpdate(
      existingFilter,
      {
        classSession: validatedData.classSessionId || undefined,
        courseName: validatedData.courseName || 'Studio Class',
        student: validatedData.studentId,
        studentName,
        status: validatedData.status,
        notes: validatedData.notes || '',
        markedBy,
        date: new Date(),
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    if (global.io) {
      const payload = {
        _id: attendance._id.toString(),
        studentId: validatedData.studentId,
        student: validatedData.studentId,
        studentName,
        courseName: attendance.courseName,
        status: attendance.status,
        markedBy,
        date: attendance.date,
      };
      global.io.to(`user:${validatedData.studentId}`).emit('attendance_marked', payload);
      global.io.to('role:admin').emit('attendance_marked', payload);
      global.io.emit('attendance_updated', payload);
    }

    return NextResponse.json({
      success: true,
      message: 'Attendance recorded successfully',
      data: attendance,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.errors ? error.errors[0]?.message : error.message },
      { status: 400 }
    );
  }
}
