import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import Setting from '@/models/Setting';
import { getAuthUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    let settings = await Setting.findOne({ key: 'academy_config' });
    if (!settings) {
      settings = await Setting.create({ key: 'academy_config' });
    }

    return NextResponse.json({ success: true, data: settings });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PUT(req) {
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

    const allowed = {};
    if (body.academyName !== undefined) allowed.academyName = String(body.academyName).trim();
    if (body.contactEmail !== undefined) allowed.contactEmail = String(body.contactEmail).trim();
    if (body.phone !== undefined) allowed.phone = String(body.phone).trim();
    if (body.address !== undefined) allowed.address = String(body.address).trim();
    if (body.gstRate !== undefined) allowed.gstRate = Math.min(50, Math.max(0, Number(body.gstRate)));
    if (body.gstin !== undefined) allowed.gstin = String(body.gstin).trim();
    if (body.upiId !== undefined) allowed.upiId = String(body.upiId).trim();
    if (body.studioBufferMinutes !== undefined) allowed.studioBufferMinutes = Math.min(120, Math.max(0, Number(body.studioBufferMinutes)));
    if (body.attendanceMinPercent !== undefined) allowed.attendanceMinPercent = Math.min(100, Math.max(0, Number(body.attendanceMinPercent)));
    if (body.glassOpacity !== undefined) allowed.glassOpacity = Math.min(100, Math.max(0, Number(body.glassOpacity)));
    if (body.glassBlur !== undefined) allowed.glassBlur = Math.min(40, Math.max(0, Number(body.glassBlur)));
    if (body.theme !== undefined) allowed.theme = String(body.theme).trim();

    const updated = await Setting.findOneAndUpdate(
      { key: 'academy_config' },
      { $set: allowed },
      { new: true, upsert: true, runValidators: true }
    );

    if (global.io) {
      global.io.emit('settings_updated', updated);
    }

    return NextResponse.json({ success: true, message: 'Settings persisted to database', data: updated });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}
