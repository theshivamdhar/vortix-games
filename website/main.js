(() => {
  const $ = (s, el = document) => el.querySelector(s), all = (s) => document.querySelectorAll(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(pointer: fine)').matches;
  document.documentElement.classList.add('js');
  all('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));

  // menu, scroll bar, and a header that steps aside on the way down
  const nav = $('.nav'), burger = $('.burger'), bar = $('.progress');
  const menu = (open) => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
  burger.onclick = () => menu(!nav.classList.contains('open'));
  all('.nav nav a').forEach((a) => a.addEventListener('click', () => menu(false)));
  let last = 0;
  addEventListener('scroll', () => {
    bar.style.transform = `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`;
    nav.classList.toggle('hide', scrollY > last && scrollY > 300);
    last = scrollY;
  }, { passive: true });

  const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.12 });
  all('.reveal').forEach((el) => seen.observe(el));

  if (fine && !calm) {
    all('.tilt').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', `${(x - 0.5) * 9}deg`); el.style.setProperty('--rx', `${(0.5 - y) * 9}deg`);
        el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`);
      });
      el.addEventListener('pointerleave', () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); });
    });
    all('.magnet').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--x', `${(e.clientX - r.left - r.width / 2) * 0.16}px`); el.style.setProperty('--y', `${(e.clientY - r.top - r.height / 2) * 0.3}px`);
      });
      el.addEventListener('pointerleave', () => { el.style.removeProperty('--x'); el.style.removeProperty('--y'); });
    });
  }

  // the vortex behind the headline: stars circling inwards; drawn only while it is on screen
  const canvas = $('#vortex');
  if (canvas) {
    const g = canvas.getContext('2d'), stars = [], mouse = { x: 0, y: 0 };
    let w, h, on = true, frame = 0;
    const born = (s = {}) => Object.assign(s, { a: Math.random() * 7, r: 40 + Math.random() * Math.hypot(w, h) * 0.6, v: 0.4 + Math.random(), c: ['#a855f7', '#22d3ee', '#ff4d8d', '#ffffff'][Math.floor(Math.random() * 4)] });
    const size = () => {
      const d = Math.min(devicePixelRatio, 1.5);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * d; canvas.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
      stars.length = 0;
      for (let i = 0; i < Math.min(240, w / 5); i++) stars.push(born());
      if (calm) draw();
    };
    const draw = () => {
      g.clearRect(0, 0, w, h);
      const cx = w * 0.68 + mouse.x * 30, cy = h * 0.46 + mouse.y * 30;
      g.lineCap = 'round';
      for (const s of stars) {
        const before = s.a;
        s.a += (s.v * 0.9) / Math.sqrt(s.r + 60);
        s.r -= s.v * 0.55;
        if (s.r < 30) born(s);
        g.strokeStyle = s.c; g.globalAlpha = Math.min(0.75, s.r / 500 + 0.12); g.lineWidth = s.v * 1.5;
        g.beginPath(); g.ellipse(cx, cy, s.r, s.r * 0.72, -0.25, before - 0.05, s.a); g.stroke();
      }
      g.globalAlpha = 1;
    };
    const loop = () => { draw(); frame = on && !document.hidden ? requestAnimationFrame(loop) : 0; };
    const wake = () => { if (!calm && !frame && on && !document.hidden) frame = requestAnimationFrame(loop); };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });
    addEventListener('resize', () => { if (canvas.clientWidth !== w) size(); });
    size(); wake();
  }

  // track pictures on the game page
  const big = $('.viewer > img');
  all('[data-shot]').forEach((b) => (b.onclick = () => {
    all('[data-shot]').forEach((o) => o.setAttribute('aria-pressed', o === b));
    big.classList.add('swap');
    setTimeout(() => { big.onload = () => big.classList.remove('swap'); big.src = b.dataset.shot; big.alt = `${b.textContent} track in Aura Racer`; }, 220);
  }));

  // feedback
  const box = $('#feedback'), form = $('form', box), note = $('.note', box);
  const open = (game) => { menu(false); note.textContent = ''; if (game) form.game.value = game; box.showModal(); };
  all('[data-feedback]').forEach((b) => (b.onclick = () => open(b.dataset.feedback)));
  $('.x', box).onclick = () => box.close();
  box.onclick = (e) => { if (e.target === box) box.close(); };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!window.FEEDBACK_URL) {
      const text = `Vortix Games feedback\nGame: ${data.game}\nMood: ${data.mood}\n${data.message}`;
      try { await navigator.clipboard.writeText(text); note.textContent = 'Sending is not set up yet. Your message is copied, so you can paste it to us.'; }
      catch { note.textContent = 'Sending is not set up yet. Please copy your message and send it to us.'; }
      return;
    }
    note.textContent = 'Sending…';
    try {
      const res = await fetch(window.FEEDBACK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
      if (!res.ok) throw new Error(res.status);
      form.reset(); note.textContent = 'Got it. Thank you!';
    } catch { note.textContent = 'That did not send. Check your internet and try again.'; }
  };
  const asked = new URLSearchParams(location.search).get('feedback');
  if (asked) open(asked);
})();
