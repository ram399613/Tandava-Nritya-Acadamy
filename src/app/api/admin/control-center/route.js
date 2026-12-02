import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import { getAuthUser } from '@/lib/auth';
import Setting from '@/models/Setting';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import Course from '@/models/Course';
import Enrollment from '@/models/Enrollment';
import ClassSession from '@/models/ClassSession';
import Attendance from '@/models/Attendance';
import Payment from '@/models/Payment';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Forbidden. Admin required.' }, { status: 403 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const [
      users,
      courses,
      enrollments,
      sessions,
      attendanceRecords,
      payments,
      auditLogs,
    ] = await Promise.all([
      User.find({}).select('firstName lastName email role isActive lastLogin createdAt'),
      Course.find({ isActive: true }).select('title name category enrolledCount capacity fee instructorName'),
      Enrollment.find({}).select('status paymentStatus student course createdAt'),
      ClassSession.find({}).select('instructor instructorName courseName status dayOfWeek'),
      Attendance.find({}).select('status date'),
      Payment.find({}).populate('student', 'firstName lastName email').sort({ createdAt: -1 }),
      AuditLog.find({}).sort({ createdAt: -1 }).limit(30),
    ]);

    const now = new Date();
    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Monthly Student Enrollment & Revenue Trend (real MongoDB data, last 6 months)
    const monthlyTrends = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
      const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 1);

      const newStudents = users.filter(
        (u) => u.role === 'student' && new Date(u.createdAt) >= mStart && new Date(u.createdAt) < mEnd
      ).length;

      const mEnrollments = enrollments.filter(
        (e) => new Date(e.createdAt) >= mStart && new Date(e.createdAt) < mEnd
      ).length;

      const revenue = payments
        .filter((p) => p.status === 'completed' && new Date(p.paymentDate || p.createdAt) >= mStart && new Date(p.paymentDate || p.createdAt) < mEnd)
        .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

      monthlyTrends.push({
        month: monthLabels[d.getMonth()],
        students: newStudents,
        enrollments: mEnrollments,
        revenue,
      });
    }

    // Course Popularity
    const coursePopularity = courses
      .map((c) => ({
        title: c.title || c.name,
        category: c.category,
        enrolled: c.enrolledCount || 0,
        capacity: c.capacity || 20,
        utilization: c.capacity ? Math.round(((c.enrolledCount || 0) / c.capacity) * 100) : 0,
      }))
      .sort((a, b) => b.enrolled - a.enrolled);

    // Attendance Summary
    const presentCount = attendanceRecords.filter((a) => a.status === 'present').length;
    const lateCount = attendanceRecords.filter((a) => a.status === 'late').length;
    const absentCount = attendanceRecords.filter((a) => a.status === 'absent').length;
    const totalAtt = attendanceRecords.length;
    const attendanceRate = totalAtt > 0 ? Math.round(((presentCount + lateCount) / totalAtt) * 100) : null;

    // Instructor Performance
    const instructors = users.filter((u) => u.role === 'instructor' && u.isActive !== false);
    const instructorPerformance = instructors.map((inst) => {
      const fullName = `${inst.firstName || ''} ${inst.lastName || ''}`.trim() || inst.email;
      const instSessions = sessions.filter(
        (s) => s.instructor?.toString() === inst._id.toString() || s.instructorName === fullName
      ).length;
      const instCourses = courses.filter((c) => c.instructorName === fullName);
      const totalStudents = instCourses.reduce((acc, c) => acc + (c.enrolledCount || 0), 0);
      return {
        id: inst._id.toString(),
        name: fullName,
        email: inst.email,
        coursesCount: instCourses.length,
        sessionsCount: instSessions,
        totalStudents,
      };
    });

    // Retention & Financial Summary
    const approvedEnrollments = enrollments.filter((e) => e.status === 'approved').length;
    const retentionRate = enrollments.length > 0 ? Math.round((approvedEnrollments / enrollments.length) * 100) : null;

    const totalRevenue = payments.filter((p) => p.status === 'completed').reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const pendingAmount = payments.filter((p) => p.status === 'pending').reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const refundedAmount = payments.filter((p) => p.status === 'refunded').reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

    // DB stats
    let dbStats = null;
    try {
      dbStats = await mongoose.connection.db.stats();
    } catch (_) {}

    const mem = process.memoryUsage();
    const failedLogins24h = auditLogs.filter(
      (l) => l.action === 'LOGIN_FAILED' && Date.now() - new Date(l.createdAt).getTime() < 86400000
    ).length;

    return NextResponse.json({
      success: true,
      data: {
        analytics: {
          totalStudents: users.filter((u) => u.role === 'student').length,
          totalInstructors: instructors.length,
          totalCourses: courses.length,
          totalEnrollments: enrollments.length,
          approvedEnrollments,
          retentionRate,
          attendanceRate,
          attendanceBreakdown: { total: totalAtt, present: presentCount, late: lateCount, absent: absentCount },
          financialSummary: {
            totalRevenue,
            pendingAmount,
            refundedAmount,
            completedCount: payments.filter((p) => p.status === 'completed').length,
            pendingCount: payments.filter((p) => p.status === 'pending').length,
            refundedCount: payments.filter((p) => p.status === 'refunded').length,
          },
          monthlyTrends,
          coursePopularity,
          instructorPerformance,
        },
        paymentsForReview: payments.slice(0, 20).map((p) => ({
          _id: p._id.toString(),
          studentName: p.student ? `${p.student.firstName || ''} ${p.student.lastName || ''}`.trim() : 'Student',
          studentEmail: p.student?.email || '',
          amount: p.amount,
          status: p.status,
          method: p.paymentMethod || 'razorpay',
          date: p.paymentDate || p.createdAt,
        })),
        auditLogs,
        failedLogins24h,
        systemHealth: {
          nodeVersion: process.version,
          environment: process.env.NODE_ENV || 'development',
          uptimeSeconds: Math.floor(process.uptime()),
          memoryRssMb: Math.round(mem.rss / 1024 / 1024),
          heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          dbReadyState: mongoose.connection.readyState,
          dbDataSizeKb: dbStats ? Math.round((dbStats.dataSize || 0) / 1024) : null,
          dbObjects: dbStats ? dbStats.objects : null,
          socketIoActive: Boolean(global.io),
          socketClients: global.io?.engine?.clientsCount ?? null,
          jwtConfigured: Boolean(process.env.JWT_SECRET),
          razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
          sslActive: process.env.NODE_ENV === 'production',
        },
      },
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

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const body = await req.json();
    const { action } = body;
    const ip = req.headers.get('x-forwarded-for') || 'local';

    if (action === 'export_backup') {
      const [settings, courses, enrollments, sessions, payments, users] = await Promise.all([
        Setting.find({}),
        Course.find({}),
        Enrollment.find({}),
        ClassSession.find({}),
        Payment.find({}),
        User.find({}).select('-password'),
      ]);

      await Setting.findOneAndUpdate(
        { key: 'academy_config' },
        { $set: { lastBackupAt: new Date() } },
        { upsert: true }
      );

      await AuditLog.create({
        action: 'BACKUP_EXPORTED',
        category: 'database',
        status: 'success',
        actorEmail: authUser.email,
        actorRole: authUser.role,
        summary: `Exported database snapshot (${courses.length} courses, ${users.length} users, ${payments.length} payments)`,
        ipAddress: ip,
      });

      return NextResponse.json({
        success: true,
        backup: {
          exportedAt: new Date().toISOString(),
          exportedBy: authUser.email,
          settings,
          courses,
          enrollments,
          sessions,
          payments,
          users,
        },
      });
    }

    if (action === 'restore_backup') {
      const { backup } = body;
      if (!backup || typeof backup !== 'object' || !Array.isArray(backup.settings)) {
        return NextResponse.json({ success: false, message: 'Invalid backup JSON format' }, { status: 400 });
      }

      if (backup.settings.length > 0) {
        const cfg = { ...backup.settings[0] };
        delete cfg._id;
        delete cfg.__v;
        await Setting.findOneAndUpdate({ key: 'academy_config' }, { $set: cfg }, { upsert: true });
      }

      await AuditLog.create({
        action: 'DATABASE_RESTORED',
        category: 'database',
        status: 'warning',
        actorEmail: authUser.email,
        actorRole: authUser.role,
        summary: `Restored academy configuration from backup exported at ${backup.exportedAt || 'unknown'}`,
        ipAddress: ip,
      });

      return NextResponse.json({ success: true, message: 'Academy configuration restored from backup' });
    }

    if (action === 'process_refund') {
      const { paymentId, decision } = body;
      if (!paymentId || !['refunded', 'completed'].includes(decision)) {
        return NextResponse.json({ success: false, message: 'Invalid refund request parameters' }, { status: 400 });
      }
      const updatedPayment = await Payment.findByIdAndUpdate(
        paymentId,
        { $set: { status: decision } },
        { new: true }
      );
      if (!updatedPayment) {
        return NextResponse.json({ success: false, message: 'Payment record not found' }, { status: 404 });
      }

      await AuditLog.create({
        action: decision === 'refunded' ? 'REFUND_APPROVED' : 'REFUND_REJECTED',
        category: 'payments',
        status: 'success',
        actorEmail: authUser.email,
        actorRole: authUser.role,
        summary: `Payment ${paymentId} marked as ${decision}`,
        ipAddress: ip,
      });

      return NextResponse.json({ success: true, message: `Payment updated to ${decision}`, data: updatedPayment });
    }

    if (action === 'verify_certificate') {
      const { enrollmentId } = body;
      if (!enrollmentId || !mongoose.Types.ObjectId.isValid(enrollmentId)) {
        return NextResponse.json({ success: false, message: 'Enter a valid Enrollment ID' }, { status: 400 });
      }
      const enr = await Enrollment.findById(enrollmentId)
        .populate('student', 'firstName lastName email')
        .populate('course', 'title name category');
      if (!enr) {
        return NextResponse.json({ success: false, message: 'No matching enrollment record found' }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        certificate: {
          enrollmentId: enr._id.toString(),
          studentName: enr.student ? `${enr.student.firstName || ''} ${enr.student.lastName || ''}`.trim() : 'Student',
          courseName: enr.course?.title || enr.course?.name || 'Course',
          status: enr.status,
          paymentStatus: enr.paymentStatus,
          issuedAt: enr.createdAt,
        },
      });
    }

    if (action === 'promote_students') {
      const result = await Enrollment.updateMany({ status: 'pending', paymentStatus: 'paid' }, { $set: { status: 'approved' } });
      await AuditLog.create({
        action: 'STUDENTS_PROMOTED',
        category: 'academic',
        status: 'success',
        actorEmail: authUser.email,
        actorRole: authUser.role,
        summary: `Promoted ${result.modifiedCount} paid pending enrollments to approved`,
        ipAddress: ip,
      });
      return NextResponse.json({ success: true, message: `Promoted ${result.modifiedCount} paid pending enrollments` });
    }

    return NextResponse.json({ success: false, message: 'Unknown control center action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
