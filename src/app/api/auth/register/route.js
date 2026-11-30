import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import User from '@/models/User';
import Student from '@/models/Student';
import { hashPassword, signToken } from '@/lib/auth';
import { registerSchema } from '@/lib/validations';

export async function POST(req) {
  try {
    const body = await req.json();
    if (body.confirmPassword !== undefined && body.password !== body.confirmPassword) {
      return NextResponse.json(
        { success: false, message: 'Passwords do not match' },
        { status: 400 }
      );
    }

    const validatedData = registerSchema.parse({ ...body, role: 'student' });
    const emailLower = validatedData.email.toLowerCase().trim();

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable' },
        { status: 503 }
      );
    }

    const existing = await User.findOne({ email: emailLower });
    if (existing) {
      return NextResponse.json(
        { success: false, message: 'User already exists with this email address' },
        { status: 400 }
      );
    }

    const hashedPassword = await hashPassword(validatedData.password);

    const user = await User.create({
      firstName: validatedData.firstName.trim(),
      lastName: validatedData.lastName.trim(),
      email: emailLower,
      password: hashedPassword,
      phone: validatedData.phone?.trim() || '',
      role: 'student',
      isActive: true,
      lastLogin: new Date(),
    });

    try {
      await Student.create({
        user: user._id,
        danceExperience: validatedData.danceExperience || 'beginner',
        emergencyContact: validatedData.emergencyContact || {},
      });
    } catch (studentErr) {
      await User.findByIdAndDelete(user._id);
      throw studentErr;
    }

    const tokenPayload = {
      _id: user._id.toString(),
      firstName: user.firstName,
      lastName: user.lastName,
      name: `${user.firstName} ${user.lastName}`.trim(),
      email: user.email,
      role: user.role,
    };

    if (global.io) {
      global.io.emit('student_registered', {
        _id: user._id.toString(),
        name: tokenPayload.name,
        email: user.email,
        phone: user.phone,
        level: validatedData.danceExperience || 'beginner',
        createdAt: user.createdAt,
      });
    }

    const token = signToken(tokenPayload);

    const res = NextResponse.json({
      success: true,
      message: 'Account created successfully',
      token,
      user: tokenPayload,
    }, { status: 201 });

    res.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return res;
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.errors ? error.errors[0]?.message : error.message },
      { status: 400 }
    );
  }
}
