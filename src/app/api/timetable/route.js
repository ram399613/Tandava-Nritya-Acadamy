import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import ClassSession from '@/models/ClassSession';
import Course from '@/models/Course';
import User from '@/models/User';
import Enrollment from '@/models/Enrollment';
import { getAuthUser } from '@/lib/auth';
import { normalizeStudioName } from '@/lib/utils';

function timesOverlap(s1, e1, s2, e2) {
  return s1 < e2 && s2 < e1;
}

function formatSession(s) {
  const doc = s.toObject ? s.toObject() : s;
  const dayCap = doc.dayOfWeek
    ? doc.dayOfWeek.charAt(0).toUpperCase() + doc.dayOfWeek.slice(1)
    : 'Monday';
  const courseTitle = doc.course?.title || doc.course?.name || doc.courseName || 'Studio Dance Session';
  const instructorName = doc.instructor
    ? `${doc.instructor.firstName || ''} ${doc.instructor.lastName || ''}`.trim()
    : doc.instructorName || 'Faculty Instructor';

  const studioRoom = normalizeStudioName(doc.studio);
  const flaggedWarning =
    doc.startTime < '06:00' || doc.endTime > '22:00'
      ? `Outside studio hours (06:00–22:00): ${doc.startTime}–${doc.endTime}`
      : null;

  return {
    ...doc,
    dayOfWeek: dayCap,
    courseTitle,
    courseName: courseTitle,
    instructorName,
    studio: studioRoom,
    studioRoom,
    flaggedWarning,
    enrolledCount: doc.course?.enrolledCount ?? 0,
    maxCapacity: doc.course?.maxCapacity || doc.course?.capacity || doc.maxCapacity || 25,
    level: doc.course?.level || 'All Levels',
  };
}

