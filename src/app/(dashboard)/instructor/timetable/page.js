'use client';

import { useState, useEffect } from 'react';
import {
  Calendar, Clock, MapPin, BookOpen, User
} from 'lucide-react';
import Loader from '@/components/common/Loader';
import EmptyState from '@/components/common/EmptyState';
import { DAYS_OF_WEEK } from '@/lib/utils';

export default function InstructorTimetablePage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState('All');

  useEffect(() => {
    async function fetchSchedule() {
      try {
        const res = await fetch('/api/timetable');
        const data = await res.json();
        if (data && data.success && Array.isArray(data.sessions || data.data)) {
          setSessions(data.sessions || data.data);
        } else {
          setSessions([]);
        }
      } catch (err) {
        console.error('Failed to load timetable:', err);
        setSessions([]);
      } finally {
        setLoading(false);
      }
    }
    fetchSchedule();
  }, []);

  const filtered = (sessions || []).filter(s => s && (selectedDay === 'All' || s.dayOfWeek === selectedDay));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {}
      <div>
        <div className="crazy-badge" style={{ marginBottom: '0.5rem', display: 'inline-flex' }}>
          <span>🗓️</span> Studio Faculty Roster
        </div>
        <h1 className="nextjs-heading" style={{ fontSize: '2.1rem', marginBottom: '0.25rem' }}>
          My Weekly Teaching Schedule
        </h1>
        <p style={{ color: '#D9D9D9', fontSize: '0.875rem' }}>
          Personalized timetable for studio assignments, rehearsal blocks, and technique workshops
        </p>
      </div>

      {}
      <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
        <button
          onClick={() => setSelectedDay('All')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '9999px',
            fontSize: '0.875rem',
            fontWeight: 600,
            border: 'none',
            cursor: 'pointer',
            background: selectedDay === 'All' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.05)',
            color: selectedDay === 'All' ? 'white' : '#C0C0C0'
          }}
        >
          All Days
        </button>
        {DAYS_OF_WEEK.map(day => {
          const name = typeof day === 'object' ? (day.label || day.value) : day;
          return (
            <button
              key={name}
              onClick={() => setSelectedDay(name)}
              style={{
                padding: '0.5rem 1rem',
                borderRadius: '9999px',
                fontSize: '0.875rem',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                background: selectedDay === name ? '#FFFFFF' : 'rgba(255, 255, 255, 0.05)',
                color: selectedDay === name ? 'white' : '#C0C0C0'
              }}
            >
              {name}
            </button>
          );
        })}
      </div>

      {}
      {loading ? (
        <Loader text="Loading your schedule..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No Classes Scheduled"
          message={`You have no classes scheduled for ${selectedDay === 'All' ? 'this week' : selectedDay}.`}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {filtered.map((s, idx) => (
            <div
              key={s._id || idx}
              className="glass-panel"
              style={{
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.875rem',
                borderLeft: '4px solid #FFFFFF'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{
                  padding: '0.2rem 0.5rem',
                  borderRadius: '0.25rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  background: 'rgba(255, 255, 255, 0.15)',
                  color: '#D9D9D9'
                }}>
                  {s.dayOfWeek}
                </span>
                <span style={{ fontSize: '0.8125rem', color: '#D9D9D9', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Clock size={13} /> {s.startTime} - {s.endTime}
                </span>
              </div>

              <div>
                <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'white' }}>
                  {s.course?.title || s.courseTitle || 'Hip-Hop Urban Choreography'}
                </h3>
              </div>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 0.75rem',
                background: '#000000',
                borderRadius: '0.375rem',
                fontSize: '0.75rem',
                color: '#D9D9D9'
              }}>
                <MapPin size={14} color="#C0C0C0" />
                <span>{s.studioRoom || 'Studio 1 (Main Hall)'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
