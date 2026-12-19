import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

interface Point {
  x: number;
  y: number;
}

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

// Reactive background: particles flee the cursor, link to it, and burst on click
(() => {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none";
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const context: CanvasRenderingContext2D = ctx;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouse: Point = { x: -999, y: -999 }, glow: Point = { x: innerWidth / 2, y: innerHeight / 3 };
  let w = 0, h = 0;
  let dots: Particle[] = [];
  let rings: Ring[] = [];

  function resize() {
    const d = devicePixelRatio || 1;
    w = innerWidth; h = innerHeight;
    canvas.width = w * d; canvas.height = h * d;
    context.setTransform(d, 0, 0, d, 0, 0);
    dots = Array.from({ length: Math.min(150, Math.round(w * h / 11000)) }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: 0, vy: 0, dx: Math.random() * .5 - .25, dy: Math.random() * .5 - .25,
      r: Math.random() * 1.6 + .8, hue: Math.random() < .5 ? 258 : 188
    }));
    if (still) draw();
  }

  function line(a: Point, b: Point, alpha: number) {
    context.strokeStyle = `rgba(150,140,255,${alpha})`;
    context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke();
  }

  function draw() {
    context.clearRect(0, 0, w, h);
    if (mouse.x > -999) { glow.x += (mouse.x - glow.x) * .08; glow.y += (mouse.y - glow.y) * .08; }
    const g = context.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, 320);
    g.addColorStop(0, "rgba(139,92,246,.28)"); g.addColorStop(1, "rgba(139,92,246,0)");
    context.fillStyle = g; context.fillRect(0, 0, w, h);
    dots.forEach((p, i) => {
      const mx = p.x - mouse.x, my = p.y - mouse.y, dist = Math.hypot(mx, my) || 1;
      if (dist < 130) { const force = (130 - dist) / 130; p.vx += mx / dist * force * .7; p.vy += my / dist * force * .7; }
      p.vx *= .93; p.vy *= .93;
      p.x = (p.x + p.dx + p.vx + w) % w;
      p.y = (p.y + p.dy + p.vy + h) % h;
      if (dist < 220) line(p, mouse, (1 - dist / 220) * .8);
      for (let j = i + 1; j < dots.length; j++) {
        const d = Math.hypot(p.x - dots[j].x, p.y - dots[j].y);
        if (d < 100) line(p, dots[j], (1 - d / 100) * .3);
      }
      context.fillStyle = `hsl(${p.hue} 90% 70%)`;
      context.beginPath(); context.arc(p.x, p.y, p.r, 0, 7); context.fill();
    });
    rings = rings.filter(r => r.a > .02);
    rings.forEach(r => {
      r.size += 7; r.a *= .94;
      context.strokeStyle = `rgba(34,211,238,${r.a})`;
      context.beginPath(); context.arc(r.x, r.y, r.size, 0, 7); context.stroke();
    });
  }
  addEventListener("resize", resize);
  if (!still) {
    addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });
    addEventListener("pointerdown", e => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      rings.push({ x: e.clientX, y: e.clientY, size: 0, a: .8 });
      dots.forEach(p => {
        const dx = p.x - e.clientX, dy = p.y - e.clientY, d = Math.hypot(dx, dy) || 1;
        if (d < 260) { p.vx += dx / d * 12 * (1 - d / 260); p.vy += dy / d * 12 * (1 - d / 260); }
      });
    });
    const away = () => { mouse.x = mouse.y = -999; };
    document.documentElement.addEventListener("pointerleave", away);
    addEventListener("pointerup", e => { if (e.pointerType === "touch") away(); });
    addEventListener("pointercancel", away);
  }
  resize();
  if (!still) (function loop() { draw(); requestAnimationFrame(loop); })();
})();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