async function fetchFormattedSessions(query = { status: { $ne: 'cancelled' } }) {
  const sessions = await ClassSession.find(query)
    .populate('course', 'title name level enrolledCount capacity maxCapacity')
    .populate('instructor', 'firstName lastName email')
    .sort({ dayOfWeek: 1, startTime: 1 });
  const seen = new Set();
  const deduped = [];
  for (const s of sessions) {
    const f = formatSession(s);
    const key = `${f.courseName}|${f.dayOfWeek}|${f.startTime}|${f.endTime}|${f.studioRoom}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(f);
    }
  }
  return deduped;
}

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    const { searchParams } = new URL(req.url);
    const day = searchParams.get('day');
    const studio = searchParams.get('studio');
    const myOnly = searchParams.get('myOnly') === 'true';

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const query = { status: { $ne: 'cancelled' } };
    if (day && day !== 'All') query.dayOfWeek = day.toLowerCase();
    if (studio && studio !== 'All') query.studio = new RegExp(studio, 'i');

    if (myOnly && authUser?.role === 'student') {
      const enrollments = await Enrollment.find({
        student: authUser._id,
        status: { $in: ['approved', 'pending'] },
      }).select('course');
      const courseIds = enrollments.map((e) => e.course);
      query.course = { $in: courseIds };
    } else if (myOnly && authUser?.role === 'instructor') {
      query.instructor = authUser._id;
    }

    const formatted = await fetchFormattedSessions(query);

    return NextResponse.json({
      success: true,
      count: formatted.length,
      sessions: formatted,
      data: formatted,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Forbidden. Admin required.' }, { status: 403 });
    }

    const body = await req.json();
    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const dayLower = (body.dayOfWeek || 'monday').toLowerCase();
    const studioRoom = normalizeStudioName(body.studioRoom || body.studio);
    const startTime = body.startTime;
    const endTime = body.endTime;

    if (!startTime || !endTime || startTime >= endTime) {
      return NextResponse.json({ success: false, error: 'Start time must be earlier than end time.' }, { status: 400 });
    }
    if (startTime < '06:00' || endTime > '22:00') {
      return NextResponse.json({ success: false, error: 'Class times must be between 06:00 and 22:00.' }, { status: 400 });
    }

    let courseObj = null;
    if (body.courseId) {
      courseObj = await Course.findById(body.courseId);
    }
    const courseName = courseObj ? (courseObj.title || courseObj.name) : (body.courseTitle || body.courseName || 'Studio Dance Session');

    let instructorObj = null;
    if (body.instructorId) {
      instructorObj = await User.findById(body.instructorId).select('firstName lastName');
    }
    const instructorName = instructorObj
      ? `${instructorObj.firstName || ''} ${instructorObj.lastName || ''}`.trim()
      : (body.instructorName || 'Faculty Instructor');

    const sameDaySessions = await ClassSession.find({
      dayOfWeek: dayLower,
      status: { $ne: 'cancelled' },
    });

    const studioConflict = sameDaySessions.find(
      (s) => s.studio.toLowerCase() === studioRoom.toLowerCase() && timesOverlap(startTime, endTime, s.startTime, s.endTime)
    );
    if (studioConflict) {
      return NextResponse.json({
        success: false,
        error: `Studio Collision Detected: ${studioRoom} is already booked on ${dayLower} (${studioConflict.startTime} - ${studioConflict.endTime}) for "${studioConflict.courseName}".`,
      }, { status: 409 });
    }

    const instructorConflict = sameDaySessions.find(
      (s) =>
        ((body.instructorId && s.instructor?.toString() === body.instructorId) ||
          s.instructorName.toLowerCase() === instructorName.toLowerCase()) &&
        timesOverlap(startTime, endTime, s.startTime, s.endTime)
    );
    if (instructorConflict) {
      return NextResponse.json({
        success: false,
        error: `Instructor Conflict: ${instructorName} is already teaching "${instructorConflict.courseName}" at ${instructorConflict.startTime} - ${instructorConflict.endTime}.`,
      }, { status: 409 });
    }

    if (body.courseId) {
      const enrolledStudents = await Enrollment.find({
        course: body.courseId,
        status: { $in: ['approved', 'pending'] },
      }).distinct('student');

      if (enrolledStudents.length > 0) {
        const overlappingCourseIds = sameDaySessions
          .filter((s) => timesOverlap(startTime, endTime, s.startTime, s.endTime) && s.course)
          .map((s) => s.course);

        if (overlappingCourseIds.length > 0) {
          const studentConflict = await Enrollment.findOne({
            student: { $in: enrolledStudents },
            course: { $in: overlappingCourseIds },
            status: { $in: ['approved', 'pending'] },
          }).populate('course', 'title name');

          if (studentConflict) {
            return NextResponse.json({
              success: false,
              error: `Student Schedule Conflict: One or more enrolled students already have "${studentConflict.course?.title || studentConflict.course?.name}" at this time.`,
            }, { status: 409 });
          }
        }
      }
    }

    const created = await ClassSession.create({
      course: body.courseId || undefined,
      courseName,
      instructor: body.instructorId || undefined,
      instructorName,
      dayOfWeek: dayLower,
      startTime,
      endTime,
      studio: studioRoom,
      maxCapacity: courseObj?.maxCapacity || courseObj?.capacity || Number(body.maxCapacity) || 25,
      status: 'scheduled',
    });

    const allFormatted = await fetchFormattedSessions();
    const formattedCreated = allFormatted.find((s) => s._id.toString() === created._id.toString()) || formatSession(created);

    if (global.io) {
      global.io.emit('timetable_updated', allFormatted);
    }

    return NextResponse.json({
      success: true,
      message: 'Class session scheduled successfully',
      session: formattedCreated,
      data: formattedCreated,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}

export async function PUT(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Forbidden. Admin required.' }, { status: 403 });
    }

    const body = await req.json();
    const id = body.id || body._id;
    if (!id) {
      return NextResponse.json({ success: false, message: 'Session ID is required' }, { status: 400 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const update = {};
    if (body.dayOfWeek) update.dayOfWeek = body.dayOfWeek.toLowerCase();
    if (body.startTime) update.startTime = body.startTime;
    if (body.endTime) update.endTime = body.endTime;
    if (body.studioRoom || body.studio) update.studio = body.studioRoom || body.studio;
    if (body.status) update.status = body.status;

    const updated = await ClassSession.findByIdAndUpdate(id, update, { new: true });
    if (!updated) {
      return NextResponse.json({ success: false, message: 'Session not found' }, { status: 404 });
    }

    const allFormatted = await fetchFormattedSessions();
    if (global.io) {
      global.io.emit('timetable_updated', allFormatted);
    }

    return NextResponse.json({ success: true, message: 'Session updated', data: formatSession(updated) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}

export async function DELETE(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Forbidden. Admin required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, message: 'Session ID is required' }, { status: 400 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    await ClassSession.findByIdAndUpdate(id, { status: 'cancelled' });
    const allFormatted = await fetchFormattedSessions();

    if (global.io) {
      global.io.emit('timetable_updated', allFormatted);
    }

    return NextResponse.json({ success: true, message: 'Class session cancelled' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
