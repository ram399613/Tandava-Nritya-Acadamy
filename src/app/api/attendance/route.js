import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import Attendance from '@/models/Attendance';
import Course from '@/models/Course';
import ClassSession from '@/models/ClassSession';
import User from '@/models/User';
import { getAuthUser } from '@/lib/auth';
import { attendanceSchema } from '@/lib/validations';
import { getIstDateKey, formatIstTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function istDayRangeUtc(dateKey) {
  // Asia/Kolkata is UTC+05:30
  const start = new Date(`${dateKey}T00:00:00.000+05:30`);
  const end = new Date(`${dateKey}T23:59:59.999+05:30`);
  return { start, end };
}

async function getInstructorCourseIds(authUser) {
  const fullName = `${authUser.firstName || ''} ${authUser.lastName || ''}`.trim();
  const orConds = [{ instructor: authUser._id }];
  if (fullName) orConds.push({ instructorName: fullName });

  const [courses, sessions] = await Promise.all([
    Course.find({ $or: orConds }).select('_id title name'),
    ClassSession.find({ $or: orConds }).select('course'),
  ]);

  const idSet = new Set(courses.map((c) => c._id.toString()));
  sessions.forEach((s) => {
    if (s.course) idSet.add(s.course.toString());
  });
  return Array.from(idSet);
}

function formatRecord(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  const studentName =
    obj.studentName ||
    (obj.student ? `${obj.student.firstName || ''} ${obj.student.lastName || ''}`.trim() : '') ||
    '';
  const instructorName =
    obj.instructorName ||
    (obj.instructor ? `${obj.instructor.firstName || ''} ${obj.instructor.lastName || ''}`.trim() : '') ||
    '';
  const courseName = obj.courseName || obj.course?.title || obj.course?.name || 'Studio Class';
  const dateKey = obj.dateKey || getIstDateKey(obj.date || obj.createdAt);
  const timeLabel = obj.timeLabel || formatIstTime(obj.date || obj.createdAt);

  return {
    ...obj,
    _id: obj._id?.toString(),
    recordType: obj.recordType || 'student',
    studentId: obj.student?._id?.toString() || obj.student?.toString() || '',
    instructorId: obj.instructor?._id?.toString() || obj.instructor?.toString() || '',
    courseId: obj.course?._id?.toString() || obj.course?.toString() || '',
    studentName,
    instructorName,
    courseName,
    dateKey,
    timeLabel,
  };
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
    const studentId = searchParams.get('studentId');
    const instructorId = searchParams.get('instructorId');
    const courseId = searchParams.get('courseId');
    const dateParam = searchParams.get('date');
    const monthParam = searchParams.get('month');
    const recordType = searchParams.get('recordType') === 'instructor' ? 'instructor' : 'student';

    const query = {};

    if (recordType === 'instructor') {
      query.recordType = 'instructor';
      if (authUser.role === 'student') {
        return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
      }
      if (authUser.role === 'instructor') {
        query.instructor = authUser._id;
      } else if (instructorId && mongoose.Types.ObjectId.isValid(instructorId)) {
        query.instructor = instructorId;
      }
    } else {
      query.recordType = { $ne: 'instructor' };

      if (authUser.role === 'student') {
        query.student = authUser._id;
      } else if (authUser.role === 'instructor') {
        const ownedCourseIds = await getInstructorCourseIds(authUser);
        if (courseId) {
          if (!ownedCourseIds.includes(courseId)) {
            return NextResponse.json({ success: false, message: 'Forbidden: course is not assigned to you' }, { status: 403 });
          }
          query.course = courseId;
        } else {
          query.course = { $in: ownedCourseIds };
        }
        if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
          query.student = studentId;
        }
      } else {
        if (studentId && mongoose.Types.ObjectId.isValid(studentId)) query.student = studentId;
        if (courseId && mongoose.Types.ObjectId.isValid(courseId)) query.course = courseId;
      }
    }

    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const { start, end } = istDayRangeUtc(dateParam);
      query.$or = [
        { dateKey: dateParam },
        { dateKey: { $exists: false }, date: { $gte: start, $lte: end } },
      ];
    } else if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
      const [y, m] = monthParam.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      const { start } = istDayRangeUtc(`${monthParam}-01`);
      const { end } = istDayRangeUtc(`${monthParam}-${String(lastDay).padStart(2, '0')}`);
      query.$or = [
        { dateKey: { $regex: `^${monthParam}-` } },
        { dateKey: { $exists: false }, date: { $gte: start, $lte: end } },
      ];
    }

    const attendances = await Attendance.find(query)
      .populate('student', 'firstName lastName email')
      .populate('instructor', 'firstName lastName email')
      .populate('course', 'title name category')
      .sort({ date: -1, createdAt: -1 });

    const formatted = attendances.map(formatRecord);

    return NextResponse.json({
      success: true,
      count: formatted.length,
      attendance: formatted,
      data: formatted,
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
    const validated = attendanceSchema.parse(body);

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const recordType = validated.recordType === 'instructor' ? 'instructor' : 'student';
    const dateKey =
      validated.date && /^\d{4}-\d{2}-\d{2}$/.test(validated.date)
        ? validated.date
        : getIstDateKey(new Date());
    const now = new Date();
    const timeLabel = formatIstTime(now);
    const markedBy = authUser.firstName
      ? `${authUser.firstName} ${authUser.lastName || ''}`.trim()
      : authUser.email || 'Staff';

    // 1. INSTRUCTOR ATTENDANCE (Admin only)
    if (recordType === 'instructor') {
      if (authUser.role !== 'admin') {
        return NextResponse.json(
          { success: false, message: 'Forbidden: Only administrators can mark instructor attendance' },
          { status: 403 }
        );
      }

      const items = Array.isArray(validated.records) && validated.records.length > 0
        ? validated.records
        : validated.instructorId && validated.status
          ? [{ instructorId: validated.instructorId, instructorName: validated.instructorName, status: validated.status, notes: validated.notes }]
          : [];

      if (items.length === 0) {
        return NextResponse.json({ success: false, message: 'No instructor attendance records provided' }, { status: 400 });
      }

      const savedRecords = [];
      for (const item of items) {
        if (!item.instructorId || !mongoose.Types.ObjectId.isValid(item.instructorId)) continue;
        let instructorName = item.instructorName;
        if (!instructorName) {
          const inst = await User.findById(item.instructorId).select('firstName lastName');
          instructorName = inst ? `${inst.firstName || ''} ${inst.lastName || ''}`.trim() : 'Instructor';
        }

        const existing = await Attendance.findOne({ recordType: 'instructor', instructor: item.instructorId, dateKey });
        const historyPush =
          existing && existing.status !== item.status
            ? { $push: { editHistory: { previousStatus: existing.status, newStatus: item.status, changedBy: markedBy, changedAt: now } } }
            : {};

        const doc = await Attendance.findOneAndUpdate(
          { recordType: 'instructor', instructor: item.instructorId, dateKey },
          {
            $set: {
              recordType: 'instructor',
              instructor: item.instructorId,
              instructorName,
              courseName: 'Faculty Attendance',
              status: item.status,
              notes: item.notes || '',
              markedBy,
              markedById: authUser._id,
              date: now,
              dateKey,
              timeLabel,
            },
            ...historyPush,
          },
          { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        const formatted = formatRecord(doc);
        savedRecords.push(formatted);

        if (global.io) {
          global.io.to(`user:${item.instructorId}`).emit('instructor_attendance_marked', formatted);
          global.io.to('role:admin').emit('instructor_attendance_marked', formatted);
          global.io.to(`user:${item.instructorId}`).emit('attendance_updated', formatted);
          global.io.to('role:admin').emit('attendance_updated', formatted);
        }
      }

      return NextResponse.json(
        {
          success: true,
          message: `Recorded attendance for ${savedRecords.length} instructor(s)`,
          count: savedRecords.length,
          data: savedRecords.length === 1 ? savedRecords[0] : savedRecords,
          records: savedRecords,
        },
        { status: 201 }
      );
    }

    // 2. STUDENT ATTENDANCE (Admin or assigned Instructor)
    let courseDoc = null;
    if (validated.courseId && mongoose.Types.ObjectId.isValid(validated.courseId)) {
      courseDoc = await Course.findById(validated.courseId).select('title name instructor instructorName');
      if (!courseDoc) {
        return NextResponse.json({ success: false, message: 'Course not found' }, { status: 404 });
      }
      if (authUser.role === 'instructor') {
        const ownedCourseIds = await getInstructorCourseIds(authUser);
        if (!ownedCourseIds.includes(courseDoc._id.toString())) {
          return NextResponse.json(
            { success: false, message: 'Forbidden: You can only mark attendance for your assigned classes' },
            { status: 403 }
          );
        }
      }
    } else if (authUser.role === 'instructor') {
      return NextResponse.json({ success: false, message: 'Course ID is required for instructor roll call' }, { status: 400 });
    }

    const courseName = courseDoc?.title || courseDoc?.name || validated.courseName || 'Studio Class';
    const items = Array.isArray(validated.records) && validated.records.length > 0
      ? validated.records
      : validated.studentId && validated.status
        ? [{ studentId: validated.studentId, studentName: validated.studentName, status: validated.status, notes: validated.notes }]
        : [];

    if (items.length === 0) {
      return NextResponse.json({ success: false, message: 'No student attendance records provided' }, { status: 400 });
    }

    const savedRecords = [];
    for (const item of items) {
      if (!item.studentId || !mongoose.Types.ObjectId.isValid(item.studentId)) continue;
      let studentName = item.studentName;
      if (!studentName) {
        const stu = await User.findById(item.studentId).select('firstName lastName');
        studentName = stu ? `${stu.firstName || ''} ${stu.lastName || ''}`.trim() : 'Student';
      }

      const filter = {
        recordType: 'student',
        student: item.studentId,
        dateKey,
      };
      if (courseDoc) {
        filter.course = courseDoc._id;
      } else if (validated.classSessionId && mongoose.Types.ObjectId.isValid(validated.classSessionId)) {
        filter.classSession = validated.classSessionId;
      } else {
        filter.courseName = courseName;
      }

      const existingStu = await Attendance.findOne(filter);
      const historyPushStu =
        existingStu && existingStu.status !== item.status
          ? { $push: { editHistory: { previousStatus: existingStu.status, newStatus: item.status, changedBy: markedBy, changedAt: now } } }
          : {};

      const doc = await Attendance.findOneAndUpdate(
        filter,
        {
          $set: {
            recordType: 'student',
            ...(courseDoc ? { course: courseDoc._id } : {}),
            ...(validated.classSessionId && mongoose.Types.ObjectId.isValid(validated.classSessionId)
              ? { classSession: validated.classSessionId }
              : {}),
            courseName,
            student: item.studentId,
            studentName,
            status: item.status,
            notes: item.notes || '',
            markedBy,
            markedById: authUser._id,
            date: now,
            dateKey,
            timeLabel,
          },
          ...historyPushStu,
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );

      const formatted = formatRecord(doc);
      savedRecords.push(formatted);

      if (global.io) {
        global.io.to(`user:${item.studentId}`).emit('attendance_marked', formatted);
        global.io.to('role:admin').emit('attendance_marked', formatted);
        global.io.to('role:instructor').emit('attendance_marked', formatted);
        global.io.to(`user:${item.studentId}`).emit('attendance_updated', formatted);
        global.io.to('role:admin').emit('attendance_updated', formatted);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: `Attendance saved for ${savedRecords.length} student(s)`,
        count: savedRecords.length,
        data: savedRecords.length === 1 ? savedRecords[0] : savedRecords,
        records: savedRecords,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.errors ? error.errors[0]?.message : error.message },
      { status: 400 }
    );
  }
}
