'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/layout/Sidebar';
import Loader from '@/components/common/Loader';
import { useAuth } from '@/context/AuthContext';
import { getSocket } from '@/lib/socket';

export default function InstructorLayout({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [wsConnected, setWsConnected] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace('/login');
      } else if (user.role !== 'instructor') {
        router.replace(`/${user.role}`);
      }
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    if (!socket) return;

    const handleConnect = () => {
      setWsConnected(true);
      socket.emit('join_role', user.role);
      socket.emit('join_user', user._id);
    };
    const handleDisconnect = () => setWsConnected(false);

    setWsConnected(socket.connected);
    if (socket.connected) handleConnect();

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleDisconnect);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleDisconnect);
    };
  }, [user]);

  if (loading || !user || user.role !== 'instructor') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Loader text="Verifying faculty session..." />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'transparent' }}>
      <Sidebar role="instructor" />
      <div className="dashboard-content" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, marginLeft: '260px' }}>
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 30,
            background: 'rgba(8, 6, 14, 0.45)',
            backdropFilter: 'blur(20px) saturate(190%)',
            WebkitBackdropFilter: 'blur(20px) saturate(190%)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.10)',
            padding: '1rem 2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: wsConnected ? '#10b981' : '#ef4444',
                boxShadow: wsConnected ? '0 0 8px #10b981' : '0 0 8px #ef4444',
                display: 'inline-block',
              }}
            />
            <span style={{ fontSize: '0.84rem', color: wsConnected ? '#a7f3d0' : '#fca5a5', fontWeight: 600 }}>
              {wsConnected ? 'Faculty Live Sync Connected' : 'WebSocket Offline — Reconnecting...'}
            </span>
          </div>

          <div style={{ fontSize: '0.85rem', color: '#c4b5fd', fontWeight: 600 }}>
            Faculty Portal
          </div>
        </header>

        <main style={{ flex: 1, padding: '2rem 2.5rem', maxWidth: '1600px', width: '100%', margin: '0 auto' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
