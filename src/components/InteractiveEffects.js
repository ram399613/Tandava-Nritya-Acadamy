'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export default function InteractiveEffects() {
  const pathname = usePathname();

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

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const revealAll = () => {
      document.querySelectorAll('.reveal-section, .reveal-card').forEach((el) => {
        el.classList.add('is-visible');
      });
    };

    if (prefersReduced || !('IntersectionObserver' in window)) {
      revealAll();
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    );

    const observeTargets = () => {
      document.querySelectorAll('.reveal-section:not(.is-visible), .reveal-card:not(.is-visible)').forEach((el) => {
        io.observe(el);
      });
    };

    observeTargets();

    const mo = new MutationObserver(() => {
      observeTargets();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  return null;
}
