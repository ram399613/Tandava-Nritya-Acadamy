'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpen, Users, Calendar, CheckCircle2, Clock,
  ArrowRight, Radio, Award, AlertCircle
} from 'lucide-react';
import Button from '@/components/Button';
import Loader from '@/components/Loader';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/utils';
import { getSocket } from '@/lib/socket';

export default function InstructorDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState([]);
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    async function loadData() {
      try {
        const [cRes, tRes] = await Promise.all([
          fetch('/api/courses'),
          fetch('/api/timetable')
        ]);
        const cData = await cRes.json();
        const tData = await tRes.json();
        if (cData.success) setCourses(cData.courses.slice(0, 3));
        if (tData.success) setSessions(tData.sessions.slice(0, 4));
      } catch (err) {
        console.error('Failed to load instructor dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {}
      <div style={{
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.1))',
        border: '1px solid rgba(255, 255, 255, 0.3)',
        borderRadius: '1rem',
        padding: '2rem',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{ maxWidth: '600px' }}>
          <span style={{
            padding: '0.25rem 0.75rem',
            background: 'rgba(255, 255, 255, 0.3)',
            borderRadius: '9999px',
            fontSize: '0.75rem',
            fontWeight: 700,
            color: '#D9D9D9',
            textTransform: 'uppercase',
            letterSpacing: '0.05em'
          }}>
            Faculty Choreographer Portal
          </span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'white', marginTop: '0.75rem', marginBottom: '0.5rem' }}>
            Welcome back, {user?.name || 'Instructor'}!
          </h1>
          <p style={{ color: '#D9D9D9', fontSize: '0.925rem', lineHeight: 1.6 }}>
            You have 2 studio classes scheduled today. Launch real-time roll call or review student progress notes.
          </p>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
            <Link href="/instructor/attendance">
              <Button variant="primary" icon={CheckCircle2}>
                Start Roll Call
              </Button>
            </Link>
            <Link href="/instructor/timetable">
              <Button variant="outline" icon={Calendar}>
                View My Teaching Schedule
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#C0C0C0' }}>
            <span style={{ fontSize: '0.875rem' }}>Assigned Courses</span>
            <BookOpen size={20} color="#FFFFFF" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'white', marginTop: '0.5rem' }}>3</div>
          <div style={{ fontSize: '0.75rem', color: '#FFFFFF', marginTop: '0.25rem' }}>Contemporary & Hip-Hop</div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#C0C0C0' }}>
            <span style={{ fontSize: '0.875rem' }}>Enrolled Dancers</span>
            <Users size={20} color="#FFFFFF" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'white', marginTop: '0.5rem' }}>48</div>
          <div style={{ fontSize: '0.75rem', color: '#FFFFFF', marginTop: '0.25rem' }}>94% average attendance</div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#C0C0C0' }}>
            <span style={{ fontSize: '0.875rem' }}>Sessions Today</span>
            <Clock size={20} color="#FFFFFF" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#FFFFFF', marginTop: '0.5rem' }}>{sessions.length}</div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>
            {sessions[0] ? `Next: ${sessions[0].startTime} (${sessions[0].studioRoom || 'Studio 1 (Main Hall)'})` : 'No sessions scheduled'}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#C0C0C0' }}>
            <span style={{ fontSize: '0.875rem' }}>Assigned Courses</span>
            <Award size={20} color="#C0C0C0" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#FFFFFF', marginTop: '0.5rem' }}>{courses.length}</div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>Active studio curriculum</div>
        </div>
      </div>

      {}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem' }}>
        {}
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'white' }}>Today&apos;s Class Schedule</h2>
            <Link href="/instructor/timetable" style={{ color: '#FFFFFF', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '0.25rem', textDecoration: 'none' }}>
              Full Week <ArrowRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {sessions.map((s, idx) => (
              <div
                key={s._id || idx}
                style={{
                  background: '#000000',
                  padding: '1rem',
                  borderRadius: '0.5rem',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, color: 'white', fontSize: '0.925rem' }}>
                    {s.course?.title || s.courseTitle || 'Hip-Hop Urban Choreography'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>
                    {s.studioRoom || 'Studio 1'} • {s.startTime} - {s.endTime}
                  </div>
                </div>
                <Link href={`/instructor/attendance`}>
                  <Button variant="primary" size="sm">
                    Roll Call
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>

        {}
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'white' }}>My Active Disciplines</h2>
            <Link href="/instructor/classes" style={{ color: '#FFFFFF', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '0.25rem', textDecoration: 'none' }}>
              View All <ArrowRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {courses.map((c, idx) => (
              <div
                key={c._id || idx}
                style={{
                  background: '#000000',
                  padding: '1rem',
                  borderRadius: '0.5rem',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <span style={{ fontSize: '0.6875rem', padding: '0.15rem 0.5rem', background: 'rgba(255, 255, 255, 0.2)', color: '#D9D9D9', borderRadius: '0.25rem' }}>
                    {c.category}
                  </span>
                  <div style={{ fontWeight: 600, color: 'white', marginTop: '0.375rem', fontSize: '0.925rem' }}>
                    {c.title}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#FFFFFF' }}>
                    {c.enrolledCount ?? 0} Dancers
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#C0C0C0' }}>
                    {c.level}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
