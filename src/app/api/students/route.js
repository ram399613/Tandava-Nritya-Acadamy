import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import User from '@/models/User';
import Student from '@/models/Student';
import Enrollment from '@/models/Enrollment';
import Attendance from '@/models/Attendance';
import { getAuthUser } from '@/lib/auth';

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'instructor')) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search');
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const query = { role: 'student' };
    if (!includeInactive) query.isActive = true;
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(query).select('-password').sort({ createdAt: -1 });
    const userIds = users.map((u) => u._id);

    const [studentProfiles, enrollments, attendances] = await Promise.all([
      Student.find({ user: { $in: userIds } }),
      Enrollment.find({ student: { $in: userIds }, status: { $in: ['approved', 'pending', 'completed'] } })
        .populate('course', 'title name'),
      Attendance.find({ student: { $in: userIds }, recordType: { $ne: 'instructor' } }),
    ]);

    const profileMap = new Map();
    studentProfiles.forEach((p) => profileMap.set(p.user.toString(), p));

    const enrollmentMap = new Map();
    enrollments.forEach((e) => {
      const sid = e.student.toString();
      if (!enrollmentMap.has(sid)) enrollmentMap.set(sid, []);
      const title = e.course?.title || e.course?.name;
      if (title) enrollmentMap.get(sid).push(title);
    });

    const attendanceMap = new Map();
    attendances.forEach((a) => {
      const sid = a.student.toString();
      if (!attendanceMap.has(sid)) attendanceMap.set(sid, { total: 0, present: 0 });
      const stats = attendanceMap.get(sid);
      stats.total += 1;
      if (a.status === 'present' || a.status === 'late') stats.present += 1;
    });

    const enriched = users.map((u) => {
      const uid = u._id.toString();
      const profile = profileMap.get(uid);
      const att = attendanceMap.get(uid);
      const attendanceRate = att && att.total > 0 ? Math.round((att.present / att.total) * 100) : 0;
      const exp = profile?.danceExperience || 'beginner';

      return {
        _id: uid,
        name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Student',
        firstName: u.firstName,
        lastName: u.lastName,
        fullName: `${u.firstName || ''} ${u.lastName || ''}`.trim(),
        email: u.email,
        phone: u.phone || '',
        role: u.role,
        isActive: u.isActive !== false,
        avatar: u.avatar,
        level: exp.charAt(0).toUpperCase() + exp.slice(1),
        attendanceRate,
        attendanceTotal: att?.total || 0,
        emergencyContact: profile?.emergencyContact || {},
        enrolledCourses: enrollmentMap.get(uid) || [],
        createdAt: u.createdAt,
      };
    });

    return NextResponse.json({
      success: true,
      count: enriched.length,
      students: enriched,
      data: enriched,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
