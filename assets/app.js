/* CovidWatch Analytics – client-side enhancements */

/* ── Animated number counter ─────────────────────────────────────── */
function animateCounter(el, target, duration) {
  const start = performance.now();
  const from  = 0;
  const fmt   = Intl.NumberFormat('en-US');

  function step(now) {
    const elapsed  = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease-out quint
    const ease = 1 - Math.pow(1 - progress, 5);
    const current = Math.round(from + (target - from) * ease);
    el.textContent = fmt.format(current);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* Run counters on any element with data-count attribute */
function initCounters() {
  document.querySelectorAll('[data-count]').forEach(el => {
    const target = parseFloat(el.getAttribute('data-count'));
    animateCounter(el, target, 1800);
  });
}

/* ── Intersection Observer for fade-in cards ─────────────────────── */
function initFadeIn() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity    = '1';
        entry.target.style.transform  = 'translateY(0)';
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  document.querySelectorAll('.glass-card, .kpi-card').forEach(el => {
    el.style.opacity   = '0';
    el.style.transform = 'translateY(18px)';
    el.style.transition = 'opacity 0.55s cubic-bezier(0.16,1,0.3,1), transform 0.55s cubic-bezier(0.16,1,0.3,1)';
    io.observe(el);
  });
}

/* ── Animated stat bars ──────────────────────────────────────────── */
function initStatBars() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const fill = entry.target.querySelector('.stat-bar-fill');
        if (fill) {
          const target = fill.getAttribute('data-width') || '0%';
          fill.style.width = '0%';
          setTimeout(() => { fill.style.width = target; }, 100);
        }
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.stat-bar-wrapper').forEach(el => io.observe(el));
}

/* ── Particle canvas background ─────────────────────────────────── */
function initParticles() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  for (let i = 0; i < 60; i++) {
    particles.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.4 + 0.3,
      dx: (Math.random() - 0.5) * 0.18,
      dy: (Math.random() - 0.5) * 0.18,
      o: Math.random() * 0.5 + 0.1,
    });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,229,255,${p.o})`;
      ctx.fill();
      p.x += p.dx; p.y += p.dy;
      if (p.x < 0 || p.x > W) p.dx *= -1;
      if (p.y < 0 || p.y > H) p.dy *= -1;
    });

    // Draw connections
    particles.forEach((a, i) => {
      particles.slice(i + 1).forEach(b => {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 120) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(0,229,255,${0.06 * (1 - d / 120)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      });
    });
    requestAnimationFrame(draw);
  }
  draw();
}

/* ── Dash Clientside Callbacks helper ───────────────────────────── */
window.dash_clientside = window.dash_clientside || {};
window.dash_clientside.clientside = {
  trigger_animations: function(n) {
    setTimeout(() => {
      initFadeIn();
      initStatBars();
      initCounters();
    }, 150);
    return window.dash_clientside.no_update;
  }
};

/* ── Boot ────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  initFadeIn();
  initStatBars();
  initCounters();
});

/* Re-run on Dash page updates */
if (window.MutationObserver) {
  const observer = new MutationObserver(() => {
    initFadeIn();
    initStatBars();
    initCounters();
  });
  observer.observe(document.body, { childList: true, subtree: true });
}
