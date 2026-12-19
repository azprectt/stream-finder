import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

type Point = { x: number; y: number };

interface Particle extends Point {
  vx: number;
  vy: number;
  dx: number;
  dy: number;
  r: number;
  hue: number;
}

interface Ring extends Point {
  size: number;
  a: number;
}

// Reactive background: particles flee the cursor, link to it, and burst on click.
(() => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
  document.body.prepend(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  const context: CanvasRenderingContext2D = ctx;

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse: Point = { x: -999, y: -999 };
  const glow: Point = { x: window.innerWidth / 2, y: window.innerHeight / 3 };
  let w = 0;
  let h = 0;
  let dots: Particle[] = [];
  let rings: Ring[] = [];

  function resize(): void {
    const d = window.devicePixelRatio || 1;
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * d;
    canvas.height = h * d;
    context.setTransform(d, 0, 0, d, 0, 0);

    const count = Math.min(150, Math.round((w * h) / 11000));
    dots = Array.from({ length: count }, (): Particle => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: 0,
      vy: 0,
      dx: Math.random() * 0.5 - 0.25,
      dy: Math.random() * 0.5 - 0.25,
      r: Math.random() * 1.6 + 0.8,
      hue: Math.random() < 0.5 ? 258 : 188
    }));

    if (still) draw();
  }

  function line(a: Point, b: Point, alpha: number): void {
    context.strokeStyle = `rgba(150,140,255,${alpha})`;
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.stroke();
  }

  function draw(): void {
    context.clearRect(0, 0, w, h);
    if (mouse.x > -999) {
      glow.x += (mouse.x - glow.x) * 0.08;
      glow.y += (mouse.y - glow.y) * 0.08;
    }

    const gradient = context.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, 320);
    gradient.addColorStop(0, 'rgba(139,92,246,.28)');
    gradient.addColorStop(1, 'rgba(139,92,246,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, w, h);

    dots.forEach((particle, index) => {
      const mx = particle.x - mouse.x;
      const my = particle.y - mouse.y;
      const distance = Math.hypot(mx, my) || 1;

      if (distance < 130) {
        const force = (130 - distance) / 130;
        particle.vx += (mx / distance) * force * 0.7;
        particle.vy += (my / distance) * force * 0.7;
      }

      particle.vx *= 0.93;
      particle.vy *= 0.93;
      particle.x = (particle.x + particle.dx + particle.vx + w) % w;
      particle.y = (particle.y + particle.dy + particle.vy + h) % h;

      if (distance < 220) line(particle, mouse, (1 - distance / 220) * 0.8);

      for (let next = index + 1; next < dots.length; next += 1) {
        const other = dots[next];
        const separation = Math.hypot(particle.x - other.x, particle.y - other.y);
        if (separation < 100) line(particle, other, (1 - separation / 100) * 0.3);
      }

      context.fillStyle = `hsl(${particle.hue} 90% 70%)`;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
      context.fill();
    });

    rings = rings.filter((ring) => ring.a > 0.02);
    rings.forEach((ring) => {
      ring.size += 7;
      ring.a *= 0.94;
      context.strokeStyle = `rgba(34,211,238,${ring.a})`;
      context.beginPath();
      context.arc(ring.x, ring.y, ring.size, 0, Math.PI * 2);
      context.stroke();
    });
  }

  window.addEventListener('resize', resize);

  if (!still) {
    window.addEventListener('pointermove', (event: PointerEvent) => {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
    });

    window.addEventListener('pointerdown', (event: PointerEvent) => {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      rings.push({ x: event.clientX, y: event.clientY, size: 0, a: 0.8 });

      dots.forEach((particle) => {
        const dx = particle.x - event.clientX;
        const dy = particle.y - event.clientY;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < 260) {
          particle.vx += (dx / distance) * 12 * (1 - distance / 260);
          particle.vy += (dy / distance) * 12 * (1 - distance / 260);
        }
      });
    });

    const moveAway = (): void => {
      mouse.x = -999;
      mouse.y = -999;
    };

    document.documentElement.addEventListener('pointerleave', moveAway);
    window.addEventListener('pointerup', (event: PointerEvent) => {
      if (event.pointerType === 'touch') moveAway();
    });
    window.addEventListener('pointercancel', moveAway);

    const animate = (): void => {
      draw();
      window.requestAnimationFrame(animate);
    };
    window.requestAnimationFrame(animate);
  }

  resize();
})();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('The #root element was not found in index.html.');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
