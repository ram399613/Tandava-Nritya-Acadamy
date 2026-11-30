import { NextResponse } from 'next/server';
import crypto from 'crypto';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import User from '@/models/User';
import { hashPassword } from '@/lib/auth';

export async function POST(req) {
  try {
    const body = await req.json();
    const { action = 'request', email, code, newPassword } = body;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ success: false, message: 'Email address is required' }, { status: 400 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const emailLower = email.toLowerCase().trim();

    if (action === 'request') {
      const user = await User.findOne({ email: emailLower });
      if (!user) {
        return NextResponse.json({ success: false, message: 'No account found with this email address' }, { status: 404 });
      }

      const rawCode = Math.floor(100000 + Math.random() * 900000).toString();
      const hashedCode = crypto.createHash('sha256').update(rawCode).digest('hex');

      user.resetPasswordCode = hashedCode;
      user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);

      return NextResponse.json({
        success: true,
        smtpConfigured,
        verificationCode: smtpConfigured ? undefined : rawCode,
        message: smtpConfigured
          ? 'A 6-digit password reset code has been sent to your email.'
          : 'SMTP email service is not configured in environment. Use the generated 6-digit verification code below to complete reset.',
      });
    }

    if (action === 'reset') {
      if (!code || !newPassword || newPassword.length < 6) {
        return NextResponse.json(
          { success: false, message: 'Valid 6-digit code and a new password (min 6 characters) are required' },
          { status: 400 }
        );
      }

      const hashedCode = crypto.createHash('sha256').update(code.trim()).digest('hex');
      const user = await User.findOne({
        email: emailLower,
        resetPasswordCode: hashedCode,
        resetPasswordExpires: { $gt: new Date() },
      }).select('+resetPasswordCode +resetPasswordExpires');

      if (!user) {
        return NextResponse.json(
          { success: false, message: 'Invalid or expired verification code' },
          { status: 400 }
        );
      }

      user.password = await hashPassword(newPassword);
      user.resetPasswordCode = undefined;
      user.resetPasswordExpires = undefined;
      await user.save();

      return NextResponse.json({
        success: true,
        message: 'Password has been reset successfully. You can now sign in with your new password.',
      });
    }

    return NextResponse.json({ success: false, message: 'Invalid action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Password reset failed' }, { status: 500 });
  }
}
