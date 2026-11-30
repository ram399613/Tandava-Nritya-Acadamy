import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import User from '@/models/User';
import Instructor from '@/models/Instructor';
import Course from '@/models/Course';
import { getAuthUser, hashPassword } from '@/lib/auth';

export async function GET() {
  try {
    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const instructors = await User.find({ role: 'instructor', isActive: true }).select('-password').sort({ createdAt: -1 });
    const userIds = instructors.map((u) => u._id);

    const [profiles, courses] = await Promise.all([
      Instructor.find({ user: { $in: userIds } }),
      Course.find({ instructor: { $in: userIds }, isActive: true }).select('title name instructor'),
    ]);

    const profileMap = new Map();
    profiles.forEach((p) => profileMap.set(p.user.toString(), p));

    const courseMap = new Map();
    courses.forEach((c) => {
      const iid = c.instructor?.toString();
      if (!iid) return;
      if (!courseMap.has(iid)) courseMap.set(iid, []);
      courseMap.get(iid).push(c.title || c.name);
    });

    const formatted = instructors.map((i) => {
      const doc = i.toObject();
      const profile = profileMap.get(doc._id.toString());
      const fullName = `${doc.firstName || ''} ${doc.lastName || ''}`.trim();
      return {
        ...doc,
        name: fullName,
        fullName,
        specialties: profile?.specializations || [],
        experience: profile?.experience || 0,
        bio: profile?.bio || '',
        assignedCourses: courseMap.get(doc._id.toString()) || [],
      };
    });

    return NextResponse.json({ success: true, count: formatted.length, instructors: formatted, data: formatted });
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

    const body = await req.json();
    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const emailLower = (body.email || '').toLowerCase().trim();
    if (!emailLower || !body.firstName || !body.lastName) {
      return NextResponse.json({ success: false, message: 'First name, last name, and email are required' }, { status: 400 });
    }

    const existing = await User.findOne({ email: emailLower });
    if (existing) {
      return NextResponse.json({ success: false, message: 'An account with this email already exists' }, { status: 400 });
    }

    const hashedPassword = await hashPassword(body.password || 'password123');

    const user = await User.create({
      firstName: body.firstName.trim(),
      lastName: body.lastName.trim(),
      email: emailLower,
      phone: body.phone || '',
      password: hashedPassword,
      role: 'instructor',
      isActive: true,
    });

    const allowedSpecs = ['hip-hop', 'ballet', 'contemporary', 'salsa', 'jazz', 'freestyle', 'bharatanatyam', 'classical'];
    const rawSpecs = Array.isArray(body.specialties)
      ? body.specialties
      : typeof body.specialties === 'string'
      ? body.specialties.split(',').map((s) => s.trim().toLowerCase())
      : ['hip-hop'];
    const validSpecs = rawSpecs.filter((s) => allowedSpecs.includes(s));

    await Instructor.create({
      user: user._id,
      experience: Number(body.experience) || 0,
      bio: body.bio || '',
      specializations: validSpecs.length > 0 ? validSpecs : ['hip-hop'],
    });

    if (global.io) {
      global.io.emit('instructor_updated', { action: 'created', instructorId: user._id.toString() });
    }

    const safeUser = user.toObject();
    delete safeUser.password;

    return NextResponse.json({ success: true, message: 'Instructor added successfully', data: safeUser }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}
