// Hero motion for mcptape: a cassette whose tape you scrub with the pointer; a click injects a "chaos" glitch.
(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'site-motion';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;border-radius:inherit';
  hero.style.position = 'relative';
  hero.style.isolation = 'isolate';
  hero.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0.5, y: 0.5, inside: false };
  let w = 0, h = 0, raf = 0, visible = true, t = 0;
  const color = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#f2b84b';

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = hero.clientWidth; h = hero.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  // --- subject-specific state and drawing ---
  let spin = 0, speed = 0.02, glitch = 0;
  const frames = Array.from({ length: 18 }, (_, i) => ({ x: i / 18, ok: Math.random() > 0.2 }));

  function draw() {
    const accent = color('--accent'), alt = color('--accent2'), bad = color('--bad') || '#f87171';
    ctx.clearRect(0, 0, w, h);
    const target = pointer.inside ? (pointer.x - 0.5) * 0.16 : 0.02;
    speed += (target - speed) * 0.05;
    spin += speed;
    if (glitch > 0) glitch -= 1;
    const r = Math.min(h * 0.22, 70), cy = h * 0.5, left = w - r * 5.2, right = w - r * 1.6;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 2;
    ctx.strokeStyle = accent;
    for (const cx of [left, right]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 3; k++) {
        const a = spin + k * (Math.PI * 2 / 3);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); ctx.stroke();
      }
    }
    // tape running between the reels, made of recorded JSON-RPC frames
    const y = cy + r + 14;
    ctx.beginPath(); ctx.moveTo(left, cy + r); ctx.lineTo(left + 8, y); ctx.lineTo(right - 8, y); ctx.lineTo(right, cy + r); ctx.stroke();
    for (const f of frames) {
      f.x = (f.x + speed * 0.05 + 1) % 1;
      const fx = left + 8 + f.x * (right - left - 16);
      const shake = glitch && !f.ok ? (Math.random() - 0.5) * 10 : 0;
      ctx.fillStyle = glitch && !f.ok ? bad : (f.ok ? accent : alt);
      ctx.globalAlpha = glitch && !f.ok ? 0.55 : 0.22;
      ctx.fillRect(fx - 3 + shake, y - 6, 6, 12);
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    raf = 0;
    if (!visible || document.hidden || reduced.matches) return;
    t++; draw();
    raf = requestAnimationFrame(loop);
  }
  const start = () => { if (!raf) raf = requestAnimationFrame(loop); };

  hero.addEventListener('pointermove', e => {
    const b = hero.getBoundingClientRect();
    pointer.x = (e.clientX - b.left) / b.width; pointer.y = (e.clientY - b.top) / b.height; pointer.inside = true;
  });
  hero.addEventListener('pointerleave', () => { pointer.inside = false; });
  hero.addEventListener('pointerdown', () => { glitch = 40; frames.forEach(f => { f.ok = Math.random() > 0.3; }); if (reduced.matches) draw(); });
  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(hero);
  document.addEventListener('visibilitychange', start);
  reduced.addEventListener('change', () => { draw(); start(); });
  resize(); start();
})();
