import { NextResponse } from 'next/server';
import dbConnect, { isDbConnected } from '@/lib/mongodb';
import Notification from '@/models/Notification';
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

    // Ensure any legacy personal enrollment/payment notices without recipient are scoped to admin only
    await Notification.updateMany(
      {
        recipient: { $in: [null, undefined] },
        title: { $regex: /Enrolled in|Payment|Invoice|Receipt/i },
        targetRole: { $ne: 'admin' },
      },
      { $set: { targetRole: 'admin' } }
    ).catch(() => {});

    let query = {};
    if (authUser.role !== 'admin') {
      query = {
        $or: [
          { recipient: authUser._id },
          {
            targetRole: { $in: ['all', authUser.role] },
            $or: [{ recipient: { $exists: false } }, { recipient: null }],
            title: { $not: { $regex: /Enrolled in|Payment|Invoice|Receipt/i } },
          },
        ],
      };
    }

    const notifications = await Notification.find(query).sort({ createdAt: -1 }).limit(50);

    return NextResponse.json({
      success: true,
      count: notifications.length,
      notifications,
      data: notifications,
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

    const body = await req.json();
    if (!body.title || !body.message) {
      return NextResponse.json({ success: false, message: 'Title and message are required' }, { status: 400 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const allowedPriorities = ['low', 'medium', 'high', 'urgent'];
    const rawPriority = (body.priority || 'medium').toLowerCase();
    const priority = allowedPriorities.includes(rawPriority) ? rawPriority : 'medium';

    const notification = await Notification.create({
      title: body.title.trim(),
      message: body.message.trim(),
      priority,
      targetRole: body.targetRole || body.target || 'all',
      recipient: body.recipient || undefined,
    });

    if (global.io) {
      if (notification.recipient) {
        global.io.to(`user:${notification.recipient.toString()}`).emit('announcement_received', notification);
      } else if (notification.targetRole && notification.targetRole !== 'all') {
        global.io.to(`role:${notification.targetRole}`).emit('announcement_received', notification);
      } else {
        global.io.emit('announcement_received', notification);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Notification broadcast successfully',
      data: notification,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}

export async function PATCH(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ success: false, message: 'Notification ID is required' }, { status: 400 });
    }

    const conn = await dbConnect();
    if (!conn || !isDbConnected()) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const updated = await Notification.findByIdAndUpdate(body.id, { isRead: true }, { new: true });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}
