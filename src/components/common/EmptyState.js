import { isValidElement } from 'react';

export default function EmptyState({ icon = '🩰', title = 'No Data Found', message = 'There are no items recorded yet.' }) {
  const isComponent =
    typeof icon === 'function' ||
    (typeof icon === 'object' && icon !== null && !isValidElement(icon) && (Boolean(icon.render) || Boolean(icon.$$typeof)));
  const IconComp = isComponent ? icon : null;

  return (
    <div className="glass-card" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem', display: 'flex', justifyContent: 'center' }}>
        {IconComp ? <IconComp size={44} color="#a78bfa" /> : icon}
      </div>
      <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginBottom: '0.4rem' }}>{title}</h3>
      <p style={{ color: '#94a3b8', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto' }}>{message}</p>
    </div>
  );
}
