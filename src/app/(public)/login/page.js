'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Mail, Lock, ArrowRight, Shield } from 'lucide-react';

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStep, setResetStep] = useState('request');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');
  const [resetErr, setResetErr] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.role === 'admin') router.replace('/admin');
      else if (user.role === 'instructor') router.replace('/instructor');
      else router.replace('/student');
    }
  }, [user, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '80vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '3rem 1.5rem',
      }}
    >
      <div
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: '460px',
          padding: '2.5rem',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
          border: '1px solid rgba(139, 92, 246, 0.25)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 50%, #8b5cf6 100%)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.8rem',
              color: '#fff',
              boxShadow: '0 8px 25px rgba(245, 158, 11, 0.45)',
              marginBottom: '1rem',
            }}
          >
            🔥
          </div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.5px' }}>
            Tandava Nritya Academy
          </h1>
          <p style={{ color: '#fbbf24', fontSize: '0.85rem', marginTop: '0.35rem', fontWeight: 600, letterSpacing: '0.5px' }}>
            Cosmic Dance Sanctuary & Conservatory Portal
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#fca5a5',
              fontSize: '0.85rem',
              marginBottom: '1rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
              Email Address
            </label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={18}
                style={{
                  position: 'absolute',
                  left: '1rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#94a3b8',
                }}
              />
              <input
                type="email"
                required
                className="form-input"
                style={{ paddingLeft: '2.8rem', width: '100%' }}
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={18}
                style={{
                  position: 'absolute',
                  left: '1rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#94a3b8',
                }}
              />
              <input
                type="password"
                required
                className="form-input"
                style={{ paddingLeft: '2.8rem', width: '100%' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-0.5rem' }}>
            <button
              type="button"
              onClick={() => {
                setResetEmail(email);
                setResetStep('request');
                setResetMsg('');
                setResetErr('');
                setForgotOpen(true);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#c4b5fd',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '0.85rem',
              fontSize: '0.95rem',
              fontWeight: 700,
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              marginTop: '0.5rem',
            }}
          >
            {loading ? 'Authenticating...' : 'Sign In'} <ArrowRight size={16} />
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '1.75rem', fontSize: '0.85rem', color: '#94a3b8' }}>
          New student dancer?{' '}
          <Link href="/register" style={{ color: '#8b5cf6', fontWeight: 600 }}>
            Register here
          </Link>
        </div>
      </div>

      {forgotOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div className="glass-card" style={{ width: '100%', maxWidth: '420px', padding: '2rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginBottom: '0.4rem' }}>
              Reset Password
            </h2>
            <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: '1rem' }}>
              {resetStep === 'request'
                ? 'Enter your registered email address to request a 6-digit reset code.'
                : 'Enter the 6-digit verification code and your new password.'}
            </p>

            {resetErr && (
              <div style={{ padding: '0.65rem', borderRadius: '8px', background: 'rgba(239,68,68,0.15)', color: '#fca5a5', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                {resetErr}
              </div>
            )}
            {resetMsg && (
              <div style={{ padding: '0.65rem', borderRadius: '8px', background: 'rgba(16,185,129,0.15)', color: '#6ee7b7', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                {resetMsg}
              </div>
            )}

            {resetStep === 'request' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setResetErr('');
                  setResetMsg('');
                  setResetLoading(true);
                  try {
                    const res = await fetch('/api/auth/forgot-password', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'request', email: resetEmail }),
                    });
                    const data = await res.json();
                    if (!data.success) throw new Error(data.message);
                    setResetMsg(
                      data.verificationCode
                        ? `${data.message} Code: ${data.verificationCode}`
                        : data.message
                    );
                    setResetStep('reset');
                  } catch (err) {
                    setResetErr(err.message);
                  } finally {
                    setResetLoading(false);
                  }
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
              >
                <input
                  type="email"
                  required
                  className="form-input"
                  placeholder="Registered email address"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                />
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setForgotOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" disabled={resetLoading} className="btn btn-primary">
                    {resetLoading ? 'Sending...' : 'Send Code'}
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setResetErr('');
                  setResetLoading(true);
                  try {
                    const res = await fetch('/api/auth/forgot-password', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'reset',
                        email: resetEmail,
                        code: resetCode,
                        newPassword,
                      }),
                    });
                    const data = await res.json();
                    if (!data.success) throw new Error(data.message);
                    setResetMsg(data.message);
                    setTimeout(() => setForgotOpen(false), 1500);
                  } catch (err) {
                    setResetErr(err.message);
                  } finally {
                    setResetLoading(false);
                  }
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
              >
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="6-digit verification code"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  className="form-input"
                  placeholder="New password (min 6 characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setForgotOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" disabled={resetLoading} className="btn btn-primary">
                    {resetLoading ? 'Updating...' : 'Reset Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
