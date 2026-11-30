'use client';

import { useEffect, useState, useRef } from 'react';
import { Volume2, VolumeX, Sparkles, Flame } from 'lucide-react';

export default function InteractiveEffects() {
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [particles, setParticles] = useState([]);
  const [embers, setEmbers] = useState([]);
  const audioCtxRef = useRef(null);

  const playGhungrooSound = () => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume();
      }
      if (!ctx) return;

      const frequencies = [880, 1320, 1760, 2400, 3100];
      frequencies.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 60, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.95, ctx.currentTime + 0.16);

        gain.gain.setValueAtTime(0.035, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 0.19);
      });
    } catch (_) {}
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applySavedSettings = () => {
      const savedOpacity = localStorage.getItem('tandava_opacity') || '10';
      const savedBlur = localStorage.getItem('tandava_blur') || '4';
      const savedTheme = localStorage.getItem('tandava_theme') || 'violet';

      const alpha = (Number(savedOpacity) / 100).toFixed(2);
      document.documentElement.style.setProperty('--glass-bg', `rgba(0, 0, 0, ${alpha})`);
      document.documentElement.style.setProperty('--glass-blur', `${savedBlur}px`);

      const themePalettes = {
        monochrome: { primary: '#FFFFFF', gradient: 'linear-gradient(135deg, #FFFFFF 0%, #D9D9D9 100%)', glow: 'rgba(255, 255, 255, 0.25)' },
      };

      const theme = themePalettes.monochrome;
      document.documentElement.style.setProperty('--accent-primary', theme.primary);
      document.documentElement.style.setProperty('--accent-gradient', theme.gradient);
      document.documentElement.style.setProperty('--accent-glow', theme.glow);
    };

    applySavedSettings();
    window.addEventListener('tandava_settings_updated', applySavedSettings);
    return () => window.removeEventListener('tandava_settings_updated', applySavedSettings);
  }, []);

  useEffect(() => {
    const initialEmbers = Array.from({ length: 14 }).map((_, i) => ({
      id: i,
      left: Math.random() * 100,
      size: 2 + Math.random() * 4,
      duration: 10 + Math.random() * 15,
      delay: Math.random() * 8,
      color: ['#FFFFFF', '#D9D9D9', '#C0C0C0'][Math.floor(Math.random() * 3)],
    }));
    setEmbers(initialEmbers);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (e.target.closest('#sound-toggle-btn')) return;

      playGhungrooSound();

      const { clientX: x, clientY: y } = e;
      const count = 8;
      const newSparks = [];

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5);
        const distance = 40 + Math.random() * 50;
        const color = ['#FFFFFF', '#D9D9D9', '#C0C0C0'][Math.floor(Math.random() * 3)];
        const size = 4 + Math.random() * 6;

        newSparks.push({
          id: Math.random() + Date.now(),
          x,
          y,
          dx: Math.cos(angle) * distance,
          dy: Math.sin(angle) * distance,
          color,
          size,
        });
      }

      newSparks.push({
        id: Math.random() + Date.now(),
        x,
        y,
        isRipple: true,
      });

      setParticles((prev) => [...prev.slice(-35), ...newSparks]);

      setTimeout(() => {
        setParticles((prev) => prev.filter((p) => !newSparks.includes(p)));
      }, 700);
    };

    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [soundEnabled]);

  return (
    <>
      {}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 1,
          overflow: 'hidden',
        }}
      >
        {embers.map((emb) => (
          <span
            key={emb.id}
            style={{
              position: 'absolute',
              bottom: '-10px',
              left: `${emb.left}%`,
              width: `${emb.size}px`,
              height: `${emb.size}px`,
              borderRadius: '50%',
              backgroundColor: emb.color,
              boxShadow: `0 0 ${emb.size * 2}px ${emb.color}, 0 0 ${emb.size * 4}px ${emb.color}`,
              opacity: 0.6,
              animation: `emberRise ${emb.duration}s infinite linear`,
              animationDelay: `${emb.delay}s`,
            }}
          />
        ))}
      </div>

      {}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 99999,
          overflow: 'hidden',
        }}
      >
        {particles.map((p) => {
          if (p.isRipple) {
            return (
              <span
                key={p.id}
                style={{
                  position: 'absolute',
                  left: p.x,
                  top: p.y,
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  transform: 'translate(-50%, -50%)',
                  border: '2px solid rgba(255, 255, 255, 0.85)',
                  boxShadow: '0 0 25px rgba(255, 255, 255, 0.55), inset 0 0 12px rgba(217, 217, 217, 0.45)',
                  animation: 'rippleWave 0.7s cubic-bezier(0.1, 0.8, 0.3, 1) forwards',
                }}
              />
            );
          }

          return (
            <span
              key={p.id}
              style={{
                position: 'absolute',
                left: p.x,
                top: p.y,
                width: `${p.size}px`,
                height: `${p.size}px`,
                borderRadius: '50%',
                backgroundColor: p.color,
                boxShadow: `0 0 14px ${p.color}, 0 0 24px ${p.color}`,
                transform: 'translate(-50%, -50%)',
                animation: `sparkleFly 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards`,
                '--dx': `${p.dx}px`,
                '--dy': `${p.dy}px`,
              }}
            />
          );
        })}
      </div>

      {}
      <div
        style={{
          position: 'fixed',
          bottom: '1.25rem',
          right: '1.25rem',
          zIndex: 9999,
        }}
      >
        <button
          id="sound-toggle-btn"
          onClick={() => setSoundEnabled((prev) => !prev)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.45rem 0.9rem',
            borderRadius: '9999px',
            background: soundEnabled
              ? '#FFFFFF'
              : '#1A1A1A',
            color: soundEnabled ? '#000000' : '#FFFFFF',
            border: soundEnabled
              ? '1px solid #FFFFFF'
              : '1px solid rgba(255, 255, 255, 0.25)',
            boxShadow: soundEnabled
              ? '0 0 25px rgba(255, 255, 255, 0.4), 0 4px 15px rgba(0,0,0,0.4)'
              : '0 4px 15px rgba(0, 0, 0, 0.3)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'all 0.25s ease',
          }}
          title="Toggle Indian Dance Ghungroo Click Sound & Cosmic FX"
        >
          {soundEnabled ? (
            <>
              <Volume2 size={15} color="#FFFFFF" />
              <span>Ghungroo Bells: ON</span>
              <Sparkles size={13} color="#D9D9D9" />
            </>
          ) : (
            <>
              <VolumeX size={15} />
              <span>Studio FX: OFF</span>
              <Sparkles size={13} style={{ opacity: 0.5 }} />
            </>
          )}
        </button>
      </div>

      <style jsx global>{`
        @keyframes rippleWave {
          0% {
            width: 10px;
            height: 10px;
            opacity: 1;
            transform: translate(-50%, -50%) scale(1);
          }
          100% {
            width: 130px;
            height: 130px;
            opacity: 0;
            transform: translate(-50%, -50%) scale(1.6);
          }
        }

        @keyframes sparkleFly {
          0% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1);
          }
          100% {
            opacity: 0;
            transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.2);
          }
        }

        @keyframes emberRise {
          0% {
            transform: translateY(0) scale(0.8);
            opacity: 0;
          }
          20% {
            opacity: 0.8;
          }
          80% {
            opacity: 0.6;
          }
          100% {
            transform: translateY(-105vh) scale(1.3) translateX(25px);
            opacity: 0;
          }
        }
      `}</style>
    </>
  );
}
