import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import User from '@/models/User';
import Student from '@/models/Student';
import Enrollment from '@/models/Enrollment';
import Attendance from '@/models/Attendance';
import { getAuthUser } from '@/lib/auth';

export async function GET(req, { params }) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }
    if (authUser.role === 'student' && authUser._id !== params.id) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const user = await User.findById(params.id).select('-password');
    if (!user) {
      return NextResponse.json({ success: false, message: 'Student not found' }, { status: 404 });
    }

    const [studentProfile, enrollments, attendanceHistory] = await Promise.all([
      Student.findOne({ user: user._id }),
      Enrollment.find({ student: user._id }).populate('course', 'title name fee category level').sort({ createdAt: -1 }),
      Attendance.find({ student: user._id }).sort({ date: -1 }).limit(30),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive !== false,
        profile: studentProfile,
        enrollments,
        attendanceHistory,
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
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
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
      return NextResponse.json({ success: false, message: 'Student not found' }, { status: 404 });
    }

    if (body.danceExperience || body.emergencyContact) {
      const profileUpdate = {};
      if (body.danceExperience) profileUpdate.danceExperience = body.danceExperience.toLowerCase();
      if (body.emergencyContact) profileUpdate.emergencyContact = body.emergencyContact;
      await Student.findOneAndUpdate({ user: user._id }, profileUpdate, { upsert: true });
    }

    if (global.io) {
      global.io.emit('student_updated', { _id: user._id.toString(), isActive: user.isActive });
    }

    return NextResponse.json({ success: true, message: 'Student updated', data: user });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    await User.findByIdAndUpdate(params.id, { isActive: false });
    if (global.io) {
      global.io.emit('student_updated', { _id: params.id, isActive: false });
    }
    return NextResponse.json({ success: true, message: 'Student deactivated' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
