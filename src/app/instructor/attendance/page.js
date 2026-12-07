'use client';

import { useState, useEffect, useCallback } from 'react';
import { Check, X, Clock, Send, Radio, CheckCircle2, AlertCircle, UserCheck, QrCode, FileText } from 'lucide-react';
import Button from '@/components/Button';
import Loader from '@/components/Loader';
import EmptyState from '@/components/EmptyState';
import { getSocket } from '@/lib/socket';
import { getInitials, getIstDateKey, formatDate, formatIstTime } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';

export default function InstructorAttendancePage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedDate, setSelectedDate] = useState(getIstDateKey());
  const [enrolledStudents, setEnrolledStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [myAttendance, setMyAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [qrToken, setQrToken] = useState(null);
  const [noteStudentId, setNoteStudentId] = useState('');
  const [noteMilestone, setNoteMilestone] = useState('');
  const [noteText, setNoteText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [liveStatus, setLiveStatus] = useState('Connecting...');

  const loadAssignedCourses = useCallback(async () => {
    if (!user?._id) return;
    try {
      const [cRes, myRes] = await Promise.all([
        fetch('/api/courses', { cache: 'no-store' }),
        fetch('/api/attendance?recordType=instructor', { cache: 'no-store' }),
      ]);
      const cData = await cRes.json();
      const myData = await myRes.json();

      if (myData?.success && Array.isArray(myData.attendance)) {
        setMyAttendance(myData.attendance);
      }

      if (cData?.success && Array.isArray(cData.courses)) {
        const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim().toLowerCase();
        const mine = cData.courses.filter((c) => {
          const instId = c.instructor?._id || c.instructor;
          const instName = (c.instructorName || '').toLowerCase();
          return (instId && instId === user._id) || (fullName && instName === fullName);
        });
        setCourses(mine);
        if (mine.length > 0 && !selectedCourse) {
          setSelectedCourse(mine[0]._id);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load assigned classes');
    } finally {
      setLoading(false);
    }
  }, [user, selectedCourse]);

  const loadClassRosterAndAttendance = useCallback(async () => {
    if (!selectedCourse) {
      setEnrolledStudents([]);
      return;
    }
    setLoadingRoster(true);
    setErrorMsg('');
    try {
      const [enrRes, attRes, featRes] = await Promise.all([
        fetch('/api/enrollments', { cache: 'no-store' }),
        fetch(`/api/attendance?recordType=student&courseId=${selectedCourse}&date=${selectedDate}`, { cache: 'no-store' }),
        fetch('/api/academy-features?type=leave', { cache: 'no-store' }),
      ]);
      const enrData = await enrRes.json();
      const attData = await attRes.json();
      const featData = await featRes.json();
      if (featData?.success) setLeaves(featData.leaves || []);

      const stuMap = new Map();
      if (enrData?.success && Array.isArray(enrData.enrollments)) {
        enrData.enrollments.forEach((e) => {
          const cid = e.course?._id || e.course;
          if (cid === selectedCourse && e.student && e.status !== 'rejected') {
            const sid = e.student._id || e.student;
            if (!stuMap.has(sid)) {
              stuMap.set(sid, {
                _id: sid,
                name: e.studentName || `${e.student.firstName || ''} ${e.student.lastName || ''}`.trim() || 'Student',
                email: e.student.email || '',
              });
            }
          }
        });
      }

      const roster = Array.from(stuMap.values());
      setEnrolledStudents(roster);

      const initialMap = {};
      roster.forEach((s) => {
        initialMap[s._id] = 'present';
      });
      if (attData?.success && Array.isArray(attData.attendance)) {
        attData.attendance.forEach((a) => {
          if (a.studentId) {
            initialMap[a.studentId] = a.status;
          }
        });
      }
      setAttendanceMap(initialMap);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load class roster');
    } finally {
      setLoadingRoster(false);
    }
  }, [selectedCourse, selectedDate]);

  useEffect(() => {
    loadAssignedCourses();
  }, [loadAssignedCourses]);

  useEffect(() => {
    loadClassRosterAndAttendance();
  }, [loadClassRosterAndAttendance]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    setLiveStatus(socket.connected ? 'Connected' : 'Disconnected');

    const onConnect = () => {
      setLiveStatus('Connected');
      loadClassRosterAndAttendance();
      loadAssignedCourses();
    };
    const onDisconnect = () => setLiveStatus('Disconnected');

    const onStudentAttendance = (rec) => {
      if (!rec || rec.recordType === 'instructor') return;
      if (rec.courseId === selectedCourse && rec.dateKey === selectedDate && rec.studentId) {
        setAttendanceMap((prev) => ({ ...prev, [rec.studentId]: rec.status }));
      }
    };

    const onInstructorAttendance = (rec) => {
      if (!rec || rec.recordType !== 'instructor') return;
      if (user?._id && rec.instructorId && rec.instructorId !== user._id) return;
      setMyAttendance((prev) => {
        const idx = prev.findIndex((x) => x._id === rec._id || x.dateKey === rec.dateKey);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], ...rec };
          return next;
        }
        return [rec, ...prev];
      });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('attendance_marked', onStudentAttendance);
    socket.on('instructor_attendance_marked', onInstructorAttendance);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('attendance_marked', onStudentAttendance);
      socket.off('instructor_attendance_marked', onInstructorAttendance);
    };
  }, [selectedCourse, selectedDate, user?._id, loadClassRosterAndAttendance, loadAssignedCourses]);

  const handleStatusChange = (studentId, status) => {
    setAttendanceMap((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleMarkAll = (status) => {
    const updated = {};
    enrolledStudents.forEach((s) => {
      updated[s._id] = status;
    });
    setAttendanceMap(updated);
  };

  const handleSubmit = async () => {
    if (!selectedCourse || enrolledStudents.length === 0) return;
    setSubmitting(true);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const records = enrolledStudents.map((s) => ({
        studentId: s._id,
        studentName: s.name,
        status: attendanceMap[s._id] || 'present',
      }));

      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordType: 'student',
          courseId: selectedCourse,
          date: selectedDate,
          records,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save attendance');
      }
      setSuccessMsg(data.message || 'Attendance saved to MongoDB and broadcasted live.');
      setTimeout(() => setSuccessMsg(''), 5000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit roll call');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateQr = async () => {
    if (!selectedCourse) return;
    setErrorMsg('');
    try {
      const res = await fetch('/api/academy-features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_qr', courseId: selectedCourse }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message || 'QR generation failed');
      setQrToken(d);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleReviewLeave = async (leaveId, decision) => {
    try {
      const res = await fetch('/api/academy-features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'review_leave', leaveId, decision }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message);
      setSuccessMsg(d.message);
      loadClassRosterAndAttendance();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    const sid = noteStudentId || enrolledStudents[0]?._id;
    const stu = enrolledStudents.find((s) => s._id === sid);
    if (!sid || !selectedCourse || !noteText.trim()) return;
    try {
      const res = await fetch('/api/academy-features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_note', studentId: sid, studentName: stu?.name, courseId: selectedCourse, milestone: noteMilestone || 'Technique Update', note: noteText.trim() }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message);
      setNoteText('');
      setNoteMilestone('');
      setSuccessMsg('Progress note saved.');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const myPresent = myAttendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const myRate = myAttendance.length > 0 ? Math.round((myPresent / myAttendance.length) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.25rem' }}>
            Class Roll Call &amp; Faculty Attendance
          </h1>
          <p style={{ color: '#C0C0C0', fontSize: '0.875rem' }}>
            Mark attendance for your assigned classes ({selectedDate} IST)
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', borderRadius: '9999px', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.25)', color: '#D9D9D9', fontSize: '0.8125rem', fontWeight: 600 }}>
          <Radio size={14} />
          <span>{liveStatus}</span>
        </div>
      </div>

      {successMsg && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.9rem 1.15rem', background: 'rgba(255, 255, 255, 0.14)', border: '1px solid #FFFFFF', borderRadius: '0.5rem', color: '#FFFFFF', fontSize: '0.875rem' }}>
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.9rem 1.15rem', background: '#1A1A1A', border: '1px solid #C0C0C0', borderRadius: '0.5rem', color: '#FFFFFF', fontSize: '0.875rem' }}>
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            style={{ minWidth: '240px', maxWidth: '340px' }}
          >
            {courses.length === 0 ? (
              <option value="">No assigned courses</option>
            ) : (
              courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title} ({c.studioRoom || 'Studio 1'})
                </option>
              ))
            )}
          </select>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{ width: '170px' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button variant="secondary" size="sm" onClick={() => handleMarkAll('present')} disabled={enrolledStudents.length === 0}>
            Mark All Present
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleMarkAll('absent')} disabled={enrolledStudents.length === 0}>
            Mark All Absent
          </Button>
        </div>
      </div>

      {loading || loadingRoster ? (
        <Loader text="Loading assigned class roster..." />
      ) : courses.length === 0 ? (
        <EmptyState icon={UserCheck} title="No assigned classes" message="No courses are currently assigned to your instructor account." />
      ) : enrolledStudents.length === 0 ? (
        <EmptyState icon={UserCheck} title="No records yet" message="No students are enrolled in this course yet." />
      ) : (
        <>
          <div className="glass-panel" style={{ overflowX: 'auto', borderRadius: '0.75rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.08)', background: 'rgba(255, 255, 255, 0.02)' }}>
                  <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Student</th>
                  <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600, textAlign: 'center' }}>Attendance Status</th>
                </tr>
              </thead>
              <tbody>
                {enrolledStudents.map((s) => {
                  const currentStatus = attendanceMap[s._id] || 'present';
                  return (
                    <tr key={s._id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#1A1A1A', border: '1px solid rgba(255,255,255,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#FFFFFF', fontSize: '0.8125rem' }}>
                            {getInitials(s.name)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: '#FFFFFF' }}>{s.name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#C0C0C0' }}>{s.email}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '1rem', textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', gap: '0.4rem', background: '#000000', padding: '0.25rem', borderRadius: '0.5rem', border: '1px solid rgba(255,255,255,0.12)' }}>
                          {[
                            { key: 'present', label: 'Present', Icon: Check },
                            { key: 'late', label: 'Late', Icon: Clock },
                            { key: 'absent', label: 'Absent', Icon: X },
                          ].map(({ key, label, Icon }) => {
                            const active = currentStatus === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => handleStatusChange(s._id, key)}
                                style={{
                                  padding: '0.4rem 0.85rem',
                                  borderRadius: '0.375rem',
                                  border: 'none',
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  background: active ? '#FFFFFF' : 'transparent',
                                  color: active ? '#000000' : '#C0C0C0',
                                }}
                              >
                                <Icon size={14} /> {label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="primary" size="lg" icon={Send} loading={submitting} onClick={handleSubmit}>
              Save &amp; Broadcast Attendance
            </Button>
          </div>
        </>
      )}

      {/* QR Check-In, Leave Approvals & Progress Notes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
        <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#FFFFFF', fontWeight: 700 }}>
            <QrCode size={16} /> Expiring QR Check-In Code (5 min)
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={handleGenerateQr} disabled={!selectedCourse}>Generate Check-In Code</Button>
          {qrToken && (
            <div style={{ padding: '0.75rem', background: '#0A0A0A', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.2)', fontSize: '0.75rem', wordBreak: 'break-all', color: '#FFFFFF' }}>
              <div><strong>Course:</strong> {qrToken.courseName} ({qrToken.dateKey})</div>
              <div style={{ marginTop: '0.35rem', color: '#D9D9D9' }}>{qrToken.code}</div>
            </div>
          )}
        </div>

        <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ color: '#FFFFFF', fontWeight: 700 }}>Student Leave Requests</div>
          {leaves.length === 0 ? <div style={{ fontSize: '0.82rem', color: '#C0C0C0' }}>No leave requests yet.</div> : leaves.slice(0, 6).map((l) => (
            <div key={l._id} style={{ padding: '0.65rem', background: '#0A0A0A', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ color: '#FFFFFF', fontWeight: 600 }}>{l.studentName} · {l.dateKey} ({l.status})</div>
                <div style={{ color: '#C0C0C0' }}>{l.reason}</div>
              </div>
              {l.status === 'pending' && (
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <Button type="button" variant="primary" size="sm" onClick={() => handleReviewLeave(l._id, 'approved')}>Approve</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => handleReviewLeave(l._id, 'rejected')}>Reject</Button>
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAddNote} className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#FFFFFF', fontWeight: 700 }}>
            <FileText size={16} /> Add Student Progress Note
          </div>
          <select value={noteStudentId} onChange={(e) => setNoteStudentId(e.target.value)}>
            {enrolledStudents.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <input type="text" placeholder="Milestone (e.g. Adavu Mastery)" value={noteMilestone} onChange={(e) => setNoteMilestone(e.target.value)} />
          <input type="text" placeholder="Progress feedback..." value={noteText} onChange={(e) => setNoteText(e.target.value)} />
          <Button type="submit" variant="secondary" size="sm" disabled={enrolledStudents.length === 0}>Save Progress Note</Button>
        </form>
      </div>

      {/* Instructor's own attendance history (marked by Admin) */}
      <div className="glass-panel" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#FFFFFF' }}>My Faculty Attendance</h2>
          <span style={{ fontSize: '0.85rem', color: '#D9D9D9', fontWeight: 600 }}>
            Attendance Rate: {myAttendance.length > 0 ? `${myRate}%` : 'No records yet'}
          </span>
        </div>
        {myAttendance.length === 0 ? (
          <div style={{ fontSize: '0.85rem', color: '#C0C0C0' }}>No records yet</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#C0C0C0' }}>
                  <th style={{ padding: '0.6rem' }}>Date (IST)</th>
                  <th style={{ padding: '0.6rem' }}>Time (IST)</th>
                  <th style={{ padding: '0.6rem' }}>Marked By</th>
                  <th style={{ padding: '0.6rem' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {myAttendance.slice(0, 10).map((m) => (
                  <tr key={m._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <td style={{ padding: '0.6rem', color: '#FFFFFF' }}>{formatDate(m.date || m.createdAt)}</td>
                    <td style={{ padding: '0.6rem', color: '#C0C0C0' }}>{m.timeLabel || formatIstTime(m.date || m.createdAt)}</td>
                    <td style={{ padding: '0.6rem', color: '#C0C0C0' }}>{m.markedBy || 'Admin'}</td>
                    <td style={{ padding: '0.6rem', color: '#FFFFFF', fontWeight: 600 }}>{m.status?.toUpperCase()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
