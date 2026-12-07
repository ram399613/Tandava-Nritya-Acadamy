'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  BookOpen, Calendar, Clock, CheckCircle2,
  CreditCard, ArrowRight, Radio, Bell
} from 'lucide-react';
import Button from '@/components/Button';
import Loader from '@/components/Loader';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/utils';
import { getSocket } from '@/lib/socket';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [enrollments, setEnrollments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [payments, setPayments] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [livePulse, setLivePulse] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [eRes, aRes, pRes, tRes, nRes] = await Promise.all([
        fetch('/api/enrollments'),
        fetch('/api/attendance'),
        fetch('/api/payments'),
        fetch('/api/timetable?myOnly=true'),
        fetch('/api/notifications'),
      ]);
      const [eData, aData, pData, tData, nData] = await Promise.all([
        eRes.json(),
        aRes.json(),
        pRes.json(),
        tRes.json(),
        nRes.json(),
      ]);
      if (eData.success) setEnrollments(eData.enrollments || []);
      if (aData.success) setAttendance(aData.attendance || []);
      if (pData.success) setPayments(pData.payments || []);
      if (tData.success) setTimetable(tData.sessions || []);
      if (nData.success) setNotifications((nData.notifications || []).slice(0, 4));
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();

    const socket = getSocket();
    if (socket) {
      const onAttendance = () => {
        setLivePulse(true);
        setTimeout(() => setLivePulse(false), 3500);
        loadData();
      };
      const onRefresh = () => loadData();
      const onNotice = (notice) => {
        setNotifications((prev) => [notice, ...prev.slice(0, 3)]);
      };

      socket.on('connect', onRefresh);
      socket.on('attendance_marked', onAttendance);
      socket.on('attendance_updated', onRefresh);
      socket.on('payment_updated', onRefresh);
      socket.on('timetable_updated', onRefresh);
      socket.on('enrollment_updated', onRefresh);
      socket.on('enrollment_created', onRefresh);
      socket.on('announcement_received', onNotice);

      return () => {
        socket.off('connect', onRefresh);
        socket.off('attendance_marked', onAttendance);
        socket.off('attendance_updated', onRefresh);
        socket.off('payment_updated', onRefresh);
        socket.off('timetable_updated', onRefresh);
        socket.off('enrollment_updated', onRefresh);
        socket.off('enrollment_created', onRefresh);
        socket.off('announcement_received', onNotice);
      };
    }
  }, [loadData]);

  if (loading) return <Loader text="Loading your dancer sanctuary..." />;

  const activeEnrollments = enrollments.filter((e) => e.status === 'approved' || e.status === 'pending');
  const presentCount = attendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attendanceRate = attendance.length > 0 ? Math.round((presentCount / attendance.length) * 100) : 0;

  const pendingPayments = payments.filter((p) => p.status === 'pending');
  const completedPayments = payments.filter((p) => p.status === 'completed' || p.status === 'paid');
  const tuitionStatus = pendingPayments.length > 0 ? 'PENDING' : completedPayments.length > 0 ? 'PAID' : 'NONE';
  const tuitionSub = pendingPayments.length > 0
    ? `${pendingPayments.length} pending invoice(s)`
    : completedPayments.length > 0
    ? 'All dues cleared'
    : 'No invoices yet';

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = dayNames[new Date().getDay()];
  const nextSession = timetable.find((s) => s.dayOfWeek === todayName) || timetable[0] || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.1))',
        border: '1px solid rgba(255, 255, 255, 0.3)',
        borderRadius: '1rem',
        padding: '2rem',
        position: 'relative',
      }}>
        <div style={{ maxWidth: '640px' }}>
          <span style={{
            padding: '0.25rem 0.75rem',
            background: 'rgba(255, 255, 255, 0.3)',
            borderRadius: '9999px',
            fontSize: '0.75rem',
            fontWeight: 700,
            color: '#D9D9D9',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}>
            Academy Dancer Portal
          </span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'white', marginTop: '0.75rem', marginBottom: '0.5rem' }}>
            Hello, {user?.name || `${user?.firstName || 'Dancer'}`}!
          </h1>
          <p style={{ color: '#D9D9D9', fontSize: '0.925rem', lineHeight: 1.6 }}>
            {nextSession
              ? `Next scheduled session: ${nextSession.courseTitle} on ${nextSession.dayOfWeek} (${nextSession.startTime} - ${nextSession.endTime}) in ${nextSession.studioRoom}.`
              : 'Browse the course catalog to enroll in your first choreography discipline and build your weekly studio schedule.'}
          </p>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
            <Link href="/student/timetable">
              <Button variant="primary" icon={Calendar}>
                View My Studio Timetable
              </Button>
            </Link>
            <Link href="/student/attendance">
              <Button variant="outline" icon={CheckCircle2}>
                My Attendance Log
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {livePulse && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.875rem 1.25rem',
          background: 'rgba(255, 255, 255, 0.2)',
          border: '1px solid #FFFFFF',
          borderRadius: '0.5rem',
          color: '#D9D9D9',
          fontSize: '0.875rem',
          fontWeight: 600,
        }}>
          <Radio size={16} className="animate-pulse" />
          <span>Live roll call recorded for your class session by your instructor!</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#C0C0C0' }}>
            <span style={{ fontSize: '0.875rem' }}>Active Enrollments</span>
            <BookOpen size={20} color="#FFFFFF" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'white', marginTop: '0.5rem' }}>
            {activeEnrollments.length} {activeEnrollments.length === 1 ? 'Course' : 'Courses'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#D9D9D9', marginTop: '0.25rem' }}>
            {activeEnrollments.length > 0 ? activeEnrollments.map((e) => e.course?.category).filter(Boolean).join(', ') || 'Enrolled' : 'No courses yet'}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#C0C0C0' }}>
            <span style={{ fontSize: '0.875rem' }}>Attendance Rate</span>
            <CheckCircle2 size={20} color="#FFFFFF" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#FFFFFF', marginTop: '0.5rem' }}>
            {attendance.length > 0 ? `${attendanceRate}%` : 'N/A'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>
            {attendance.length > 0 ? `${presentCount} of ${attendance.length} sessions` : 'No sessions logged yet'}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#C0C0C0' }}>
            <span style={{ fontSize: '0.875rem' }}>Next Studio Class</span>
            <Clock size={20} color="#FFFFFF" />
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#FFFFFF', marginTop: '0.5rem' }}>
            {nextSession ? `${nextSession.dayOfWeek} ${nextSession.startTime}` : 'None Scheduled'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>
            {nextSession ? nextSession.studioRoom : 'Enroll to join a batch'}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#C0C0C0' }}>
            <span style={{ fontSize: '0.875rem' }}>Tuition Status</span>
            <CreditCard size={20} color={tuitionStatus === 'PENDING' ? '#FFFFFF' : '#D9D9D9'} />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: tuitionStatus === 'PENDING' ? '#FFFFFF' : '#D9D9D9', marginTop: '0.5rem' }}>
            {tuitionStatus}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>
            {tuitionSub}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'white' }}>My Current Courses</h2>
            <Link href="/student/courses" style={{ color: '#FFFFFF', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '0.25rem', textDecoration: 'none' }}>
              Browse Catalog <ArrowRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {activeEnrollments.length === 0 ? (
              <div style={{ color: '#C0C0C0', fontSize: '0.85rem', padding: '1rem 0' }}>
                You have not enrolled in any courses yet.
              </div>
            ) : (
              activeEnrollments.map((en, idx) => (
                <div
                  key={en._id || idx}
                  style={{
                    background: '#000000',
                    padding: '1rem',
                    borderRadius: '0.5rem',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <span style={{ fontSize: '0.6875rem', padding: '0.15rem 0.5rem', background: 'rgba(255, 255, 255, 0.2)', color: '#D9D9D9', borderRadius: '0.25rem' }}>
                      {en.course?.category || 'Dance'}
                    </span>
                    <div style={{ fontWeight: 600, color: 'white', marginTop: '0.375rem', fontSize: '0.925rem' }}>
                      {en.courseTitle || en.course?.title}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>
                      {en.course?.studioRoom || en.course?.studio || 'Studio'} • {en.course?.scheduleTime || 'Scheduled'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#FFFFFF', background: 'rgba(255, 255, 255, 0.15)', padding: '0.25rem 0.5rem', borderRadius: '9999px', textTransform: 'capitalize' }}>
                      {en.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'white' }}>Academy Announcements</h2>
            <Bell size={16} color="#FFFFFF" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {notifications.length === 0 ? (
              <div style={{ color: '#C0C0C0', fontSize: '0.85rem', padding: '1rem 0' }}>
                No announcements at this time.
              </div>
            ) : (
              notifications.map((n, idx) => (
                <div
                  key={n._id || idx}
                  style={{
                    background: '#000000',
                    padding: '1rem',
                    borderRadius: '0.5rem',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    borderLeft: '3px solid #FFFFFF',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ fontWeight: 600, color: 'white', fontSize: '0.875rem' }}>{n.title}</div>
                    <span style={{ fontSize: '0.6875rem', color: '#C0C0C0' }}>{formatDate(n.createdAt)}</span>
                  </div>
                  <p style={{ color: '#D9D9D9', fontSize: '0.8125rem', marginTop: '0.375rem', lineHeight: 1.5 }}>
                    {n.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
