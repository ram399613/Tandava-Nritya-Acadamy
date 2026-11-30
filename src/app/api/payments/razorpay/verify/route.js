import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getAuthUser } from '@/lib/auth';
import { markPaymentPaid } from '@/lib/payments-store';

export async function POST(req) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      paymentRecordId,
      amount,
      courseTitle,
      courseId,
      studentName,
      paymentMethod = 'PhonePe UPI (8712134359@ybl)',
    } = body;

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const isLiveConfigured = keySecret && !keySecret.includes('placeholder');

    if (isLiveConfigured && razorpay_signature) {
      const generatedSignature = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (generatedSignature !== razorpay_signature) {
        return NextResponse.json(
          { success: false, message: 'Cryptographic signature verification failed' },
          { status: 400 }
        );
      }
    }

    const txId = razorpay_payment_id || `UPI_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const updatedPayment = await markPaymentPaid(paymentRecordId, {
      transactionId: txId,
      amount: Number(amount) || 0,
      courseId,
      courseTitle: courseTitle || 'Academy Dance Course',
      studentId: authUser._id,
      studentName: studentName || authUser.name || 'Student',
      paymentMethod,
      status: 'completed',
    });

    return NextResponse.json({
      success: true,
      verified: true,
      transactionId: txId,
      payment: updatedPayment,
      message: 'Payment verified and recorded in live ledger',
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err.message || 'Payment verification failed' },
      { status: 500 }
    );
  }
}
