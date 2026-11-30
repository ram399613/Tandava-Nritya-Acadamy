import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import Course from '@/models/Course';
import '@/models/User';
import { getAuthUser } from '@/lib/auth';
import { getCourseImage } from '@/lib/utils';

function formatCourse(c) {
  const doc = c.toObject ? c.toObject() : c;
  const title = doc.title || doc.name || 'Untitled Course';
  const capacity = doc.maxCapacity || doc.capacity || 20;
  const durationWeeks = doc.durationWeeks || (doc.duration?.unit === 'months' ? doc.duration.value * 4 : doc.duration?.value) || 12;
  const studioRoom = doc.studioRoom || doc.studio || 'Studio 1 (Grand Hall)';
  const scheduleDays = (doc.scheduleDays && doc.scheduleDays.length > 0)
    ? doc.scheduleDays
    : (doc.schedule?.days || ['Monday', 'Wednesday']);
  const scheduleTime = doc.scheduleTime || (doc.schedule?.startTime && doc.schedule?.endTime ? `${doc.schedule.startTime} - ${doc.schedule.endTime}` : '18:00 - 19:30');
  const instructorName = doc.instructorName || (doc.instructor ? `${doc.instructor.firstName || ''} ${doc.instructor.lastName || ''}`.trim() : 'Academy Faculty');

  return {
    ...doc,
    title,
    name: title,
    capacity,
    maxCapacity: capacity,
    durationWeeks,
    studio: studioRoom,
    studioRoom,
    scheduleDays,
    scheduleTime,
    instructorName,
    photo: getCourseImage(doc),
    image: getCourseImage(doc),
    icon: doc.icon || '🩰',
  };
}

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const level = searchParams.get('level');
    const search = searchParams.get('search');
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const query = {};
    if (!(includeInactive && authUser?.role === 'admin')) {
      query.isActive = true;
    }
    if (category && category !== 'All') query.category = new RegExp(category, 'i');
    if (level && level !== 'All') query.level = new RegExp(level, 'i');
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
      ];
    }

    const courses = await Course.find(query)
      .populate('instructor', 'firstName lastName fullName email')
      .sort({ createdAt: -1 });

    const formatted = courses.map(formatCourse);

    return NextResponse.json({
      success: true,
      count: formatted.length,
      courses: formatted,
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
    const title = (body.title || body.name || '').trim();
    const description = (body.description || '').trim();

    if (title.length < 3) {
      return NextResponse.json({ success: false, message: 'Course title must be at least 3 characters' }, { status: 400 });
    }
    if (description.length < 10) {
      return NextResponse.json({ success: false, message: 'Description must be at least 10 characters' }, { status: 400 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const capacity = Math.max(1, Number(body.maxCapacity || body.capacity || 20));
    const durationWeeks = Math.max(1, Number(body.durationWeeks || 12));
    const studioRoom = body.studioRoom || body.studio || 'Studio 1 (Grand Hall)';
    const scheduleDays = Array.isArray(body.scheduleDays)
      ? body.scheduleDays
      : typeof body.scheduleDays === 'string'
      ? body.scheduleDays.split(',').map((s) => s.trim()).filter(Boolean)
      : ['Monday', 'Wednesday'];
    const scheduleTime = body.scheduleTime || '18:00 - 19:30';
    const [startTime, endTime] = scheduleTime.split('-').map((s) => s.trim());

    const courseDoc = await Course.create({
      name: title,
      title,
      category: body.category || 'Hip-Hop',
      level: body.level || 'Beginner',
      description,
      instructor: body.instructor || undefined,
      instructorName: body.instructorName || '',
      fee: Math.max(0, Number(body.fee) || 0),
      duration: { value: durationWeeks, unit: 'weeks' },
      durationWeeks,
      capacity,
      maxCapacity: capacity,
      enrolledCount: 0,
      photo: body.photo || body.image || getCourseImage({ category: body.category, title }),
      image: body.photo || body.image || getCourseImage({ category: body.category, title }),
      icon: body.icon || '🩰',
      studio: studioRoom,
      studioRoom,
      schedule: {
        days: scheduleDays,
        startTime: startTime || '18:00',
        endTime: endTime || '19:30',
      },
      scheduleDays,
      scheduleTime,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    });

    await courseDoc.populate('instructor', 'firstName lastName fullName email');
    const formatted = formatCourse(courseDoc);

    if (global.io) {
      global.io.emit('course_updated', { action: 'created', course: formatted });
    }

    return NextResponse.json({
      success: true,
      message: 'Course created successfully',
      course: formatted,
      data: formatted,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}
