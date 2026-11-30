import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import User from '@/models/User';
import { comparePassword, signToken } from '@/lib/auth';
import { loginSchema } from '@/lib/validations';

export async function POST(req) {
  try {
    const body = await req.json();
    const validatedData = loginSchema.parse(body);
    const emailLower = validatedData.email.toLowerCase().trim();

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable. Please try again shortly.' },
        { status: 503 }
      );
    }

    const user = await User.findOne({ email: emailLower }).select('+password');
    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Invalid email or password' },
        { status: 401 }
      );
    }

    if (user.isActive === false) {
      return NextResponse.json(
        { success: false, message: 'Your account has been deactivated. Please contact the academy administrator.' },
        { status: 403 }
      );
    }

    const isMatch = await comparePassword(validatedData.password, user.password);
    if (!isMatch) {
      return NextResponse.json(
        { success: false, message: 'Invalid email or password' },
        { status: 401 }
      );
    }

    user.lastLogin = new Date();
    await user.save();

    const tokenPayload = {
      _id: user._id.toString(),
      firstName: user.firstName,
      lastName: user.lastName,
      name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'User',
      email: user.email,
      role: user.role,
    };

    const token = signToken(tokenPayload);
    const res = NextResponse.json({
      success: true,
      message: 'Logged in successfully',
      token,
      user: tokenPayload,
    });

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
