'use client';

import { useEffect } from 'react';

export default function InteractiveEffects() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applySavedSettings = () => {
      const savedOpacity = localStorage.getItem('tandava_opacity') || '10';
      const savedBlur = localStorage.getItem('tandava_blur') || '4';

      const alpha = (Number(savedOpacity) / 100).toFixed(2);
      document.documentElement.style.setProperty('--glass-bg', `rgba(0, 0, 0, ${alpha})`);
      document.documentElement.style.setProperty('--glass-blur', `${savedBlur}px`);
    };

    applySavedSettings();
    window.addEventListener('tandava_settings_updated', applySavedSettings);
    return () => window.removeEventListener('tandava_settings_updated', applySavedSettings);
  }, []);

  return null;
}
