'use client';

import { useState, useEffect, useCallback } from 'react';
import { UserCheck, CheckCircle2, XCircle, Clock, Radio, Award, AlertTriangle, QrCode, Calendar, FileText } from 'lucide-react';
import Button from '@/components/Button';
import Loader from '@/components/Loader';
import EmptyState from '@/components/EmptyState';
import { formatDate, formatIstTime, getIstDateKey } from '@/lib/utils';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/context/AuthContext';

export default function StudentAttendancePage() {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [liveStatus, setLiveStatus] = useState('Disconnected');

  const [qrCode, setQrCode] = useState('');
  const [qrLoading, setQrLoading] = useState(false);

  const [leaveCourseId, setLeaveCourseId] = useState('');
  const [leaveDate, setLeaveDate] = useState(getIstDateKey());
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveLoading, setLeaveLoading] = useState(false);

  const fetchAttendance = useCallback(async () => {
    try {
      setErrorMsg('');
      const [attRes, featRes, enrRes] = await Promise.all([
        fetch('/api/attendance?recordType=student', { cache: 'no-store' }),
        fetch('/api/academy-features?type=all', { cache: 'no-store' }),
        fetch('/api/enrollments', { cache: 'no-store' }),
      ]);
      const [data, feat, enr] = await Promise.all([attRes.json(), featRes.json(), enrRes.json()]);
      if (!attRes.ok || !data.success) throw new Error(data.message || 'Failed to load attendance');
      setAttendance(Array.isArray(data.attendance) ? data.attendance : []);
      if (feat?.success) {
        setLeaves(feat.leaves || []);
        setNotes(feat.notes || []);
      }
      if (enr?.success && Array.isArray(enr.enrollments)) {
        setEnrollments(enr.enrollments);
        if (enr.enrollments.length > 0 && !leaveCourseId) {
          setLeaveCourseId(enr.enrollments[0].course?._id || enr.enrollments[0].course || '');
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load attendance');
    } finally {
      setLoading(false);
    }
  }, [leaveCourseId]);

  useEffect(() => {
    fetchAttendance();
    const socket = getSocket();
    if (!socket) return;

    setLiveStatus(socket.connected ? 'Connected' : 'Disconnected');
    const onConnect = () => { setLiveStatus('Connected'); fetchAttendance(); };
    const onDisconnect = () => setLiveStatus('Disconnected');
    const onAttendanceEvent = (record) => {
      if (!record || record.recordType === 'instructor') return;
      if (user?._id && record.studentId && record.studentId !== user._id) return;
      setAttendance((prev) => {
        const idx = prev.findIndex((item) => (item._id && record._id && item._id === record._id) || (item.courseName === record.courseName && item.dateKey === record.dateKey));
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], ...record };
          return next;
        }
        return [record, ...prev];
      });
    };
    const onLeave = () => fetchAttendance();
    const onNote = (n) => setNotes((p) => [n, ...p]);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('attendance_marked', onAttendanceEvent);
    socket.on('attendance_updated', onAttendanceEvent);
    socket.on('leave_updated', onLeave);
    socket.on('progress_note_added', onNote);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('attendance_marked', onAttendanceEvent);
      socket.off('attendance_updated', onAttendanceEvent);
      socket.off('leave_updated', onLeave);
      socket.off('progress_note_added', onNote);
    };
  }, [fetchAttendance, user?._id]);

  const handleQrCheckIn = async (e) => {
    e.preventDefault();
    if (!qrCode.trim()) return;
    setQrLoading(true);
    setErrorMsg('');
    setActionMsg('');
    try {
      const res = await fetch('/api/academy-features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'qr_checkin', code: qrCode.trim() }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message || 'Check-in failed');
      setQrCode('');
      setActionMsg(d.message);
      fetchAttendance();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setQrLoading(false);
    }
  };

  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    if (!leaveCourseId || !leaveReason.trim()) return;
    setLeaveLoading(true);
    setErrorMsg('');
    setActionMsg('');
    try {
      const res = await fetch('/api/academy-features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit_leave', courseId: leaveCourseId, dateKey: leaveDate, reason: leaveReason.trim() }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message || 'Leave request failed');
      setLeaveReason('');
      setActionMsg(d.message);
      fetchAttendance();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLeaveLoading(false);
    }
  };

  const presentCount = attendance.filter((a) => a?.status === 'present').length;
  const lateCount = attendance.filter((a) => a?.status === 'late').length;
  const totalCount = attendance.length;
  const rate = totalCount > 0 ? Math.round(((presentCount + lateCount) / totalCount) * 100) : 0;

  // Current IST Month Calendar Grid
  const todayKey = getIstDateKey();
  const [yr, mo] = todayKey.split('-').map(Number);
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const statusByDay = new Map();
  attendance.forEach((a) => {
    const dk = a.dateKey || getIstDateKey(a.date || a.createdAt);
    if (dk.startsWith(`${yr}-${String(mo).padStart(2, '0')}`)) {
      statusByDay.set(Number(dk.slice(8, 10)), a.status);
    }
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.25rem' }}>My Studio Attendance Log</h1>
          <p style={{ color: '#C0C0C0', fontSize: '0.875rem' }}>Live attendance, monthly calendar, QR check-in, leave requests, and progress notes (IST)</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', borderRadius: '9999px', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.25)', color: '#D9D9D9', fontSize: '0.8125rem', fontWeight: 600 }}>
          <Radio size={14} />
          <span>{liveStatus}</span>
        </div>
      </div>

      {totalCount > 0 && rate < 75 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.9rem 1.15rem', borderRadius: '8px', background: '#1A1A1A', border: '1px solid #FFFFFF', color: '#FFFFFF', fontSize: '0.85rem' }}>
          <AlertTriangle size={18} />
          <span><strong>Low Attendance Alert:</strong> Your current attendance rate ({rate}%) is below the 75% certification requirement.</span>
        </div>
      )}

      {actionMsg && <div style={{ padding: '0.85rem 1rem', borderRadius: '8px', background: 'rgba(255,255,255,0.12)', border: '1px solid #FFFFFF', color: '#FFFFFF', fontSize: '0.85rem' }}>{actionMsg}</div>}
      {errorMsg && <div style={{ padding: '0.85rem 1rem', borderRadius: '8px', background: '#1A1A1A', border: '1px solid #C0C0C0', color: '#FFFFFF', fontSize: '0.85rem' }}>{errorMsg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Attendance Percentage</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#FFFFFF', marginTop: '0.25rem' }}>{rate}%</div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>{totalCount === 0 ? 'No records yet' : 'Late counts as present'}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Sessions Attended</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#FFFFFF', marginTop: '0.25rem' }}>{presentCount + lateCount}</div>
          <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.25rem' }}>Total marked: {totalCount} (Late: {lateCount})</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Certification Eligibility</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Award size={20} /> {totalCount === 0 ? 'Pending' : rate >= 75 ? 'Eligible' : 'Needs Improvement'}
          </div>
        </div>
      </div>

      {/* Attendance Calendar + QR Check-In */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem', color: '#FFFFFF', fontWeight: 700 }}>
            <Calendar size={16} /> Monthly Attendance Calendar ({yr}-{String(mo).padStart(2, '0')})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.4rem' }}>
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
              const st = statusByDay.get(d);
              return (
                <div key={d} style={{ padding: '0.45rem 0.25rem', borderRadius: '6px', textAlign: 'center', fontSize: '0.75rem', background: st === 'present' ? '#FFFFFF' : st ? '#1A1A1A' : 'rgba(255,255,255,0.04)', color: st === 'present' ? '#000000' : '#D9D9D9', border: '1px solid rgba(255,255,255,0.12)', fontWeight: st ? 700 : 400 }}>
                  <div>{d}</div>
                  <div style={{ fontSize: '0.62rem' }}>{st ? st[0].toUpperCase() : '—'}</div>
                </div>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleQrCheckIn} className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#FFFFFF', fontWeight: 700 }}>
            <QrCode size={16} /> QR / Code Class Check-In
          </div>
          <p style={{ fontSize: '0.8rem', color: '#C0C0C0' }}>Enter the expiring check-in code shared by your instructor during class.</p>
          <input type="text" placeholder="Paste check-in code..." value={qrCode} onChange={(e) => setQrCode(e.target.value)} />
          <Button type="submit" variant="primary" size="sm" loading={qrLoading}>Check In Present</Button>
        </form>
      </div>

      {/* Attendance Table */}
      {loading ? (
        <Loader text="Loading your attendance history..." />
      ) : attendance.length === 0 ? (
        <EmptyState icon={UserCheck} title="No records yet" message="No attendance sessions have been recorded for your account yet." />
      ) : (
        <div className="glass-panel" style={{ overflowX: 'auto', borderRadius: '0.75rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.08)', background: 'rgba(255, 255, 255, 0.02)' }}>
                <th style={{ padding: '1rem', color: '#C0C0C0' }}>Class Discipline</th>
                <th style={{ padding: '1rem', color: '#C0C0C0' }}>Date (IST)</th>
                <th style={{ padding: '1rem', color: '#C0C0C0' }}>Time (IST)</th>
                <th style={{ padding: '1rem', color: '#C0C0C0' }}>Marked By</th>
                <th style={{ padding: '1rem', color: '#C0C0C0' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {attendance.map((a, idx) => (
                <tr key={a._id || idx} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <td style={{ padding: '1rem', fontWeight: 600, color: '#FFFFFF' }}>{a.courseName || 'Studio Class'}</td>
                  <td style={{ padding: '1rem', color: '#D9D9D9' }}>{formatDate(a.date || a.createdAt)}</td>
                  <td style={{ padding: '1rem', color: '#C0C0C0' }}>{a.timeLabel || formatIstTime(a.date || a.createdAt)}</td>
                  <td style={{ padding: '1rem', color: '#C0C0C0' }}>{a.markedBy || 'Instructor'}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.25rem 0.65rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, background: a.status === 'present' ? '#FFFFFF' : 'rgba(255,255,255,0.14)', color: a.status === 'present' ? '#000000' : '#FFFFFF', border: '1px solid rgba(255,255,255,0.25)' }}>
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

      {/* Leave Requests & Instructor Progress Notes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
        <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, color: '#FFFFFF' }}>Request Leave</h2>
          <form onSubmit={handleLeaveSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <select value={leaveCourseId} onChange={(e) => setLeaveCourseId(e.target.value)}>
              {enrollments.length === 0 ? <option value="">No enrolled courses</option> : enrollments.map((en) => (
                <option key={en._id} value={en.course?._id || en.course}>{en.courseTitle || en.course?.title}</option>
              ))}
            </select>
            <input type="date" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} />
            <input type="text" placeholder="Reason for leave..." value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} />
            <Button type="submit" variant="secondary" size="sm" loading={leaveLoading} disabled={enrollments.length === 0}>Submit Leave Request</Button>
          </form>
          {leaves.length === 0 ? <div style={{ fontSize: '0.8rem', color: '#C0C0C0' }}>No leave requests yet.</div> : leaves.slice(0, 5).map((l) => (
            <div key={l._id} style={{ padding: '0.6rem', background: '#0A0A0A', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem' }}>
              <div style={{ color: '#FFFFFF', fontWeight: 600 }}>{l.courseName} ({l.dateKey}) — {l.status.toUpperCase()}</div>
              <div style={{ color: '#C0C0C0' }}>{l.reason}</div>
            </div>
          ))}
        </div>

        <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#FFFFFF', fontWeight: 700 }}>
            <FileText size={16} /> Instructor Progress Notes
          </div>
          {notes.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: '#C0C0C0' }}>No progress notes yet.</div>
          ) : notes.map((n) => (
            <div key={n._id} style={{ padding: '0.75rem', background: '#0A0A0A', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.82rem' }}>
              <div style={{ color: '#FFFFFF', fontWeight: 700 }}>{n.courseName} — {n.milestone}</div>
              <div style={{ color: '#D9D9D9', marginTop: '0.25rem' }}>{n.note}</div>
              <div style={{ color: '#C0C0C0', fontSize: '0.72rem', marginTop: '0.35rem' }}>By {n.instructorName} · {formatDate(n.createdAt)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
