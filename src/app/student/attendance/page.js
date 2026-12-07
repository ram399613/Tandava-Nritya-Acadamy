'use client';

import { useState, useEffect, useCallback } from 'react';
import { UserCheck, CheckCircle2, XCircle, Clock, Radio, Award } from 'lucide-react';
import Loader from '@/components/Loader';
import EmptyState from '@/components/EmptyState';
import { formatDate, formatIstTime } from '@/lib/utils';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/context/AuthContext';

export default function StudentAttendancePage() {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [liveStatus, setLiveStatus] = useState('Connecting...');

  const fetchAttendance = useCallback(async () => {
    try {
      setErrorMsg('');
      const res = await fetch('/api/attendance?recordType=student', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to load attendance');
      }
      setAttendance(Array.isArray(data.attendance || data.data) ? (data.attendance || data.data) : []);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load attendance');
      setAttendance([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAttendance();

    const socket = getSocket();
    if (!socket) return;

    setLiveStatus(socket.connected ? 'Live Sync Connected' : 'Connecting...');

    const onConnect = () => {
      setLiveStatus('Live Sync Connected');
      fetchAttendance();
    };
    const onDisconnect = () => setLiveStatus('Reconnecting...');

    const onAttendanceEvent = (record) => {
      if (!record || record.recordType === 'instructor') return;
      if (user?._id && record.studentId && record.studentId !== user._id) return;

      setLiveStatus('Live Update Received');
      setTimeout(() => setLiveStatus('Live Sync Connected'), 3000);

      setAttendance((prev) => {
        const idx = prev.findIndex(
          (item) =>
            (item._id && record._id && item._id === record._id) ||
            (item.courseName === record.courseName && item.dateKey === record.dateKey)
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], ...record };
          return next;
        }
        return [record, ...prev];
      });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('attendance_marked', onAttendanceEvent);
    socket.on('attendance_updated', onAttendanceEvent);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('attendance_marked', onAttendanceEvent);
      socket.off('attendance_updated', onAttendanceEvent);
    };
  }, [fetchAttendance, user?._id]);

  const presentCount = attendance.filter((a) => a?.status === 'present').length;
  const lateCount = attendance.filter((a) => a?.status === 'late').length;
  const totalCount = attendance.length;
  const rate = totalCount > 0 ? Math.round(((presentCount + lateCount) / totalCount) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.25rem' }}>
            My Studio Attendance Log
          </h1>
          <p style={{ color: '#C0C0C0', fontSize: '0.875rem' }}>
            Live record of attendance sessions, certification eligibility, and punctuality (IST)
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 1rem',
            borderRadius: '9999px',
            background: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.25)',
            color: '#D9D9D9',
            fontSize: '0.8125rem',
            fontWeight: 600,
          }}
        >
          <Radio size={14} />
          <span>{liveStatus}</span>
        </div>
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1rem', borderRadius: '8px', background: '#1A1A1A', border: '1px solid #C0C0C0', color: '#FFFFFF', fontSize: '0.85rem' }}>
          {errorMsg}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Attendance Percentage</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#FFFFFF', marginTop: '0.25rem' }}>{rate}%</div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>
            {totalCount === 0 ? 'No records yet' : rate >= 75 ? 'Meets 75% certification minimum' : 'Below 75% minimum threshold'}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Sessions Attended</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#FFFFFF', marginTop: '0.25rem' }}>{presentCount + lateCount}</div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>
            Total marked: {totalCount} (Late: {lateCount})
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Certification Eligibility</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Award size={20} color="#FFFFFF" /> {totalCount === 0 ? 'Pending' : rate >= 75 ? 'Eligible' : 'Needs Improvement'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>Live attendance ledger</div>
        </div>
      </div>

      {loading ? (
        <Loader text="Loading your attendance history..." />
      ) : attendance.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No records yet"
          message="No attendance sessions have been recorded for your account yet."
        />
      ) : (
        <div className="glass-panel" style={{ overflowX: 'auto', borderRadius: '0.75rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.08)', background: 'rgba(255, 255, 255, 0.02)' }}>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Class Discipline</th>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Date (IST)</th>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Recorded Time (IST)</th>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Marked By</th>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {attendance.map((a, idx) => (
                <tr key={a._id || idx} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <td style={{ padding: '1rem', fontWeight: 600, color: '#FFFFFF' }}>
                    {a.courseName || a.course?.title || 'Studio Class'}
                  </td>
                  <td style={{ padding: '1rem', color: '#D9D9D9' }}>
                    {formatDate(a.date || a.createdAt)}
                  </td>
                  <td style={{ padding: '1rem', color: '#C0C0C0' }}>
                    {a.timeLabel || formatIstTime(a.date || a.createdAt)}
                  </td>
                  <td style={{ padding: '1rem', color: '#C0C0C0' }}>
                    {a.markedBy || 'Instructor'}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        padding: '0.25rem 0.65rem',
                        borderRadius: '9999px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        background: a.status === 'present' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.14)',
                        color: a.status === 'present' ? '#000000' : '#FFFFFF',
                        border: '1px solid rgba(255, 255, 255, 0.25)',
                      }}
                    >
                      {a.status === 'present' && <CheckCircle2 size={12} />}
                      {a.status === 'late' && <Clock size={12} />}
                      {a.status === 'absent' && <XCircle size={12} />}
                      {a.status?.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
