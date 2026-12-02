import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import Setting from '@/models/Setting';
import AuditLog from '@/models/AuditLog';
import { getAuthUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function maskSecret(val) {
  if (!val || typeof val !== 'string') return '';
  if (val.length <= 8) return '********';
  return `${val.slice(0, 6)}****${val.slice(-4)}`;
}

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    let settings = await Setting.findOne({ key: 'academy_config' });
    if (!settings) {
      settings = await Setting.create({ key: 'academy_config' });
    }

    const data = settings.toObject();
    if (authUser?.role === 'admin') {
      data.razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
      data.razorpayKeyIdMasked = maskSecret(process.env.RAZORPAY_KEY_ID || '');
    }

    return NextResponse.json({ success: true, data });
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
    const strFields = [
      'academyName', 'contactEmail', 'phone', 'address', 'currency',
      'gstin', 'upiId', 'academicYear', 'openTime', 'closeTime',
      'emailTemplate', 'whatsappTemplate', 'maintenanceMessage', 'theme',
    ];
    for (const f of strFields) {
      if (body[f] !== undefined) allowed[f] = String(body[f]).trim();
    }

    if (body.gatewayMode !== undefined && ['test', 'live'].includes(body.gatewayMode)) {
      allowed.gatewayMode = body.gatewayMode;
    }
    if (body.backupSchedule !== undefined && ['daily', 'weekly', 'manual'].includes(body.backupSchedule)) {
      allowed.backupSchedule = body.backupSchedule;
    }
    if (body.instructorEvaluationCycle !== undefined && ['monthly', 'quarterly', 'annual'].includes(body.instructorEvaluationCycle)) {
      allowed.instructorEvaluationCycle = body.instructorEvaluationCycle;
    }

    const numBounds = {
      gstRate: [0, 50],
      studioBufferMinutes: [0, 120],
      attendanceMinPercent: [0, 100],
      lateGraceMinutes: [0, 60],
      maxInstallments: [1, 12],
      reminderDaysBefore: [1, 30],
      examPassPercent: [35, 100],
      maxBatchSize: [5, 100],
      sessionTimeoutMinutes: [15, 1440],
      glassOpacity: [0, 100],
      glassBlur: [0, 40],
    };
    for (const [k, [min, max]] of Object.entries(numBounds)) {
      if (body[k] !== undefined && !isNaN(Number(body[k]))) {
        allowed[k] = Math.min(max, Math.max(min, Number(body[k])));
      }
    }

    const boolFields = [
      'installmentsEnabled', 'autoFeeReminders', 'refundApprovalRequired',
      'autoPromotionEnabled', 'qrCertificateVerification', 'allowStudentReschedule',
      'enableSocketIO', 'enableAttendanceAlerts', 'enableEmailReceipts',
      'enableWhatsAppAlerts', 'apiRateLimitEnabled', 'maintenanceMode',
    ];
    for (const f of boolFields) {
      if (body[f] !== undefined) allowed[f] = Boolean(body[f]);
    }

    if (body.homepageAnnouncement && typeof body.homepageAnnouncement === 'object') {
      allowed.homepageAnnouncement = {
        enabled: Boolean(body.homepageAnnouncement.enabled),
        title: String(body.homepageAnnouncement.title || '').trim(),
        message: String(body.homepageAnnouncement.message || '').trim(),
      };
    }

    if (body.rolePermissions && typeof body.rolePermissions === 'object') {
      allowed.rolePermissions = {
        instructorCanMarkAttendance: Boolean(body.rolePermissions.instructorCanMarkAttendance),
        instructorCanEditTimetable: Boolean(body.rolePermissions.instructorCanEditTimetable),
        studentCanDownloadReceipts: Boolean(body.rolePermissions.studentCanDownloadReceipts),
      };
    }

    if (Array.isArray(body.branches)) {
      allowed.branches = body.branches
        .filter((b) => b && b.name && b.code)
        .map((b) => ({
          name: String(b.name).trim(),
          code: String(b.code).trim().toUpperCase(),
          city: String(b.city || '').trim(),
          phone: String(b.phone || '').trim(),
          openTime: String(b.openTime || '07:00').trim(),
          closeTime: String(b.closeTime || '21:30').trim(),
          active: b.active !== false,
        }));
    }

    if (Array.isArray(body.studios)) {
      allowed.studios = body.studios
        .filter((s) => s && s.name)
        .map((s) => ({
          name: String(s.name).trim(),
          branchCode: String(s.branchCode || 'MAIN').trim().toUpperCase(),
          capacity: Math.min(200, Math.max(1, Number(s.capacity) || 25)),
          occupied: Math.max(0, Number(s.occupied) || 0),
          ac: Boolean(s.ac),
          audio: Boolean(s.audio),
          floor: String(s.floor || 'Sprung Wood').trim(),
          status: s.status === 'maintenance' ? 'maintenance' : 'active',
        }));
    }

    if (Array.isArray(body.coupons)) {
      allowed.coupons = body.coupons
        .filter((c) => c && c.code && !isNaN(Number(c.discountPercent)))
        .map((c) => ({
          code: String(c.code).trim().toUpperCase(),
          label: String(c.label || '').trim(),
          discountPercent: Math.min(100, Math.max(1, Number(c.discountPercent))),
          maxUses: Math.max(1, Number(c.maxUses) || 100),
          usedCount: Math.max(0, Number(c.usedCount) || 0),
          active: c.active !== false,
        }));
    }

    let updatedRazorpay = false;
    if (body.razorpayKeyId && body.razorpayKeySecret) {
      const keyId = String(body.razorpayKeyId).trim();
      const keySecret = String(body.razorpayKeySecret).trim();
      if (!keyId.startsWith('rzp_')) {
        return NextResponse.json({ success: false, message: 'Razorpay Key ID must start with rzp_' }, { status: 400 });
      }
      process.env.RAZORPAY_KEY_ID = keyId;
      process.env.RAZORPAY_KEY_SECRET = keySecret;
      updatedRazorpay = true;

      try {
        const envPath = path.join(process.cwd(), '.env.local');
        let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
        const setEnvVar = (src, k, v) =>
          src.includes(`${k}=`) ? src.replace(new RegExp(`${k}=.*`, 'g'), `${k}=${v}`) : `${src.trim()}\n${k}=${v}\n`;
        envContent = setEnvVar(envContent, 'RAZORPAY_KEY_ID', keyId);
        envContent = setEnvVar(envContent, 'RAZORPAY_KEY_SECRET', keySecret);
        fs.writeFileSync(envPath, envContent.trim() + '\n', 'utf8');
      } catch (_) {}
    }

    const updated = await Setting.findOneAndUpdate(
      { key: 'academy_config' },
      { $set: allowed },
      { new: true, upsert: true, runValidators: true }
    );

    const ip = req.headers.get('x-forwarded-for') || 'local';
    await AuditLog.create({
      action: updatedRazorpay ? 'RAZORPAY_CREDENTIALS_UPDATED' : 'SETTINGS_UPDATED',
      category: updatedRazorpay ? 'payments' : 'general',
      status: 'success',
      actorEmail: authUser.email,
      actorRole: authUser.role,
      summary: updatedRazorpay
        ? `Updated Razorpay server credentials (${maskSecret(process.env.RAZORPAY_KEY_ID)})`
        : `Updated academy configuration (${Object.keys(allowed).slice(0, 6).join(', ')})`,
      ipAddress: ip,
    }).catch(() => {});

    if (global.io) {
      global.io.emit('settings_updated', updated);
    }

    const responseData = updated.toObject();
    responseData.razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    responseData.razorpayKeyIdMasked = maskSecret(process.env.RAZORPAY_KEY_ID || '');

    return NextResponse.json({ success: true, message: 'Settings persisted to MongoDB', data: responseData });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}
