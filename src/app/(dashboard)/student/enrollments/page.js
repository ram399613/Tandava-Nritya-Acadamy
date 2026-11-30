'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileCheck, Clock, MapPin, User, CheckCircle,
  Calendar, ArrowRight
} from 'lucide-react';
import Button from '@/components/common/Button';
import Loader from '@/components/common/Loader';
import EmptyState from '@/components/common/EmptyState';
import { formatDate } from '@/lib/utils';
import { getSocket } from '@/lib/socket';

export default function StudentEnrollmentsPage() {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchMyEnrollments() {
      try {
        const res = await fetch('/api/enrollments');
        const data = await res.json();
        if (data.success) {
          setEnrollments(data.enrollments || []);
        }
      } catch (err) {
        console.error('Failed to load enrollments:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchMyEnrollments();

    const socket = getSocket();
    if (socket) {
      socket.on('enrollment_updated', fetchMyEnrollments);
      socket.on('enrollment_created', fetchMyEnrollments);
      socket.on('payment_updated', fetchMyEnrollments);
      return () => {
        socket.off('enrollment_updated', fetchMyEnrollments);
        socket.off('enrollment_created', fetchMyEnrollments);
        socket.off('payment_updated', fetchMyEnrollments);
      };
    }
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: 'white', marginBottom: '0.25rem' }}>
            My Enrolled Disciplines
          </h1>
          <p style={{ color: '#C0C0C0', fontSize: '0.875rem' }}>
            Track active dance curriculums, attendance eligibility, and syllabus milestones
          </p>
        </div>
        <Link href="/student/courses">
          <Button variant="primary">Browse More Courses</Button>
        </Link>
      </div>

      {loading ? (
        <Loader text="Loading your enrollments..." />
      ) : enrollments.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title="No Active Enrollments"
          message="You are not enrolled in any dance disciplines yet. Explore our catalog to register!"
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.5rem' }}>
          {enrollments.map((en, idx) => (
            <div
              key={en._id || idx}
              className="glass-panel"
              style={{
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{
                  padding: '0.2rem 0.625rem',
                  borderRadius: '0.25rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  background: 'rgba(255, 255, 255, 0.15)',
                  color: '#D9D9D9'
                }}>
                  {en.course?.category || en.category || 'Hip-Hop'}
                </span>
                  <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: en.status === 'rejected' || en.status === 'dropped' ? '#D9D9D9' : '#D9D9D9',
                    background: en.status === 'rejected' || en.status === 'dropped' ? 'rgba(255, 255, 255, 0.15)' : 'rgba(255, 255, 255, 0.15)',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '9999px',
                    textTransform: 'capitalize',
                  }}>
                    <CheckCircle size={12} /> {en.status || 'approved'}
                  </span>
                </div>

                <div>
                  <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'white', marginBottom: '0.25rem' }}>
                    {en.course?.title || en.courseTitle || 'Course'}
                  </h3>
                  <div style={{ fontSize: '0.75rem', color: '#C0C0C0' }}>
                    Enrolled on {formatDate(en.createdAt || en.enrollmentDate)} • Payment: <strong style={{ color: en.paymentStatus === 'completed' ? '#D9D9D9' : '#FFFFFF', textTransform: 'uppercase' }}>{en.paymentStatus || 'pending'}</strong>
                  </div>
                </div>

                <div style={{
                  background: '#000000',
                  padding: '0.875rem',
                  borderRadius: '0.5rem',
                  border: '1px solid rgba(255,255,255,0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  fontSize: '0.8125rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#D9D9D9' }}>
                    <MapPin size={14} color="#C0C0C0" />
                    <span>{en.course?.studioRoom || en.course?.studio || 'Studio 1 (Grand Hall)'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#D9D9D9' }}>
                  <Clock size={14} color="#FFFFFF" />
                  <span>Mon, Wed, Fri (6:00 PM - 7:30 PM)</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: 'auto', paddingTop: '0.5rem' }}>
                <Link href="/student/timetable" style={{ flex: 1, textDecoration: 'none' }}>
                  <Button variant="outline" size="sm" icon={Calendar} style={{ width: '100%' }}>
                    Timetable
                  </Button>
                </Link>
                <Link href="/student/attendance" style={{ flex: 1, textDecoration: 'none' }}>
                  <Button variant="primary" size="sm" style={{ width: '100%' }}>
                    Attendance
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
