export default function Loading() {
  return (
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
      }}
    >
      <div
        style={{
          width: '48px',
          height: '48px',
          borderRadius: '50%',
          border: '3px solid rgba(255, 255, 255, 0.2)',
          borderTopColor: '#FFFFFF',
          animation: 'spin 0.8s linear infinite',
        }}
      />
      <div style={{ color: '#FFFFFF', fontSize: '0.95rem', fontWeight: 600, letterSpacing: '0.5px' }}>
        Opening Dance Academy...
      </div>
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
