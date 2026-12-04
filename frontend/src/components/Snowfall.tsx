import React, { useEffect, useRef } from 'react';

/** Yengil qor yog'ishi (canvas). Harakat kamaytirilgan rejimda va sahifa yashirin bo'lganda to'xtaydi. */
export const Snowfall: React.FC = () => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let raf = 0;
    let running = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const COUNT = window.innerWidth < 500 ? 24 : 40;

    const flakes = Array.from({ length: COUNT }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 2.2,
      s: 0.4 + Math.random() * 0.6,
      p: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let last = performance.now();
    const frame = (t: number) => {
      if (!running) return;
      const dt = Math.min(48, t - last) / 16.7;
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const f of flakes) {
        f.y += f.s * dt * 0.0011; // ~15-40 soniyada ekranni kesib o'tadi
        f.p += 0.01 * dt;
        f.x += Math.sin(f.p) * 0.0003 * dt;
        if (f.y > 1.02) {
          f.y = -0.02;
          f.x = Math.random();
        }
        const cx = f.x * w;
        const cy = f.y * h;
        if (f.r > 2) {
          // katta parchalar: olti qirrali qor yulduzchasi
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let a = 0; a < 3; a++) {
            const ang = f.p * 0.3 + (a * Math.PI) / 3;
            const dx = Math.cos(ang) * f.r * 1.9;
            const dy = Math.sin(ang) * f.r * 1.9;
            ctx.moveTo(cx - dx, cy - dy);
            ctx.lineTo(cx + dx, cy + dy);
          }
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(cx, cy, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onVis = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', resize);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, zIndex: 30, pointerEvents: 'none' }}
    />
  );
};
