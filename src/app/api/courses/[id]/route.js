import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import Course from '@/models/Course';
import '@/models/User';
import { getAuthUser } from '@/lib/auth';
import { getCourseImage } from '@/lib/utils';

export async function GET(req, { params }) {
  try {
    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const course = await Course.findById(params.id).populate('instructor', 'firstName lastName fullName email');
    if (!course) {
      return NextResponse.json({ success: false, message: 'Course not found' }, { status: 404 });
    }

    const doc = course.toObject();
    return NextResponse.json({
      success: true,
      data: {
        ...doc,
        title: doc.title || doc.name,
        name: doc.title || doc.name,
        maxCapacity: doc.maxCapacity || doc.capacity,
        studioRoom: doc.studioRoom || doc.studio,
        photo: getCourseImage(doc),
        image: getCourseImage(doc),
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PUT(req, { params }) {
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

    const update = { ...body };
    if (body.title || body.name) {
      const t = (body.title || body.name).trim();
      update.title = t;
      update.name = t;
    }
    if (body.maxCapacity !== undefined || body.capacity !== undefined) {
      const cap = Math.max(1, Number(body.maxCapacity ?? body.capacity));
      update.capacity = cap;
      update.maxCapacity = cap;
    }
    if (body.studioRoom || body.studio) {
      const st = body.studioRoom || body.studio;
      update.studio = st;
      update.studioRoom = st;
    }
    if (body.durationWeeks !== undefined) {
      const dw = Math.max(1, Number(body.durationWeeks));
      update.durationWeeks = dw;
      update.duration = { value: dw, unit: 'weeks' };
    }

    const course = await Course.findByIdAndUpdate(params.id, update, { new: true })
      .populate('instructor', 'firstName lastName fullName email');

    if (!course) {
      return NextResponse.json({ success: false, message: 'Course not found' }, { status: 404 });
    }

    if (global.io) {
      global.io.emit('course_updated', { action: 'updated', course });
    }

    return NextResponse.json({ success: true, message: 'Course updated successfully', data: course });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Forbidden. Admin required.' }, { status: 403 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const course = await Course.findByIdAndUpdate(params.id, { isActive: false }, { new: true });
    if (!course) {
      return NextResponse.json({ success: false, message: 'Course not found' }, { status: 404 });
    }

    if (global.io) {
      global.io.emit('course_updated', { action: 'deactivated', courseId: params.id });
    }

    return NextResponse.json({ success: true, message: 'Course deactivated successfully' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
