import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import User from '@/models/User';
import Instructor from '@/models/Instructor';
import { getAuthUser } from '@/lib/auth';

export async function GET(req, { params }) {
  try {
    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const user = await User.findById(params.id).select('-password');
    if (!user) {
      return NextResponse.json({ success: false, message: 'Instructor not found' }, { status: 404 });
    }

    const profile = await Instructor.findOne({ user: user._id });
    return NextResponse.json({ success: true, data: { ...user.toObject(), profile } });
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

    const userUpdate = {};
    if (body.firstName !== undefined) userUpdate.firstName = body.firstName;
    if (body.lastName !== undefined) userUpdate.lastName = body.lastName;
    if (body.phone !== undefined) userUpdate.phone = body.phone;
    if (body.isActive !== undefined) userUpdate.isActive = Boolean(body.isActive);

    const user = await User.findByIdAndUpdate(params.id, userUpdate, { new: true }).select('-password');
    if (!user) {
      return NextResponse.json({ success: false, message: 'Instructor not found' }, { status: 404 });
    }

    const profileUpdate = {};
    if (body.experience !== undefined) profileUpdate.experience = Number(body.experience);
    if (body.bio !== undefined) profileUpdate.bio = body.bio;
    if (Object.keys(profileUpdate).length > 0) {
      await Instructor.findOneAndUpdate({ user: user._id }, profileUpdate, { upsert: true });
    }

    if (global.io) {
      global.io.emit('instructor_updated', { action: 'updated', instructorId: user._id.toString() });
    }

    return NextResponse.json({ success: true, message: 'Instructor updated', data: user });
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

    await User.findByIdAndUpdate(params.id, { isActive: false });
    if (global.io) {
      global.io.emit('instructor_updated', { action: 'deactivated', instructorId: params.id });
    }

    return NextResponse.json({ success: true, message: 'Instructor deactivated' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
