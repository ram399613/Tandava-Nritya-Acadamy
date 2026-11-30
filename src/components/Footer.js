'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Footer() {
  const pathname = usePathname();

  if (
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/instructor') ||
    pathname?.startsWith('/student')
  ) {
    return null;
  }

  return (
    <footer
      style={{
        borderTop: '1px solid rgba(255, 255, 255, 0.2)',
        background: '#000000',
        padding: '4rem 2rem 2rem',
        marginTop: 'auto',
      }}
    >
      <div
        style={{
          maxWidth: '1280px',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '2.5rem',
          marginBottom: '2.5rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#FFFFFF',
                color: '#000000',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: '0.85rem',
              }}
            >
              DA
            </div>
            <span style={{ fontWeight: '800', fontSize: '1.2rem', color: '#FFFFFF' }}>Dance Academy</span>
          </div>
          <p style={{ color: '#C0C0C0', fontSize: '0.88rem', lineHeight: '1.6' }}>
            A unified classical and contemporary dance conservatory uniting master instruction, real-time timetable synchronization, live attendance, and tuition management.
          </p>
        </div>

        <div>
          <h4 style={{ color: '#FFFFFF', fontSize: '0.95rem', fontWeight: 700, marginBottom: '1rem' }}>
            Dance Categories
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.86rem', color: '#C0C0C0' }}>
            <span>Urban Hip-Hop & Breaking</span>
            <span>Classical Ballet & Pointe</span>
            <span>Contemporary Floorwork</span>
            <span>Salsa & Latin Ballroom</span>
            <span>Bharatanatyam Heritage</span>
          </div>
        </div>

        <div>
          <h4 style={{ color: '#FFFFFF', fontSize: '0.95rem', fontWeight: 700, marginBottom: '1rem' }}>
            Portals & Access
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.86rem' }}>
            <Link href="/courses" style={{ color: '#C0C0C0' }}>Course Catalog</Link>
            <Link href="/login" style={{ color: '#C0C0C0' }}>Dancer Portal</Link>
            <Link href="/login" style={{ color: '#C0C0C0' }}>Faculty Instructor Login</Link>
            <Link href="/login" style={{ color: '#C0C0C0' }}>Administration Office</Link>
          </div>
        </div>

        <div>
          <h4 style={{ color: '#FFFFFF', fontSize: '0.95rem', fontWeight: 700, marginBottom: '1rem' }}>
            Campus & Studios
          </h4>
          <p style={{ color: '#C0C0C0', fontSize: '0.86rem', lineHeight: '1.6' }}>
            Dance Academy Conservatory Campus<br />
            Phagwara, Punjab, India<br />
            Phone: +91 91777-0999<br />
            Email: contact@danceacademy.com
          </p>
        </div>
      </div>

      <div
        style={{
          maxWidth: '1280px',
          margin: '0 auto',
          borderTop: '1px solid rgba(255, 255, 255, 0.12)',
          paddingTop: '1.5rem',
          textAlign: 'center',
          fontSize: '0.82rem',
          color: '#C0C0C0',
        }}
      >
        © {new Date().getFullYear()} Dance Academy. All rights reserved. Classical & Contemporary Dance Conservatory.
      </div>
    </footer>
  );
}
