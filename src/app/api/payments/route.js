import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { getAllPayments, markPaymentPaid, createPendingInvoice } from '@/lib/payments-store';

export async function GET(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get('status');

    const list = await getAllPayments({
      studentId: authUser.role === 'student' ? authUser._id : undefined,
      statusFilter,
    });

    return NextResponse.json({
      success: true,
      count: list.length,
      payments: list,
      data: list,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Forbidden. Admin required.' }, { status: 403 });
    }

    const body = await req.json();
    const { id, paymentId, status = 'completed', method = 'Verified Admin Settlement' } = body;
    const targetId = id || paymentId;

    if (!targetId) {
      return NextResponse.json({ success: false, message: 'Payment ID is required' }, { status: 400 });
    }

    const updatedPayment = await markPaymentPaid(targetId, {
      status,
      paymentMethod: method,
      transactionId: body.transactionId || `TXN_${Date.now()}`,
    });

    return NextResponse.json({
      success: true,
      message: `Payment status updated to ${updatedPayment.status}`,
      payment: updatedPayment,
      data: updatedPayment,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}

export async function POST(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const invoice = await createPendingInvoice({
      studentId: authUser.role === 'admin' && body.studentId ? body.studentId : authUser._id,
      studentName: body.studentName || authUser.name,
      courseId: body.courseId,
      courseTitle: body.courseTitle || 'Studio Choreography',
      amount: Number(body.amount) || 0,
    });

    return NextResponse.json({
      success: true,
      message: 'Invoice created in ledger',
      payment: invoice,
      data: invoice,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
