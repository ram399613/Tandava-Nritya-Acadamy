import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import User from '@/models/User';
import Course from '@/models/Course';
import Enrollment from '@/models/Enrollment';
import ClassSession from '@/models/ClassSession';
import Attendance from '@/models/Attendance';
import Payment from '@/models/Payment';
import { getAuthUser } from '@/lib/auth';

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const today = dayNames[new Date().getDay()];

    const [
      studentCount,
      instructorCount,
      courseCount,
      enrollmentCount,
      todaySessions,
      completedPayments,
      pendingPayments,
      totalAttendance,
      presentAttendance,
      courses,
      recentStudentUsers,
    ] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'instructor', isActive: true }),
      Course.countDocuments({ isActive: true }),
      Enrollment.countDocuments({ status: 'approved' }),
      ClassSession.find({ dayOfWeek: today, status: { $ne: 'cancelled' } })
        .populate('course', 'title name enrolledCount')
        .populate('instructor', 'firstName lastName')
        .sort({ startTime: 1 }),
      Payment.find({ status: 'completed' }),
      Payment.find({ status: 'pending' }),
      Attendance.countDocuments({}),
      Attendance.countDocuments({ status: { $in: ['present', 'late'] } }),
      Course.find({ isActive: true }).select('category enrolledCount'),
      User.find({ role: 'student', isActive: true }).select('firstName lastName email createdAt').sort({ createdAt: -1 }).limit(5),
    ]);

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthlyRevenue = completedPayments
      .filter((p) => new Date(p.paymentDate || p.createdAt) >= currentMonthStart)
      .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

    const totalRevenue = completedPayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const pendingAmount = pendingPayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const attendanceRate = totalAttendance > 0 ? Math.round((presentAttendance / totalAttendance) * 100) : 0;

    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const revenueTrend = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
      const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      const mRev = completedPayments
        .filter((p) => {
          const pd = new Date(p.paymentDate || p.createdAt);
          return pd >= mStart && pd < mEnd;
        })
        .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
      revenueTrend.push({
        month: monthLabels[d.getMonth()],
        revenue: mRev,
      });
    }

    const categoryMap = new Map();
    courses.forEach((c) => {
      const cat = c.category || 'Other';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + (c.enrolledCount || 0));
    });
    const categoryDistribution = Array.from(categoryMap.entries())
      .map(([name, students]) => ({ name, students }))
      .sort((a, b) => b.students - a.students)
      .slice(0, 6);

    const todayClassesList = todaySessions.map((s) => ({
      _id: s._id.toString(),
      time: `${s.startTime} - ${s.endTime}`,
      course: s.course?.title || s.course?.name || s.courseName,
      instructor: s.instructor ? `${s.instructor.firstName || ''} ${s.instructor.lastName || ''}`.trim() : s.instructorName,
      studio: s.studio,
      enrolled: s.course?.enrolledCount ?? 0,
    }));

    const recentStudents = recentStudentUsers.map((u) => ({
      _id: u._id.toString(),
      fullName: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Student',
      email: u.email,
      date: u.createdAt,
    }));

    return NextResponse.json({
      success: true,
      data: {
        counts: {
          students: studentCount,
          instructors: instructorCount,
          courses: courseCount,
          activeEnrollments: enrollmentCount,
          todayClasses: todaySessions.length,
          pendingPayments: pendingPayments.length,
          attendanceRate,
        },
        revenue: {
          monthly: monthlyRevenue || totalRevenue,
          total: totalRevenue,
          pendingAmount,
        },
        charts: {
          revenueTrend,
          categoryDistribution,
        },
        todayClassesList,
        recentStudents,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
