import dbConnect, { isDbConnected } from './mongodb';
import Payment from '@/models/Payment';
import '@/models/User';
import '@/models/Course';

function normalizeMethodEnum(methodStr = '') {
  const m = methodStr.toLowerCase();
  if (m.includes('upi') || m.includes('phonepe') || m.includes('gpay')) return 'upi';
  if (m.includes('card')) return 'card';
  if (m.includes('bank') || m.includes('net')) return 'bank-transfer';
  if (m.includes('cash')) return 'cash';
  return 'online';
}

function formatPayment(p) {
  const doc = p.toObject ? p.toObject() : p;
  return {
    ...doc,
    courseTitle: doc.courseName || doc.course?.title || doc.course?.name || 'Academy Course',
    paymentMethod: doc.paymentMethodLabel || doc.paymentMethod,
    paidAt: doc.paymentDate || doc.createdAt,
  };
}

export async function getAllPayments({ studentId, statusFilter } = {}) {
  const conn = await dbConnect();
  if (!conn || !isDbConnected()) return [];

  const query = {};
  if (studentId) query.student = studentId;
  if (statusFilter && statusFilter !== 'All') {
    query.status = statusFilter === 'paid' ? 'completed' : statusFilter;
  }

  const list = await Payment.find(query)
    .populate('student', 'firstName lastName email')
    .populate('course', 'title name fee')
    .sort({ createdAt: -1 });

  return list.map(formatPayment);
}

export async function createPendingInvoice({ studentId, studentName, courseId, courseTitle, amount, enrollmentId }) {
  const conn = await dbConnect();
  if (!conn || !isDbConnected()) {
    throw new Error('Database connection unavailable');
  }

  const invoice = await Payment.create({
    student: studentId,
    studentName: studentName || 'Student',
    course: courseId || undefined,
    enrollment: enrollmentId || undefined,
    courseName: courseTitle || 'Academy Dance Course',
    amount: Number(amount) || 0,
    status: 'pending',
    paymentMethod: 'upi',
    paymentMethodLabel: 'Pending Payment',
    receiptNumber: `RCP-${Date.now().toString().slice(-6)}`,
  });

  const formatted = formatPayment(invoice);
  if (global.io) {
    if (formatted.studentId) {
      global.io.to(`user:${formatted.studentId}`).emit('payment_updated', formatted);
    }
    global.io.to('role:admin').emit('payment_updated', formatted);
  }
  return formatted;
}

export async function markPaymentPaid(idOrRecordId, details = {}) {
  const conn = await dbConnect();
  if (!conn || !isDbConnected()) {
    throw new Error('Database connection unavailable');
  }

  const txId = details.transactionId || `PAY_LIVE_${Date.now()}`;
  const methodLabel = details.paymentMethod || 'PhonePe UPI (8712134359@ybl)';
  const methodEnum = normalizeMethodEnum(methodLabel);
  const targetStatus = details.status === 'paid' ? 'completed' : (details.status || 'completed');

  let updated = null;
  if (idOrRecordId) {
    updated = await Payment.findByIdAndUpdate(
      idOrRecordId,
      {
        status: targetStatus,
        transactionId: txId,
        paymentMethod: methodEnum,
        paymentMethodLabel: methodLabel,
        paymentDate: new Date(),
      },
      { new: true }
    );
  }

  if (!updated && details.studentId) {
    updated = await Payment.create({
      student: details.studentId,
      studentName: details.studentName || 'Student',
      course: details.courseId || undefined,
      courseName: details.courseTitle || 'Academy Dance Course',
      amount: Number(details.amount) || 0,
      status: targetStatus,
      transactionId: txId,
      paymentMethod: methodEnum,
      paymentMethodLabel: methodLabel,
      receiptNumber: `RCP-${Date.now().toString().slice(-6)}`,
      paymentDate: new Date(),
    });
  }

  if (!updated) {
    throw new Error('Payment record not found');
  }

  const formatted = formatPayment(updated);
  if (global.io) {
    if (formatted.studentId) {
      global.io.to(`user:${formatted.studentId}`).emit('payment_updated', formatted);
    }
    global.io.to('role:admin').emit('payment_updated', formatted);
  }

  return formatted;
}
