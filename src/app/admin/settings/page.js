'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Building2, Database, CreditCard, GraduationCap, Users,
  LayoutGrid, Clock, Tag, Bell, Shield, BarChart3, Activity,
  Search, Save, RotateCcw, ChevronDown, ChevronRight,
  Download, Upload, CheckCircle2, AlertCircle, Plus, Trash2,
  Send, Lock, RefreshCw
} from 'lucide-react';
import Button from '@/components/Button';
import Modal from '@/components/Modal';

const MODULES = [
  { id: 'general', label: '1. General Academy', icon: Building2, keywords: 'academy name email phone address branch announcement' },
  { id: 'database', label: '2. Database & Backup', icon: Database, keywords: 'mongodb atlas backup restore export json collections' },
  { id: 'payments', label: '3. Payments & Finance', icon: CreditCard, keywords: 'gst upi razorpay installment reminder refund currency' },
  { id: 'academic', label: '4. Academic & Exams', icon: GraduationCap, keywords: 'academic year exam pass promotion certificate qr verify' },
  { id: 'people', label: '5. Students & Faculty', icon: Users, keywords: 'batch size reschedule instructor evaluation permissions role' },
  { id: 'studios', label: '6. Studios & Facilities', icon: LayoutGrid, keywords: 'studio capacity floor ac audio branch room' },
  { id: 'attendance', label: '7. Attendance & Schedule', icon: Clock, keywords: 'hours buffer attendance threshold late grace' },
  { id: 'scholarships', label: '8. Scholarships & Coupons', icon: Tag, keywords: 'coupon discount scholarship promo code' },
  { id: 'notifications', label: '9. Notifications & Templates', icon: Bell, keywords: 'broadcast email whatsapp template socket alert' },
  { id: 'security', label: '10. Security & Audit Logs', icon: Shield, keywords: 'session timeout rate limit audit log login failed' },
  { id: 'analytics', label: '11. Analytics & Reports', icon: BarChart3, keywords: 'enrollment revenue popularity attendance retention instructor' },
  { id: 'monitoring', label: '12. System & Maintenance', icon: Activity, keywords: 'health uptime memory socket ssl maintenance mode' },
];

const DEFAULT_CONFIG = {
  academyName: 'Dance Academy',
  contactEmail: 'contact@danceacademy.com',
  phone: '+91 91777-0999',
  address: 'Phagwara, Punjab, India',
  branches: [],
  homepageAnnouncement: { enabled: false, title: '', message: '' },
  backupSchedule: 'weekly',
  lastBackupAt: null,
  currency: 'INR',
  gstRate: 18,
  gstin: '',
  upiId: '',
  gatewayMode: 'test',
  installmentsEnabled: false,
  maxInstallments: 3,
  autoFeeReminders: true,
  reminderDaysBefore: 5,
  refundApprovalRequired: true,
  academicYear: '2026-2027',
  examPassPercent: 70,
  autoPromotionEnabled: false,
  qrCertificateVerification: true,
  maxBatchSize: 25,
  allowStudentReschedule: true,
  instructorEvaluationCycle: 'quarterly',
  rolePermissions: {
    instructorCanMarkAttendance: true,
    instructorCanEditTimetable: false,
    studentCanDownloadReceipts: true,
  },
  studios: [],
  openTime: '07:00',
  closeTime: '21:30',
  studioBufferMinutes: 15,
  attendanceMinPercent: 75,
  lateGraceMinutes: 10,
  coupons: [],
  enableSocketIO: true,
  enableAttendanceAlerts: true,
  enableEmailReceipts: true,
  enableWhatsAppAlerts: false,
  emailTemplate: '',
  whatsappTemplate: '',
  sessionTimeoutMinutes: 60,
  apiRateLimitEnabled: true,
  maintenanceMode: false,
  maintenanceMessage: '',
  glassOpacity: 10,
  glassBlur: 4,
  theme: 'monochrome',
};

const cardStyle = {
  background: 'rgba(0, 0, 0, 0.78)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '12px',
  padding: '1.25rem',
};

const subCardStyle = {
  background: '#0A0A0A',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  borderRadius: '8px',
  padding: '1rem',
};

const labelStyle = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: '#D9D9D9',
  marginBottom: '0.35rem',
};

