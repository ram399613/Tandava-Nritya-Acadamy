'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  UserCheck, Search, CheckCircle2, XCircle, Clock, Radio,
  Check, X, AlertCircle, Download, Bell
} from 'lucide-react';
import Button from '@/components/Button';
import Loader from '@/components/Loader';
import EmptyState from '@/components/EmptyState';
import { formatDate, formatIstTime, getIstDateKey } from '@/lib/utils';
import { getSocket } from '@/lib/socket';

export default function AdminAttendancePage() {
  const [activeTab, setActiveTab] = useState('student');
  const [selectedDate, setSelectedDate] = useState(getIstDateKey());
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [studentRecords, setStudentRecords] = useState([]);
  const [instructorRecords, setInstructorRecords] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [courses, setCourses] = useState([]);
  const [instStatusMap, setInstStatusMap] = useState({});

  const [loading, setLoading] = useState(true);
  const [savingInst, setSavingInst] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [liveStatus, setLiveStatus] = useState('Connecting...');

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice({ type: '', text: '' }), 4500);
  };

  const fetchAll = useCallback(async () => {
    try {
      const dateQuery = selectedMonth ? `month=${selectedMonth}` : `date=${selectedDate}`;
      const courseQuery = selectedCourse ? `&courseId=${selectedCourse}` : '';
      const [stuAttRes, instAttRes, instListRes, courseRes] = await Promise.all([
        fetch(`/api/attendance?recordType=student&${dateQuery}${courseQuery}`, { cache: 'no-store' }),
        fetch(`/api/attendance?recordType=instructor&${dateQuery}`, { cache: 'no-store' }),
        fetch('/api/instructors', { cache: 'no-store' }),
        fetch('/api/courses', { cache: 'no-store' }),
      ]);

      const [stuAtt, instAtt, instList, courseData] = await Promise.all([
        stuAttRes.json(),
        instAttRes.json(),
        instListRes.json(),
        courseRes.json(),
      ]);

      if (stuAtt?.success) setStudentRecords(stuAtt.attendance || []);
      if (instAtt?.success) setInstructorRecords(instAtt.attendance || []);
      if (instList?.success) setInstructors(instList.instructors || []);
      if (courseData?.success) setCourses(courseData.courses || []);

      if (instList?.success && Array.isArray(instList.instructors)) {
        const map = {};
        instList.instructors.forEach((inst) => {
          const uid = inst.userId || inst._id;
          map[uid] = 'present';
        });
        if (instAtt?.success && Array.isArray(instAtt.attendance)) {
          instAtt.attendance.forEach((rec) => {
            if (rec.instructorId && (!selectedMonth || rec.dateKey === selectedDate)) {
              map[rec.instructorId] = rec.status;
            }
          });
        }
        setInstStatusMap(map);
      }
    } catch (err) {
      showNotice('error', err.message || 'Failed to load attendance data');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedMonth, selectedCourse]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    setLiveStatus(socket.connected ? 'Connected' : 'Disconnected');

    const onConnect = () => {
      setLiveStatus('Connected');
      fetchAll();
    };
    const onDisconnect = () => setLiveStatus('Disconnected');

    const upsertRecord = (setter, record) => {
      if (!record) return;
      if (selectedMonth) {
        if (!record.dateKey?.startsWith(selectedMonth)) return;
      } else if (record.dateKey && record.dateKey !== selectedDate) {
        return;
      }
      setter((prev) => {
        const idx = prev.findIndex((x) => x._id && record._id && x._id === record._id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], ...record };
          return next;
        }
        return [record, ...prev];
      });
    };

    const onStudentEvent = (rec) => {
      if (!rec || rec.recordType === 'instructor') return;
      setLiveStatus('Live Update Received');
      setTimeout(() => setLiveStatus('Live Sync Connected'), 2500);
      upsertRecord(setStudentRecords, rec);
    };

    const onInstructorEvent = (rec) => {
      if (!rec || rec.recordType !== 'instructor') return;
      setLiveStatus('Live Update Received');
      setTimeout(() => setLiveStatus('Live Sync Connected'), 2500);
      upsertRecord(setInstructorRecords, rec);
      if (rec.instructorId && rec.dateKey === selectedDate) {
        setInstStatusMap((prev) => ({ ...prev, [rec.instructorId]: rec.status }));
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('attendance_marked', onStudentEvent);
    socket.on('instructor_attendance_marked', onInstructorEvent);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('attendance_marked', onStudentEvent);
      socket.off('instructor_attendance_marked', onInstructorEvent);
    };
  }, [fetchAll, selectedDate, selectedMonth]);

  const handleCorrectStudent = async (rec, newStatus) => {
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordType: 'student',
          courseId: rec.courseId || undefined,
          courseName: rec.courseName,
          studentId: rec.studentId,
          studentName: rec.studentName,
          date: rec.dateKey || selectedDate,
          status: newStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Update failed');
      showNotice('success', `Updated ${rec.studentName} to ${newStatus}.`);
      fetchAll();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleSaveInstructorAttendance = async () => {
    if (instructors.length === 0) return;
    setSavingInst(true);
    try {
      const records = instructors.map((inst) => {
        const uid = inst.userId || inst._id;
        return {
          instructorId: uid,
          instructorName: inst.name || `${inst.firstName || ''} ${inst.lastName || ''}`.trim() || inst.email,
          status: instStatusMap[uid] || 'present',
        };
      });
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordType: 'instructor',
          date: selectedDate,
          records,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save instructor attendance');
      showNotice('success', data.message || 'Instructor attendance saved.');
      fetchAll();
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setSavingInst(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Type', 'Name', 'Course', 'Date (IST)', 'Time (IST)', 'Status', 'Marked By'],
      ...filteredRecords.map((r) => [
        activeTab,
        activeTab === 'student' ? r.studentName : r.instructorName,
        r.courseName,
        r.dateKey || selectedDate,
        r.timeLabel || '',
        r.status,
        r.markedBy || '',
      ]),
    ];
    const csv = rows.map((row) => row.map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${activeTab}-${selectedMonth || selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendFeeReminders = async () => {
    try {
      const res = await fetch('/api/academy-features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_fee_reminders' }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message || 'Failed');
      showNotice('success', d.message);
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const activeRecords = activeTab === 'student' ? studentRecords : instructorRecords;
  const filteredRecords = activeRecords.filter((r) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    const person = (r.studentName || r.instructorName || '').toLowerCase();
    const course = (r.courseName || '').toLowerCase();
    return person.includes(q) || course.includes(q);
  });

  const presentCount = activeRecords.filter((r) => r?.status === 'present').length;
  const absentCount = activeRecords.filter((r) => r?.status === 'absent').length;
  const lateCount = activeRecords.filter((r) => r?.status === 'late').length;
  const rate = activeRecords.length > 0 ? Math.round(((presentCount + lateCount) / activeRecords.length) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.25rem' }}>
            Attendance Management
          </h1>
          <p style={{ color: '#C0C0C0', fontSize: '0.875rem' }}>
            Real-time MongoDB attendance ledger for students and instructors (Asia/Kolkata)
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', borderRadius: '9999px', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.25)', color: '#D9D9D9', fontSize: '0.8125rem', fontWeight: 600 }}>
          <Radio size={14} />
          <span>{liveStatus}</span>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        {[
          { id: 'student', label: 'Student Attendance' },
          { id: 'instructor', label: 'Instructor Attendance' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            style={{
              padding: '0.6rem 1.25rem',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.875rem',
              cursor: 'pointer',
              background: activeTab === t.id ? '#FFFFFF' : '#1A1A1A',
              color: activeTab === t.id ? '#000000' : '#D9D9D9',
              border: '1px solid rgba(255,255,255,0.25)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice.text && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1rem', borderRadius: '8px', background: notice.type === 'error' ? '#1A1A1A' : 'rgba(255,255,255,0.12)', border: `1px solid ${notice.type === 'error' ? '#C0C0C0' : '#FFFFFF'}`, color: '#FFFFFF', fontSize: '0.85rem' }}>
          {notice.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Real KPI Cards (Zero fake fallbacks) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem' }}>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Attendance Rate</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.25rem' }}>{rate}%</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Present</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.25rem' }}>{presentCount}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Absent</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#D9D9D9', marginTop: '0.25rem' }}>{absentCount}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8125rem', color: '#C0C0C0' }}>Late</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.25rem' }}>{lateCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-panel" style={{ padding: '0.85rem 1.25rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-bar-wrapper">
          <Search size={18} className="search-bar-icon" />
          <input
            type="text"
            className="search-bar-input"
            placeholder="Search by name or class..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => { setSelectedMonth(''); setSelectedDate(e.target.value); }}
          style={{ width: '170px' }}
        />

        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          title="Filter by month"
          style={{ width: '175px' }}
        />

        {activeTab === 'student' && (
          <select value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)} style={{ width: '210px' }}>
            <option value="">All Courses</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
          </select>
        )}

        <Button type="button" variant="secondary" size="sm" icon={Download} onClick={handleExportCsv}>
          Export CSV
        </Button>
        <Button type="button" variant="secondary" size="sm" icon={Bell} onClick={handleSendFeeReminders}>
          Send Fee Reminders
        </Button>
      </div>

      {/* Instructor Marking Roster (when on Instructor tab) */}
      {activeTab === 'instructor' && (
        <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#FFFFFF' }}>
                Mark Faculty Attendance ({selectedDate} IST)
              </h2>
              <p style={{ fontSize: '0.78rem', color: '#C0C0C0' }}>
                Registered instructors, assigned courses, and live status controls
              </p>
            </div>
            <Button variant="primary" size="sm" loading={savingInst} onClick={handleSaveInstructorAttendance}>
              Save Instructor Attendance
            </Button>
          </div>

          {instructors.length === 0 ? (
            <div style={{ color: '#C0C0C0', fontSize: '0.85rem' }}>No instructors registered yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#C0C0C0' }}>
                    <th style={{ padding: '0.65rem' }}>Instructor</th>
                    <th style={{ padding: '0.65rem' }}>ID</th>
                    <th style={{ padding: '0.65rem' }}>Assigned Courses</th>
                    <th style={{ padding: '0.65rem', textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {instructors.map((inst) => {
                    const uid = inst.userId || inst._id;
                    const name = inst.name || `${inst.firstName || ''} ${inst.lastName || ''}`.trim() || inst.email;
                    const assigned = courses.filter((c) => (c.instructor?._id || c.instructor) === uid || c.instructorName === name);
                    const cur = instStatusMap[uid] || 'present';
                    return (
                      <tr key={uid} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                        <td style={{ padding: '0.65rem', color: '#FFFFFF', fontWeight: 600 }}>{name}</td>
                        <td style={{ padding: '0.65rem', color: '#C0C0C0', fontSize: '0.75rem' }}>{uid.slice(-6).toUpperCase()}</td>
                        <td style={{ padding: '0.65rem', color: '#D9D9D9' }}>
                          {assigned.length > 0 ? assigned.map((a) => a.title).join(', ') : 'Unassigned'}
                        </td>
                        <td style={{ padding: '0.65rem', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', gap: '0.35rem', background: '#000000', padding: '0.2rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.12)' }}>
                            {[
                              { k: 'present', l: 'Present', Icon: Check },
                              { k: 'late', l: 'Late', Icon: Clock },
                              { k: 'absent', l: 'Absent', Icon: X },
                            ].map(({ k, l, Icon }) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setInstStatusMap((p) => ({ ...p, [uid]: k }))}
                                style={{
                                  padding: '0.3rem 0.65rem',
                                  borderRadius: '4px',
                                  border: 'none',
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  background: cur === k ? '#FFFFFF' : 'transparent',
                                  color: cur === k ? '#000000' : '#C0C0C0',
                                }}
                              >
                                <Icon size={13} /> {l}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Attendance History Table */}
      {loading ? (
        <Loader text="Loading attendance records..." />
      ) : filteredRecords.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No records yet"
          message={`No ${activeTab} attendance entries recorded for ${selectedMonth || selectedDate}.`}
        />
      ) : (
        <div className="glass-panel" style={{ overflowX: 'auto', borderRadius: '0.75rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.08)', background: 'rgba(255, 255, 255, 0.02)' }}>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>
                  {activeTab === 'student' ? 'Student' : 'Instructor'}
                </th>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Course / Scope</th>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Marked By</th>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Date &amp; Time (IST)</th>
                <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Status</th>
                {activeTab === 'student' && <th style={{ padding: '1rem', color: '#C0C0C0', fontWeight: 600 }}>Edit</th>}
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((r, idx) => (
                <tr key={r._id || idx} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <td style={{ padding: '1rem', fontWeight: 600, color: '#FFFFFF' }}>
                    {activeTab === 'student' ? (r.studentName || 'Student') : (r.instructorName || 'Instructor')}
                    {Array.isArray(r.editHistory) && r.editHistory.length > 0 && (
                      <div style={{ fontSize: '0.7rem', color: '#C0C0C0', fontWeight: 400, marginTop: '0.2rem' }}>
                        Edited ({r.editHistory.length}x): last {r.editHistory[r.editHistory.length - 1].previousStatus} → {r.editHistory[r.editHistory.length - 1].newStatus} by {r.editHistory[r.editHistory.length - 1].changedBy}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '1rem', color: '#D9D9D9' }}>
                    {r.courseName || 'Studio Class'}
                  </td>
                  <td style={{ padding: '1rem', color: '#C0C0C0' }}>
                    {r.markedBy || 'Staff'}
                  </td>
                  <td style={{ padding: '1rem', color: '#C0C0C0', fontSize: '0.8125rem' }}>
                    {formatDate(r.date || r.createdAt)} · {r.timeLabel || formatIstTime(r.date || r.createdAt)}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.25rem 0.625rem',
                      borderRadius: '9999px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      background: r.status === 'present' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.14)',
                      color: r.status === 'present' ? '#000000' : '#FFFFFF',
                      border: '1px solid rgba(255, 255, 255, 0.25)',
                    }}>
                      {r.status === 'present' && <CheckCircle2 size={12} />}
                      {r.status === 'absent' && <XCircle size={12} />}
                      {r.status === 'late' && <Clock size={12} />}
                      {r.status?.toUpperCase()}
                    </span>
                  </td>
                  {activeTab === 'student' && (
                    <td style={{ padding: '1rem' }}>
                      <select
                        value={r.status}
                        onChange={(e) => handleCorrectStudent(r, e.target.value)}
                        style={{ height: '34px', padding: '0 0.5rem', fontSize: '0.78rem', width: '110px' }}
                      >
                        <option value="present">Present</option>
                        <option value="late">Late</option>
                        <option value="absent">Absent</option>
                      </select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