export default function AdminSettingsPage() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [initialConfig, setInitialConfig] = useState(DEFAULT_CONFIG);
  const [activeModule, setActiveModule] = useState('general');
  const [collapsed, setCollapsed] = useState({});
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });

  // Server-masked Razorpay state (secret is never returned)
  const [razorpayStatus, setRazorpayStatus] = useState({ configured: false, keyIdMasked: '' });
  const [razorpayInput, setRazorpayInput] = useState({ keyId: '', keySecret: '' });

  // MongoDB status & setup
  const [dbStatus, setDbStatus] = useState({ connected: false, statusText: 'Checking...', collections: [], databaseName: '' });
  const [mongoUriInput, setMongoUriInput] = useState('');
  const [connectingDb, setConnectingDb] = useState(false);

  // Control Center live data (Analytics, Audit Logs, Payments, System Health)
  const [controlData, setControlData] = useState(null);
  const [loadingControl, setLoadingControl] = useState(false);

  // Sub-forms
  const [newBranch, setNewBranch] = useState({ name: '', code: '', city: '', phone: '' });
  const [newStudio, setNewStudio] = useState({ name: '', branchCode: 'MAIN', capacity: 25, floor: 'Sprung Wood' });
  const [newCoupon, setNewCoupon] = useState({ code: '', label: '', discountPercent: 10, maxUses: 100 });
  const [broadcast, setBroadcast] = useState({ title: '', message: '', targetRole: 'all' });
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [certQuery, setCertQuery] = useState('');
  const [certResult, setCertResult] = useState(null);

  // Confirmation modal for destructive actions
  const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });
  const [restoreJson, setRestoreJson] = useState(null);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice({ type: '', text: '' }), 5000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [settingsRes, dbRes] = await Promise.all([
        fetch('/api/settings').then((r) => r.json()),
        fetch('/api/setup/mongodb').then((r) => r.json()),
      ]);
      if (settingsRes.success && settingsRes.data) {
        const merged = { ...DEFAULT_CONFIG, ...settingsRes.data };
        setConfig(merged);
        setInitialConfig(merged);
        setRazorpayStatus({
          configured: Boolean(settingsRes.data.razorpayConfigured),
          keyIdMasked: settingsRes.data.razorpayKeyIdMasked || '',
        });
      }
      if (dbRes.success) {
        setDbStatus({
          connected: dbRes.connected,
          statusText: dbRes.statusText,
          collections: dbRes.collections || [],
          databaseName: dbRes.databaseName || '',
        });
      }
    } catch (err) {
      showNotice('error', err.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const loadControlCenter = async () => {
    setLoadingControl(true);
    try {
      const res = await fetch('/api/admin/control-center');
      const data = await res.json();
      if (data.success) {
        setControlData(data.data);
      }
    } catch (_) {}
    finally {
      setLoadingControl(false);
    }
  };

  useEffect(() => {
    loadAll();
    loadControlCenter();
  }, []);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return MODULES;
    return MODULES.filter((m) => m.label.toLowerCase().includes(q) || m.keywords.includes(q));
  }, [searchQuery]);

  const toggleCollapse = (id) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...config };
      if (razorpayInput.keyId.trim() && razorpayInput.keySecret.trim()) {
        payload.razorpayKeyId = razorpayInput.keyId.trim();
        payload.razorpayKeySecret = razorpayInput.keySecret.trim();
      }

      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save configuration');
      }

      const updated = { ...DEFAULT_CONFIG, ...data.data };
      setConfig(updated);
      setInitialConfig(updated);
      setRazorpayStatus({
        configured: Boolean(data.data.razorpayConfigured),
        keyIdMasked: data.data.razorpayKeyIdMasked || '',
      });
      setRazorpayInput({ keyId: '', keySecret: '' });

      if (typeof window !== 'undefined') {
        localStorage.setItem('tandava_opacity', String(updated.glassOpacity ?? 10));
        localStorage.setItem('tandava_blur', String(updated.glassBlur ?? 4));
        window.dispatchEvent(new Event('tandava_settings_updated'));
      }

      showNotice('success', 'All academy settings saved to MongoDB.');
      loadControlCenter();
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setConfig(initialConfig);
    setRazorpayInput({ keyId: '', keySecret: '' });
    showNotice('success', 'Reverted unsaved changes.');
  };

  const handleConnectMongo = async (e) => {
    e.preventDefault();
    if (!mongoUriInput.trim()) return;
    setConnectingDb(true);
    try {
      const res = await fetch('/api/setup/mongodb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mongoUri: mongoUriInput.trim(), seedData: true }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Connection failed');
      setMongoUriInput('');
      showNotice('success', `Connected to MongoDB (${data.databaseName})`);
      loadAll();
      loadControlCenter();
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setConnectingDb(false);
    }
  };

  const handleExportBackup = async () => {
    try {
      const res = await fetch('/api/admin/control-center', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'export_backup' }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      const blob = new Blob([JSON.stringify(data.backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dance-academy-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showNotice('success', 'Database backup exported.');
      loadAll();
      loadControlCenter();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setRestoreJson(parsed);
        setConfirmModal({
          open: true,
          title: 'Confirm Database Configuration Restore',
          message: `Restore configuration from backup exported at ${parsed.exportedAt || 'unknown date'}? Current settings will be overwritten.`,
          onConfirm: async () => {
            setConfirmModal((m) => ({ ...m, open: false }));
            const res = await fetch('/api/admin/control-center', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'restore_backup', backup: parsed }),
            });
            const d = await res.json();
            if (d.success) {
              showNotice('success', d.message);
              loadAll();
              loadControlCenter();
            } else {
              showNotice('error', d.message || 'Restore failed');
            }
          },
        });
      } catch {
        showNotice('error', 'Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleRefundDecision = (paymentId, decision) => {
    setConfirmModal({
      open: true,
      title: decision === 'refunded' ? 'Approve Refund' : 'Mark Completed',
      message: `Confirm updating payment ${paymentId} status to "${decision}"?`,
      onConfirm: async () => {
        setConfirmModal((m) => ({ ...m, open: false }));
        const res = await fetch('/api/admin/control-center', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'process_refund', paymentId, decision }),
        });
        const d = await res.json();
        if (d.success) {
          showNotice('success', d.message);
          loadControlCenter();
        } else {
          showNotice('error', d.message);
        }
      },
    });
  };

  const handleVerifyCertificate = async (e) => {
    e.preventDefault();
    setCertResult(null);
    try {
      const res = await fetch('/api/admin/control-center', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_certificate', enrollmentId: certQuery.trim() }),
      });
      const d = await res.json();
      if (!d.success) throw new Error(d.message);
      setCertResult(d.certificate);
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handlePromoteStudents = () => {
    setConfirmModal({
      open: true,
      title: 'Promote Eligible Students',
      message: 'Approve all pending enrollments with verified paid status?',
      onConfirm: async () => {
        setConfirmModal((m) => ({ ...m, open: false }));
        const res = await fetch('/api/admin/control-center', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'promote_students' }),
        });
        const d = await res.json();
        if (d.success) {
          showNotice('success', d.message);
          loadControlCenter();
        } else {
          showNotice('error', d.message);
        }
      },
    });
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcast.title.trim() || !broadcast.message.trim()) return;
    setSendingBroadcast(true);
    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: broadcast.title.trim(),
          message: broadcast.message.trim(),
          type: 'announcement',
          targetRole: broadcast.targetRole,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message || 'Broadcast failed');
      setBroadcast({ title: '', message: '', targetRole: 'all' });
      showNotice('success', 'Announcement sent via Socket.IO and saved.');
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setSendingBroadcast(false);
    }
  };

  const renderSectionHeader = (mod) => {
    const Icon = mod.icon;
    const isCollapsed = Boolean(collapsed[mod.id]);
    return (
      <button
        type="button"
        onClick={() => toggleCollapse(mod.id)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'transparent',
          border: 'none',
          color: '#FFFFFF',
          cursor: 'pointer',
          paddingBottom: isCollapsed ? 0 : '1rem',
          borderBottom: isCollapsed ? 'none' : '1px solid rgba(255,255,255,0.1)',
          marginBottom: isCollapsed ? 0 : '1rem',
          textAlign: 'left',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Icon size={18} color="#FFFFFF" />
          <span style={{ fontSize: '1.05rem', fontWeight: 700 }}>{mod.label}</span>
        </div>
        {isCollapsed ? <ChevronRight size={18} color="#C0C0C0" /> : <ChevronDown size={18} color="#C0C0C0" />}
      </button>
    );
  };

  const ToggleRow = ({ label, desc, checked, onChange }) => (
    <label style={{ ...subCardStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', cursor: 'pointer' }}>
      <div>
        <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#FFFFFF' }}>{label}</div>
        {desc && <div style={{ fontSize: '0.75rem', color: '#C0C0C0', marginTop: '0.15rem' }}>{desc}</div>}
      </div>
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: '#FFFFFF', cursor: 'pointer' }} />
    </label>
  );

  const visible = (id) => filteredModules.some((m) => m.id === id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Top Control Header */}
      <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#FFFFFF', marginBottom: '0.2rem' }}>
            Academy Control Center
          </h1>
          <p style={{ color: '#C0C0C0', fontSize: '0.85rem' }}>
            Enterprise configuration, financial controls, analytics, security logs, and infrastructure monitoring.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', minWidth: '220px' }}>
            <Search size={15} color="#C0C0C0" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search settings..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.3rem', height: '40px', fontSize: '0.85rem' }}
            />
          </div>
          <Button variant="secondary" onClick={handleCancel} icon={RotateCcw}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} loading={saving} icon={Save}>
            Save Changes
          </Button>
        </div>
      </div>

      {/* Feedback Banner */}
      {notice.text && (
        <div
          style={{
            padding: '0.85rem 1.15rem',
            borderRadius: '8px',
            background: notice.type === 'error' ? '#1A1A1A' : 'rgba(255, 255, 255, 0.12)',
            border: `1px solid ${notice.type === 'error' ? '#C0C0C0' : '#FFFFFF'}`,
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            fontSize: '0.88rem',
            fontWeight: 600,
          }}
        >
          {notice.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Main Split: Left Navigation + Right Modules */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        {/* Module Navigation */}
        <aside style={{ ...cardStyle, padding: '0.75rem', maxWidth: '320px', width: '100%' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#C0C0C0', padding: '0.4rem 0.65rem 0.65rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Control Modules
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            {filteredModules.map((m) => {
              const Icon = m.icon;
              const isAct = activeModule === m.id;
              return (
                <a
                  key={m.id}
                  href={`#module-${m.id}`}
                  onClick={() => setActiveModule(m.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.84rem',
                    fontWeight: isAct ? 700 : 500,
                    color: isAct ? '#000000' : '#D9D9D9',
                    background: isAct ? '#FFFFFF' : 'transparent',
                    textDecoration: 'none',
                    transition: 'background-color 0.15s ease',
                  }}
                >
                  <Icon size={15} />
                  <span>{m.label}</span>
                </a>
              );
            })}
          </div>
        </aside>

        {/* Settings Modules Stack */}
        <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>
          {loading ? (
            <div style={cardStyle}>Loading configuration from MongoDB...</div>
          ) : (
            <>
              {/* 1. General Academy Configuration */}
              {visible('general') && (
                <section id="module-general" style={cardStyle}>
                  {renderSectionHeader(MODULES[0])}
                  {!collapsed.general && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                        <div>
                          <label style={labelStyle}>Academy Name</label>
                          <input type="text" value={config.academyName} onChange={(e) => setConfig({ ...config, academyName: e.target.value })} />
                        </div>
                        <div>
                          <label style={labelStyle}>Contact Email</label>
                          <input type="email" value={config.contactEmail} onChange={(e) => setConfig({ ...config, contactEmail: e.target.value })} />
                        </div>
                        <div>
                          <label style={labelStyle}>Primary Phone</label>
                          <input type="text" value={config.phone} onChange={(e) => setConfig({ ...config, phone: e.target.value })} />
                        </div>
                        <div>
                          <label style={labelStyle}>Campus Address</label>
                          <input type="text" value={config.address} onChange={(e) => setConfig({ ...config, address: e.target.value })} />
                        </div>
                      </div>

                      {/* Multi-Branch Configuration */}
                      <div style={subCardStyle}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.75rem' }}>Multi-Branch Configuration</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.75rem' }}>
                          {(config.branches || []).map((b, i) => (
                            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.85rem', background: '#1A1A1A', borderRadius: '6px', gap: '0.75rem', flexWrap: 'wrap' }}>
                              <div style={{ fontSize: '0.84rem', color: '#FFFFFF' }}>
                                <strong>{b.name}</strong> ({b.code}) — {b.city || 'No city'}
                              </div>
                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...config.branches];
                                    next[i] = { ...next[i], active: !next[i].active };
                                    setConfig({ ...config, branches: next });
                                  }}
                                  style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', background: b.active ? '#FFFFFF' : '#000000', color: b.active ? '#000000' : '#C0C0C0', border: '1px solid #FFFFFF', cursor: 'pointer' }}
                                >
                                  {b.active ? 'Active' : 'Inactive'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfig({ ...config, branches: config.branches.filter((_, idx) => idx !== i) })}
                                  style={{ background: 'transparent', border: 'none', color: '#C0C0C0', cursor: 'pointer' }}
                                  title="Remove branch"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
                          <input type="text" placeholder="Branch Name" value={newBranch.name} onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })} />
                          <input type="text" placeholder="Code (e.g. DEL)" value={newBranch.code} onChange={(e) => setNewBranch({ ...newBranch, code: e.target.value })} />
                          <input type="text" placeholder="City" value={newBranch.city} onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })} />
                          <Button
                            type="button"
                            variant="secondary"
                            icon={Plus}
                            onClick={() => {
                              if (!newBranch.name.trim() || !newBranch.code.trim()) return;
                              setConfig({
                                ...config,
                                branches: [...(config.branches || []), { ...newBranch, code: newBranch.code.toUpperCase(), active: true }],
                              });
                              setNewBranch({ name: '', code: '', city: '', phone: '' });
                            }}
                          >
                            Add Branch
                          </Button>
                        </div>
                      </div>

                      {/* Homepage Announcement */}
                      <div style={subCardStyle}>
                        <ToggleRow
                          label="Homepage Announcement Banner"
                          desc="Display an official notice on the public academy website."
                          checked={config.homepageAnnouncement?.enabled}
                          onChange={(val) => setConfig({ ...config, homepageAnnouncement: { ...config.homepageAnnouncement, enabled: val } })}
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', marginTop: '0.75rem' }}>
                          <input
                            type="text"
                            placeholder="Announcement Title"
                            value={config.homepageAnnouncement?.title || ''}
                            onChange={(e) => setConfig({ ...config, homepageAnnouncement: { ...config.homepageAnnouncement, title: e.target.value } })}
                          />
                          <input
                            type="text"
                            placeholder="Announcement Message"
                            value={config.homepageAnnouncement?.message || ''}
                            onChange={(e) => setConfig({ ...config, homepageAnnouncement: { ...config.homepageAnnouncement, message: e.target.value } })}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 2. Database & Infrastructure */}
              {visible('database') && (
                <section id="module-database" style={cardStyle}>
                  {renderSectionHeader(MODULES[1])}
                  {!collapsed.database && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>STATUS</div>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.2rem' }}>{dbStatus.statusText}</div>
                        </div>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>DATABASE</div>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.2rem' }}>{dbStatus.databaseName || 'Unavailable'}</div>
                        </div>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>COLLECTIONS</div>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.2rem' }}>{dbStatus.collections.length}</div>
                        </div>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>LAST BACKUP</div>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.2rem' }}>
                            {config.lastBackupAt ? new Date(config.lastBackupAt).toLocaleString() : 'Never'}
                          </div>
                        </div>
                      </div>

                      <form onSubmit={handleConnectMongo} style={{ ...subCardStyle, display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                        <div style={{ flex: 1, minWidth: '240px' }}>
                          <label style={labelStyle}>Update MongoDB Atlas URI (stored server-side only)</label>
                          <input
                            type="password"
                            placeholder="mongodb+srv://user:pass@cluster.mongodb.net/..."
                            value={mongoUriInput}
                            onChange={(e) => setMongoUriInput(e.target.value)}
                          />
                        </div>
                        <Button type="submit" variant="secondary" loading={connectingDb}>Connect Atlas</Button>
                      </form>

                      <div style={{ ...subCardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                        <div style={{ minWidth: '180px' }}>
                          <label style={labelStyle}>Backup Schedule</label>
                          <select value={config.backupSchedule} onChange={(e) => setConfig({ ...config, backupSchedule: e.target.value })}>
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                            <option value="manual">Manual Only</option>
                          </select>
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                          <Button type="button" variant="secondary" icon={Download} onClick={handleExportBackup}>
                            Export Backup JSON
                          </Button>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.625rem 1.1rem', borderRadius: '0.5rem', background: '#1A1A1A', border: '1px solid #C0C0C0', color: '#FFFFFF', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}>
                            <Upload size={15} /> Restore Backup
                            <input type="file" accept=".json" onChange={handleRestoreFile} style={{ display: 'none' }} />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 3. Payment & Financial Management */}
              {visible('payments') && (
                <section id="module-payments" style={cardStyle}>
                  {renderSectionHeader(MODULES[2])}
                  {!collapsed.payments && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                        <div>
                          <label style={labelStyle}>Currency</label>
                          <select value={config.currency} onChange={(e) => setConfig({ ...config, currency: e.target.value })}>
                            <option value="INR">INR (₹)</option>
                            <option value="USD">USD ($)</option>
                          </select>
                        </div>
                        <div>
                          <label style={labelStyle}>GST Rate (%)</label>
                          <input type="number" min={0} max={50} value={config.gstRate} onChange={(e) => setConfig({ ...config, gstRate: Number(e.target.value) })} />
                        </div>
                        <div>
                          <label style={labelStyle}>GSTIN</label>
                          <input type="text" value={config.gstin} onChange={(e) => setConfig({ ...config, gstin: e.target.value })} />
                        </div>
                        <div>
                          <label style={labelStyle}>Official UPI ID</label>
                          <input type="text" value={config.upiId} onChange={(e) => setConfig({ ...config, upiId: e.target.value })} />
                        </div>
                      </div>

                      <div style={subCardStyle}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF' }}>
                            Razorpay Gateway ({razorpayStatus.configured ? `Configured: ${razorpayStatus.keyIdMasked}` : 'Not configured'})
                          </div>
                          <select value={config.gatewayMode} onChange={(e) => setConfig({ ...config, gatewayMode: e.target.value })} style={{ width: '160px' }}>
                            <option value="test">Test Mode</option>
                            <option value="live">Live Mode</option>
                          </select>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                          <input
                            type="text"
                            placeholder="New Razorpay Key ID (rzp_...)"
                            value={razorpayInput.keyId}
                            onChange={(e) => setRazorpayInput({ ...razorpayInput, keyId: e.target.value })}
                          />
                          <input
                            type="password"
                            placeholder="New Razorpay Key Secret (never displayed)"
                            value={razorpayInput.keySecret}
                            onChange={(e) => setRazorpayInput({ ...razorpayInput, keySecret: e.target.value })}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                        <ToggleRow
                          label="Enable Fee Installments"
                          desc={`Allow up to ${config.maxInstallments} installment splits`}
                          checked={config.installmentsEnabled}
                          onChange={(val) => setConfig({ ...config, installmentsEnabled: val })}
                        />
                        <ToggleRow
                          label="Automatic Fee Reminders"
                          desc={`Remind students ${config.reminderDaysBefore} days before due date`}
                          checked={config.autoFeeReminders}
                          onChange={(val) => setConfig({ ...config, autoFeeReminders: val })}
                        />
                        <ToggleRow
                          label="Require Refund Approval"
                          desc="Admin approval required before marking refunds"
                          checked={config.refundApprovalRequired}
                          onChange={(val) => setConfig({ ...config, refundApprovalRequired: val })}
                        />
                      </div>

                      {/* Refund & Payment Review Queue */}
                      <div style={subCardStyle}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.75rem' }}>
                          Recent Payments &amp; Refund Workflow
                        </div>
                        {(!controlData?.paymentsForReview || controlData.paymentsForReview.length === 0) ? (
                          <div style={{ fontSize: '0.84rem', color: '#C0C0C0' }}>No payment records available.</div>
                        ) : (
                          <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                              <thead>
                                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.12)', color: '#C0C0C0', textAlign: 'left' }}>
                                  <th style={{ padding: '0.5rem' }}>Student</th>
                                  <th style={{ padding: '0.5rem' }}>Amount</th>
                                  <th style={{ padding: '0.5rem' }}>Status</th>
                                  <th style={{ padding: '0.5rem' }}>Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {controlData.paymentsForReview.slice(0, 6).map((p) => (
                                  <tr key={p._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                    <td style={{ padding: '0.5rem', color: '#FFFFFF' }}>{p.studentName}</td>
                                    <td style={{ padding: '0.5rem', color: '#FFFFFF' }}>₹{p.amount}</td>
                                    <td style={{ padding: '0.5rem', color: '#D9D9D9', textTransform: 'capitalize' }}>{p.status}</td>
                                    <td style={{ padding: '0.5rem' }}>
                                      {p.status === 'completed' ? (
                                        <button
                                          type="button"
                                          onClick={() => handleRefundDecision(p._id, 'refunded')}
                                          style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', background: '#1A1A1A', color: '#FFFFFF', border: '1px solid #C0C0C0', fontSize: '0.75rem', cursor: 'pointer' }}
                                        >
                                          Approve Refund
                                        </button>
                                      ) : p.status === 'pending' ? (
                                        <button
                                          type="button"
                                          onClick={() => handleRefundDecision(p._id, 'completed')}
                                          style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', background: '#FFFFFF', color: '#000000', border: '1px solid #FFFFFF', fontSize: '0.75rem', cursor: 'pointer' }}
                                        >
                                          Mark Paid
                                        </button>
                                      ) : (
                                        <span style={{ color: '#C0C0C0' }}>Refunded</span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 4. Academic & Curriculum Management */}
              {visible('academic') && (
                <section id="module-academic" style={cardStyle}>
                  {renderSectionHeader(MODULES[3])}
                  {!collapsed.academic && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                        <div>
                          <label style={labelStyle}>Academic Year</label>
                          <input type="text" value={config.academicYear} onChange={(e) => setConfig({ ...config, academicYear: e.target.value })} />
                        </div>
                        <div>
                          <label style={labelStyle}>Exam Pass Percentage (%)</label>
                          <input type="number" min={35} max={100} value={config.examPassPercent} onChange={(e) => setConfig({ ...config, examPassPercent: Number(e.target.value) })} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                        <ToggleRow
                          label="Automatic Student Promotion"
                          desc="Promote eligible students upon term completion"
                          checked={config.autoPromotionEnabled}
                          onChange={(val) => setConfig({ ...config, autoPromotionEnabled: val })}
                        />
                        <ToggleRow
                          label="QR Certificate Verification"
                          desc="Enable enrollment ID verification for issued certificates"
                          checked={config.qrCertificateVerification}
                          onChange={(val) => setConfig({ ...config, qrCertificateVerification: val })}
                        />
                      </div>

                      <div style={{ ...subCardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                        <div>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF' }}>Batch Student Promotion</div>
                          <div style={{ fontSize: '0.75rem', color: '#C0C0C0' }}>Approve all paid pending enrollments in MongoDB.</div>
                        </div>
                        <Button type="button" variant="secondary" onClick={handlePromoteStudents}>Promote Eligible Students</Button>
                      </div>

                      <form onSubmit={handleVerifyCertificate} style={{ ...subCardStyle, display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                        <div style={{ flex: 1, minWidth: '220px' }}>
                          <label style={labelStyle}>QR Certificate / Enrollment Verification</label>
                          <input type="text" placeholder="Enter Enrollment ID" value={certQuery} onChange={(e) => setCertQuery(e.target.value)} />
                        </div>
                        <Button type="submit" variant="secondary">Verify Record</Button>
                        {certResult && (
                          <div style={{ width: '100%', padding: '0.65rem', background: '#1A1A1A', borderRadius: '6px', fontSize: '0.82rem', color: '#FFFFFF' }}>
                            Verified: <strong>{certResult.studentName}</strong> — {certResult.courseName} ({certResult.status} / {certResult.paymentStatus})
                          </div>
                        )}
                      </form>
                    </div>
                  )}
                </section>
              )}

              {/* 5. Student & Instructor Management */}
              {visible('people') && (
                <section id="module-people" style={cardStyle}>
                  {renderSectionHeader(MODULES[4])}
                  {!collapsed.people && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                        <div>
                          <label style={labelStyle}>Default Max Batch Size</label>
                          <input type="number" min={5} max={100} value={config.maxBatchSize} onChange={(e) => setConfig({ ...config, maxBatchSize: Number(e.target.value) })} />
                        </div>
                        <div>
                          <label style={labelStyle}>Instructor Evaluation Cycle</label>
                          <select value={config.instructorEvaluationCycle} onChange={(e) => setConfig({ ...config, instructorEvaluationCycle: e.target.value })}>
                            <option value="monthly">Monthly</option>
                            <option value="quarterly">Quarterly</option>
                            <option value="annual">Annual</option>
                          </select>
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                        <ToggleRow
                          label="Allow Student Class Reschedule"
                          checked={config.allowStudentReschedule}
                          onChange={(val) => setConfig({ ...config, allowStudentReschedule: val })}
                        />
                        <ToggleRow
                          label="Instructor: Mark Attendance"
                          checked={config.rolePermissions?.instructorCanMarkAttendance}
                          onChange={(val) => setConfig({ ...config, rolePermissions: { ...config.rolePermissions, instructorCanMarkAttendance: val } })}
                        />
                        <ToggleRow
                          label="Instructor: Edit Timetable"
                          checked={config.rolePermissions?.instructorCanEditTimetable}
                          onChange={(val) => setConfig({ ...config, rolePermissions: { ...config.rolePermissions, instructorCanEditTimetable: val } })}
                        />
                        <ToggleRow
                          label="Student: Download PDF Receipts"
                          checked={config.rolePermissions?.studentCanDownloadReceipts}
                          onChange={(val) => setConfig({ ...config, rolePermissions: { ...config.rolePermissions, studentCanDownloadReceipts: val } })}
                        />
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 6. Studio & Facility Management */}
              {visible('studios') && (
                <section id="module-studios" style={cardStyle}>
                  {renderSectionHeader(MODULES[5])}
                  {!collapsed.studios && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {(config.studios || []).map((st, i) => (
                        <div key={i} style={{ ...subCardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <div>
                            <div style={{ fontWeight: 700, color: '#FFFFFF', fontSize: '0.9rem' }}>{st.name}</div>
                            <div style={{ fontSize: '0.78rem', color: '#C0C0C0' }}>
                              Branch: {st.branchCode} | Capacity: {st.capacity} | Floor: {st.floor}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...config.studios];
                                next[i] = { ...next[i], status: next[i].status === 'active' ? 'maintenance' : 'active' };
                                setConfig({ ...config, studios: next });
                              }}
                              style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', background: st.status === 'active' ? '#FFFFFF' : '#1A1A1A', color: st.status === 'active' ? '#000000' : '#FFFFFF', border: '1px solid #FFFFFF', cursor: 'pointer' }}
                            >
                              {st.status === 'active' ? 'Active' : 'Maintenance'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfig({ ...config, studios: config.studios.filter((_, idx) => idx !== i) })}
                              style={{ background: 'transparent', border: 'none', color: '#C0C0C0', cursor: 'pointer' }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.5rem' }}>
                        <input type="text" placeholder="Studio Name" value={newStudio.name} onChange={(e) => setNewStudio({ ...newStudio, name: e.target.value })} />
                        <input type="number" placeholder="Capacity" value={newStudio.capacity} onChange={(e) => setNewStudio({ ...newStudio, capacity: Number(e.target.value) })} />
                        <input type="text" placeholder="Floor Type" value={newStudio.floor} onChange={(e) => setNewStudio({ ...newStudio, floor: e.target.value })} />
                        <Button
                          type="button"
                          variant="secondary"
                          icon={Plus}
                          onClick={() => {
                            if (!newStudio.name.trim()) return;
                            setConfig({ ...config, studios: [...(config.studios || []), { ...newStudio, ac: true, audio: true, status: 'active' }] });
                            setNewStudio({ name: '', branchCode: 'MAIN', capacity: 25, floor: 'Sprung Wood' });
                          }}
                        >
                          Add Studio
                        </Button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 7. Attendance & Timetable Configuration */}
              {visible('attendance') && (
                <section id="module-attendance" style={cardStyle}>
                  {renderSectionHeader(MODULES[6])}
                  {!collapsed.attendance && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                      <div>
                        <label style={labelStyle}>Opening Time</label>
                        <input type="time" value={config.openTime} onChange={(e) => setConfig({ ...config, openTime: e.target.value })} />
                      </div>
                      <div>
                        <label style={labelStyle}>Closing Time</label>
                        <input type="time" value={config.closeTime} onChange={(e) => setConfig({ ...config, closeTime: e.target.value })} />
                      </div>
                      <div>
                        <label style={labelStyle}>Studio Buffer (Minutes)</label>
                        <input type="number" min={0} max={120} value={config.studioBufferMinutes} onChange={(e) => setConfig({ ...config, studioBufferMinutes: Number(e.target.value) })} />
                      </div>
                      <div>
                        <label style={labelStyle}>Min Attendance (%)</label>
                        <input type="number" min={0} max={100} value={config.attendanceMinPercent} onChange={(e) => setConfig({ ...config, attendanceMinPercent: Number(e.target.value) })} />
                      </div>
                      <div>
                        <label style={labelStyle}>Late Grace (Minutes)</label>
                        <input type="number" min={0} max={60} value={config.lateGraceMinutes} onChange={(e) => setConfig({ ...config, lateGraceMinutes: Number(e.target.value) })} />
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 8. Scholarships & Discount Management */}
              {visible('scholarships') && (
                <section id="module-scholarships" style={cardStyle}>
                  {renderSectionHeader(MODULES[7])}
                  {!collapsed.scholarships && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {(config.coupons || []).map((cp, i) => (
                        <div key={i} style={{ ...subCardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <div>
                            <div style={{ fontWeight: 700, color: '#FFFFFF', fontSize: '0.9rem' }}>
                              {cp.code} — {cp.discountPercent}% OFF
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#C0C0C0' }}>
                              {cp.label || 'Academy Discount'} | Used: {cp.usedCount || 0} / {cp.maxUses}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...config.coupons];
                                next[i] = { ...next[i], active: !next[i].active };
                                setConfig({ ...config, coupons: next });
                              }}
                              style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', background: cp.active ? '#FFFFFF' : '#1A1A1A', color: cp.active ? '#000000' : '#FFFFFF', border: '1px solid #FFFFFF', cursor: 'pointer' }}
                            >
                              {cp.active ? 'Active' : 'Paused'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfig({ ...config, coupons: config.coupons.filter((_, idx) => idx !== i) })}
                              style={{ background: 'transparent', border: 'none', color: '#C0C0C0', cursor: 'pointer' }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
                        <input type="text" placeholder="Code (e.g. MERIT20)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} />
                        <input type="text" placeholder="Label" value={newCoupon.label} onChange={(e) => setNewCoupon({ ...newCoupon, label: e.target.value })} />
                        <input type="number" min={1} max={100} placeholder="Discount %" value={newCoupon.discountPercent} onChange={(e) => setNewCoupon({ ...newCoupon, discountPercent: Number(e.target.value) })} />
                        <Button
                          type="button"
                          variant="secondary"
                          icon={Plus}
                          onClick={() => {
                            if (!newCoupon.code.trim()) return;
                            setConfig({ ...config, coupons: [...(config.coupons || []), { ...newCoupon, code: newCoupon.code.toUpperCase(), usedCount: 0, active: true }] });
                            setNewCoupon({ code: '', label: '', discountPercent: 10, maxUses: 100 });
                          }}
                        >
                          Add Coupon
                        </Button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 9. Notifications & Communication Center */}
              {visible('notifications') && (
                <section id="module-notifications" style={cardStyle}>
                  {renderSectionHeader(MODULES[8])}
                  {!collapsed.notifications && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                        <ToggleRow label="Real-Time Socket.IO Alerts" checked={config.enableSocketIO} onChange={(v) => setConfig({ ...config, enableSocketIO: v })} />
                        <ToggleRow label="Attendance Notifications" checked={config.enableAttendanceAlerts} onChange={(v) => setConfig({ ...config, enableAttendanceAlerts: v })} />
                        <ToggleRow label="Email Fee Receipts" checked={config.enableEmailReceipts} onChange={(v) => setConfig({ ...config, enableEmailReceipts: v })} />
                        <ToggleRow label="WhatsApp Alerts" checked={config.enableWhatsAppAlerts} onChange={(v) => setConfig({ ...config, enableWhatsAppAlerts: v })} />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                        <div>
                          <label style={labelStyle}>Email Template</label>
                          <textarea rows={3} value={config.emailTemplate} onChange={(e) => setConfig({ ...config, emailTemplate: e.target.value })} style={{ width: '100%', padding: '0.75rem', background: '#000000', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px' }} />
                        </div>
                        <div>
                          <label style={labelStyle}>WhatsApp Template</label>
                          <textarea rows={3} value={config.whatsappTemplate} onChange={(e) => setConfig({ ...config, whatsappTemplate: e.target.value })} style={{ width: '100%', padding: '0.75rem', background: '#000000', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px' }} />
                        </div>
                      </div>

                      <form onSubmit={handleSendBroadcast} style={{ ...subCardStyle, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF' }}>Send Live Announcement</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem' }}>
                          <input type="text" placeholder="Announcement Title" value={broadcast.title} onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })} />
                          <select value={broadcast.targetRole} onChange={(e) => setBroadcast({ ...broadcast, targetRole: e.target.value })}>
                            <option value="all">All Users</option>
                            <option value="student">Students Only</option>
                            <option value="instructor">Instructors Only</option>
                          </select>
                        </div>
                        <input type="text" placeholder="Message body..." value={broadcast.message} onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })} />
                        <div>
                          <Button type="submit" variant="primary" icon={Send} loading={sendingBroadcast}>Send Broadcast</Button>
                        </div>
                      </form>
                    </div>
                  )}
                </section>
              )}

              {/* 10. Security & Audit Logs */}
              {visible('security') && (
                <section id="module-security" style={cardStyle}>
                  {renderSectionHeader(MODULES[9])}
                  {!collapsed.security && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                        <div>
                          <label style={labelStyle}>Session Timeout (Minutes)</label>
                          <input type="number" min={15} max={1440} value={config.sessionTimeoutMinutes} onChange={(e) => setConfig({ ...config, sessionTimeoutMinutes: Number(e.target.value) })} />
                        </div>
                        <ToggleRow label="API Rate Limiting Policy" checked={config.apiRateLimitEnabled} onChange={(v) => setConfig({ ...config, apiRateLimitEnabled: v })} />
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>FAILED LOGINS (24H)</div>
                          <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.2rem' }}>
                            {controlData ? controlData.failedLogins24h : 'Unavailable'}
                          </div>
                        </div>
                      </div>

                      <div style={subCardStyle}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF' }}>Admin Activity &amp; Login Audit Logs</div>
                          <button type="button" onClick={loadControlCenter} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: '#FFFFFF', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <RefreshCw size={12} /> Refresh
                          </button>
                        </div>
                        {(!controlData?.auditLogs || controlData.auditLogs.length === 0) ? (
                          <div style={{ fontSize: '0.84rem', color: '#C0C0C0' }}>No audit log entries recorded yet.</div>
                        ) : (
                          <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                              <thead>
                                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.12)', color: '#C0C0C0', textAlign: 'left' }}>
                                  <th style={{ padding: '0.45rem' }}>Action</th>
                                  <th style={{ padding: '0.45rem' }}>Actor</th>
                                  <th style={{ padding: '0.45rem' }}>Summary</th>
                                  <th style={{ padding: '0.45rem' }}>Time</th>
                                </tr>
                              </thead>
                              <tbody>
                                {controlData.auditLogs.slice(0, 10).map((log) => (
                                  <tr key={log._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                    <td style={{ padding: '0.45rem', color: '#FFFFFF', fontWeight: 600 }}>{log.action}</td>
                                    <td style={{ padding: '0.45rem', color: '#D9D9D9' }}>{log.actorEmail}</td>
                                    <td style={{ padding: '0.45rem', color: '#C0C0C0' }}>{log.summary}</td>
                                    <td style={{ padding: '0.45rem', color: '#C0C0C0' }}>{new Date(log.createdAt).toLocaleString()}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 11. Analytics & Performance Reports */}
              {visible('analytics') && (
                <section id="module-analytics" style={cardStyle}>
                  {renderSectionHeader(MODULES[10])}
                  {!collapsed.analytics && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {loadingControl && !controlData ? (
                        <div style={{ color: '#C0C0C0' }}>Loading real-time MongoDB analytics...</div>
                      ) : !controlData?.analytics ? (
                        <div style={{ color: '#C0C0C0' }}>Analytics unavailable.</div>
                      ) : (
                        <>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
                            <div style={subCardStyle}>
                              <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>TOTAL REVENUE</div>
                              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#FFFFFF' }}>₹{controlData.analytics.financialSummary.totalRevenue.toLocaleString('en-IN')}</div>
                            </div>
                            <div style={subCardStyle}>
                              <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>PENDING FEES</div>
                              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#FFFFFF' }}>₹{controlData.analytics.financialSummary.pendingAmount.toLocaleString('en-IN')}</div>
                            </div>
                            <div style={subCardStyle}>
                              <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>ATTENDANCE RATE</div>
                              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#FFFFFF' }}>
                                {controlData.analytics.attendanceRate !== null ? `${controlData.analytics.attendanceRate}%` : 'Unavailable'}
                              </div>
                            </div>
                            <div style={subCardStyle}>
                              <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>STUDENT RETENTION</div>
                              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#FFFFFF' }}>
                                {controlData.analytics.retentionRate !== null ? `${controlData.analytics.retentionRate}%` : 'Unavailable'}
                              </div>
                            </div>
                          </div>

                          <div style={subCardStyle}>
                            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.6rem' }}>
                              6-Month Enrollment &amp; Revenue Trend (Database)
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '0.5rem' }}>
                              {controlData.analytics.monthlyTrends.map((m) => (
                                <div key={m.month} style={{ padding: '0.6rem', background: '#1A1A1A', borderRadius: '6px' }}>
                                  <div style={{ fontSize: '0.75rem', color: '#C0C0C0' }}>{m.month}</div>
                                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF' }}>₹{m.revenue.toLocaleString('en-IN')}</div>
                                  <div style={{ fontSize: '0.72rem', color: '#D9D9D9' }}>{m.enrollments} enrollments</div>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                            <div style={subCardStyle}>
                              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.6rem' }}>Course Popularity (Top 5)</div>
                              {controlData.analytics.coursePopularity.slice(0, 5).map((cp) => (
                                <div key={cp.title} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                  <span style={{ color: '#D9D9D9' }}>{cp.title}</span>
                                  <strong style={{ color: '#FFFFFF' }}>{cp.enrolled}/{cp.capacity}</strong>
                                </div>
                              ))}
                            </div>
                            <div style={subCardStyle}>
                              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '0.6rem' }}>Instructor Performance</div>
                              {controlData.analytics.instructorPerformance.length === 0 ? (
                                <div style={{ fontSize: '0.8rem', color: '#C0C0C0' }}>No active instructor data available.</div>
                              ) : (
                                controlData.analytics.instructorPerformance.map((inst) => (
                                  <div key={inst.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                    <span style={{ color: '#D9D9D9' }}>{inst.name}</span>
                                    <strong style={{ color: '#FFFFFF' }}>{inst.sessionsCount} sessions</strong>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* 12. System Monitoring & Maintenance */}
              {visible('monitoring') && (
                <section id="module-monitoring" style={cardStyle}>
                  {renderSectionHeader(MODULES[11])}
                  {!collapsed.monitoring && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>SERVER UPTIME</div>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#FFFFFF' }}>
                            {controlData?.systemHealth ? `${controlData.systemHealth.uptimeSeconds}s` : 'Unavailable'}
                          </div>
                        </div>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>MEMORY (RSS)</div>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#FFFFFF' }}>
                            {controlData?.systemHealth ? `${controlData.systemHealth.memoryRssMb} MB` : 'Unavailable'}
                          </div>
                        </div>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>SOCKET.IO CLIENTS</div>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#FFFFFF' }}>
                            {controlData?.systemHealth?.socketIoActive ? (controlData.systemHealth.socketClients ?? 0) : 'Inactive'}
                          </div>
                        </div>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: '0.72rem', color: '#C0C0C0' }}>HTTPS / SSL</div>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#FFFFFF' }}>
                            {controlData?.systemHealth?.sslActive ? 'Production HTTPS' : 'Local HTTP (Dev)'}
                          </div>
                        </div>
                      </div>

                      <div style={subCardStyle}>
                        <ToggleRow
                          label="Website Maintenance Mode"
                          desc="Pause public portal access during scheduled updates."
                          checked={config.maintenanceMode}
                          onChange={(val) => {
                            if (val) {
                              setConfirmModal({
                                open: true,
                                title: 'Enable Maintenance Mode',
                                message: 'Enable maintenance mode? Remember to click Save Changes to persist.',
                                onConfirm: () => {
                                  setConfirmModal((m) => ({ ...m, open: false }));
                                  setConfig({ ...config, maintenanceMode: true });
                                },
                              });
                            } else {
                              setConfig({ ...config, maintenanceMode: false });
                            }
                          }}
                        />
                        <div style={{ marginTop: '0.75rem' }}>
                          <label style={labelStyle}>Maintenance Notice Message</label>
                          <input type="text" value={config.maintenanceMessage} onChange={(e) => setConfig({ ...config, maintenanceMessage: e.target.value })} />
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      <Modal
        isOpen={confirmModal.open}
        onClose={() => setConfirmModal((m) => ({ ...m, open: false }))}
        title={confirmModal.title}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <p style={{ color: '#D9D9D9', fontSize: '0.92rem', lineHeight: 1.5 }}>{confirmModal.message}</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setConfirmModal((m) => ({ ...m, open: false }))}>Cancel</Button>
            <Button variant="primary" onClick={confirmModal.onConfirm}>Confirm</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
