/* Sunborne — The Crossing
   2D coastal runner. Canvas 2D + Web Audio. No dependencies. */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- audio (synthesised drums) ---------------- */
  const Sound = {
    ctx: null, muted: false, master: null,
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    env(node, peak, decay) {
      const g = this.ctx.createGain();
      const t = this.ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      node.connect(g); g.connect(this.master);
      return g;
    },
    kick() {
      if (this.muted) return; this.init(); this.resume();
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, this.ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(46, this.ctx.currentTime + 0.20);
      this.env(o, 0.9, 0.22);
      o.start(); o.stop(this.ctx.currentTime + 0.24);
    },
    shaker() {
      if (this.muted) return; this.init(); this.resume();
      if (!this.ctx) return;
      const len = 0.09, buf = this.ctx.createBuffer(1, this.ctx.sampleRate * len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = this.ctx.createBufferSource(); s.buffer = buf;
      const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5200;
      s.connect(f);
      this.env(f, 0.16, len);
      s.start();
    },
    chime(base) {
      if (this.muted) return; this.init(); this.resume();
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = base || 880;
      this.env(o, 0.16, 0.20);
      o.start(); o.stop(this.ctx.currentTime + 0.22);
    },
    thud() {
      if (this.muted) return; this.init(); this.resume();
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(220, this.ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + 0.35);
      this.env(o, 0.5, 0.4);
      o.start(); o.stop(this.ctx.currentTime + 0.42);
    }
  };

  /* ---------------- canvas ---------------- */
  const cv = $('stage');
  const ctx = cv.getContext('2d', { alpha: false });
  let W = 0, H = 0, DPR = 1, groundY = 0, unit = 1, VW = 0, OX = 0;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // portrait playfield: on wide screens keep a phone-shaped column centred
    VW = Math.min(W, H * 0.5625);
    OX = (W - VW) / 2;
    groundY = H * 0.780;
    unit = Math.min(W, H) / 290;      // scale factor for drawn sprites
  }
  window.addEventListener('resize', resize);

  /* ---------------- state ---------------- */
  const P = {
    x: 0, y: 0, vy: 0, onGround: true, jumpHeld: false, holdT: 0,
    runT: 0, alive: true
  };

  const G = {
    cam: 0, speed: 300, targetSpeed: 300, phase: 'title',
    obstacles: [], pickups: [], particles: [], palms: [],
    shells: 0, glyphs: 0, spirit: 0, spiritT: 0, meters: 0,
    best: Number(localStorage.getItem('crossing.best') || 0),
    nextSpawn: 0, nextPickup: 0, shake: 0, time: 0
  };

  const GRAV = () => 3200 * (H / 800);
  const JUMP = () => -1020 * (H / 800);

  function reset() {
    G.cam = 0; G.speed = 300; G.phase = 'run';
    G.obstacles = []; G.pickups = []; G.particles = [];
    G.shells = 0; G.glyphs = 0; G.spirit = 0; G.spiritT = 0;
    G.meters = 0; G.nextSpawn = 900; G.nextPickup = 260; G.shake = 0;
    P.y = 0; P.vy = 0; P.onGround = true; P.alive = true; P.holdT = 0;
    $('title').hidden = true; $('over').hidden = true;
    updatePips(); updateHUD();
  }

  /* ---------------- input ---------------- */
  function press() {
    Sound.init(); Sound.resume();
    if (G.phase !== 'run') return;
    if (P.onGround) {
      P.vy = JUMP();
      P.onGround = false;
      P.jumpHeld = true; P.holdT = 0;
      Sound.kick();
      burst(P.x, 0, 8, '#f0c78a');
    }
  }
  function release() { P.jumpHeld = false; }

  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); }, { passive: false });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); press(); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') release();
  });

  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Enter' || e.code === 'Space') && G.phase !== 'run') {
      e.preventDefault();
      if (!$('title').hidden) $('btnStart').click();
      else if (!$('over').hidden) $('btnAgain').click();
    }
  });

  /* ---------------- particles ---------------- */
  function burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      G.particles.push({
        x, y, vx: rand(-90, 40), vy: rand(-160, -20),
        life: rand(0.35, 0.8), t: 0, r: rand(1.2, 3.2), c: color
      });
    }
  }

  /* ---------------- spawning ---------------- */
  function spawnObstacle() {
    const kinds = ['rock', 'log', 'rock'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const w = kind === 'log' ? rand(54, 84) * unit : rand(30, 46) * unit;
    const h = kind === 'log' ? rand(20, 26) * unit : rand(26, 44) * unit;
    G.obstacles.push({ x: G.cam + VW + 80, w, h, kind, passed: false });
    const gapBase = 520 - clamp(G.speed * 0.22, 0, 210);
    G.nextSpawn = G.cam + VW + 80 + gapBase + rand(60, 260);
  }

  function spawnPickup() {
    const glyph = Math.random() < 0.22;
    G.pickups.push({
      x: G.cam + VW + rand(60, 200),
      y: rand(-140, -40) * unit,
      r: (glyph ? 13 : 10) * unit,
      glyph, got: false, spin: rand(0, Math.PI * 2)
    });
    G.nextPickup = G.cam + VW + rand(240, 520);
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    G.time += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.4);

    if (G.phase !== 'run') return;

    G.targetSpeed = Math.min(880, 300 + G.meters * 0.62);
    G.speed += (G.targetSpeed - G.speed) * Math.min(1, dt * 1.4);
    G.cam += G.speed * dt;
    G.meters = Math.floor(G.cam / 12);

    // player physics
    if (P.jumpHeld) P.holdT += dt;
    const grav = GRAV() * (P.jumpHeld && P.holdT < 0.22 && P.vy < 0 ? 0.62 : 1);
    P.vy += grav * dt;
    P.y += P.vy * dt;
    if (P.y > 0) {
      if (!P.onGround) { burst(P.x, -2, 6, '#f0c78a'); Sound.shaker(); }
      P.y = 0; P.vy = 0; P.onGround = true; P.jumpHeld = false;
    }
    P.runT += dt * (P.onGround ? clamp(G.speed / 260, 0.6, 2.6) : 0.4);

    // spirit burst
    if (G.spiritT > 0) {
      G.spiritT -= dt;
      if (G.spiritT <= 0) { $('flash').classList.remove('on'); }
    }

    // spawning
    if (G.cam + VW + 80 > G.nextSpawn) spawnObstacle();
    if (G.cam + VW > G.nextPickup) spawnPickup();

    // obstacles
    for (const o of G.obstacles) {
      const sx = o.x - G.cam;
      if (sx + o.w < -40) { o.dead = true; continue; }
      if (!o.passed && sx + o.w < P.x - 12) {
        o.passed = true;
        if (Math.random() < 0.35) Sound.shaker();
      }
      if (G.spiritT <= 0 && hitTest(o, sx)) return die();
    }
    G.obstacles = G.obstacles.filter(o => !o.dead);

    // pickups
    for (const p of G.pickups) {
      const sx = p.x - G.cam;
      p.spin += dt * 2.2;
      if (sx < -40 || p.got) { continue; }
      const py = groundY + p.y;
      const dx = sx - P.x, dy = py - (groundY + P.y - 34 * unit);
      if (Math.hypot(dx, dy) < p.r + 26 * unit) {
        p.got = true;
        if (p.glyph) {
          G.glyphs++; G.spirit = Math.min(5, G.spirit + 1);
          Sound.chime(660);
          if (G.spirit >= 5) startSpirit();
        } else {
          G.shells++;
          Sound.chime(990);
        }
        burst(sx, p.y, 7, p.glyph ? '#fff3d6' : '#ffd9a0');
        updatePips(); updateHUD();
      }
    }
    G.pickups = G.pickups.filter(p => !p.got || (p.x - G.cam > -60));

    // particles
    for (const q of G.particles) {
      q.t += dt;
      q.vy += 520 * dt;
      q.x += q.vx * dt - G.speed * dt * 0.35;
      q.y += q.vy * dt;
    }
    G.particles = G.particles.filter(q => q.t < q.life);

    // running dust
    if (!REDUCED && P.onGround && Math.random() < dt * 22) {
      G.particles.push({ x: P.x - 6 * unit, y: -2, vx: rand(-70, -20), vy: rand(-70, -10),
        life: 0.45, t: 0, r: rand(1, 2.4), c: '#e6b884' });
    }

    updateHUD();
  }

  function updatePalms(dt, mul) {
    if (G.palms.length < 7 && Math.random() < dt * 1.2) {
      G.palms.push({ x: W + 120, s: rand(0.55, 1.05), y: groundY - rand(30, 70) * unit, seed: Math.random() * 9 });
    }
    for (const p of G.palms) p.x -= (G.speed * 0.18 + 12) * dt * mul;
    G.palms = G.palms.filter(p => p.x > -260);
  }

  function hitTest(o, sx) {
    const pw = 26 * unit, ph = 62 * unit;
    const px = P.x - pw / 2;
    const pyTop = groundY + P.y - ph;
    const pyBot = groundY + P.y;
    const ox = sx + 6, ow = o.w - 12;
    const oy = groundY - o.h;
    return px < ox + ow && px + pw > ox && pyBot > oy + 4 && pyTop < groundY;
  }

  function startSpirit() {
    G.spiritT = 4.2;
    G.spirit = 0;
    G.shake = 0.5;
    $('flash').classList.add('on');
    Sound.kick(); setTimeout(() => Sound.kick(), 90); setTimeout(() => Sound.shaker(), 180);
    updatePips();
  }

  function die() {
    G.phase = 'over';
    P.alive = false;
    G.shake = 1;
    Sound.thud();
    if (G.shells > G.best) {
      G.best = G.shells;
      localStorage.setItem('crossing.best', String(G.best));
    }
    $('overTitle').textContent = G.shells >= 12 ? 'You made the point' : 'The tide took you';
    $('overBody').textContent = `${G.meters} metres along the coast, ${G.shells} cowrie gathered.` +
      (G.best ? ` Best: ${G.best} cowrie.` : '');
    $('best').textContent = G.best ? G.best + ' cowrie' : '—';
    $('over').hidden = false;
    updatePips();
  }

  function updateHUD() {
    $('dist').textContent = G.meters + ' m';
    $('shells').textContent = G.shells;
  }

  function updatePips() {
    const box = $('pips');
    box.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const i2 = document.createElement('i');
      if (i < G.spirit) i2.className = 'on';
      box.appendChild(i2);
    }
  }

  /* ---------------- drawing ---------------- */
  const bg = new Image();
  bg.src = 'assets/img/backdrop-portrait.jpg';
  let bgReady = false;
  bg.onload = () => { bgReady = true; };

  function drawBackdrop() {
    if (!bgReady) { ctx.fillStyle = '#e8a44a'; ctx.fillRect(0, 0, W, H); return; }
    // cover the width, set the image horizon on the sand line, and keep the
    // sun + headland in frame on a portrait screen
    const dh = Math.max(H * 1.35, VW / (bg.width / bg.height));
    const dw = dh * (bg.width / bg.height);
    const BEACH_TOP = 0.780;                     // sand starts here in the portrait plate
    const SUN_X = 0.30;                          // sun centre across the plate
    const dx = VW * 0.38 - SUN_X * dw;
    const dy = groundY - BEACH_TOP * dh;
    ctx.drawImage(bg, dx, dy, dw, dh);

    const wash = ctx.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, 'rgba(28,12,6,.42)');
    wash.addColorStop(0.42, 'rgba(28,12,6,0)');
    wash.addColorStop(0.72, 'rgba(40,16,8,.12)');
    wash.addColorStop(1, 'rgba(26,10,6,.86)');
    ctx.fillStyle = wash; ctx.fillRect(0, 0, VW, H);
  }

  function drawPalm(p) {
    const u = unit * p.s;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = '#2b1e4a';
    ctx.fillStyle = '#2b1e4a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 5 * u;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8 * u, -60 * u, 4 * u + Math.sin(p.seed) * 8 * u, -118 * u);
    ctx.stroke();
    const tipX = 4 * u + Math.sin(p.seed) * 8 * u, tipY = -118 * u;
    ctx.lineWidth = 3.4 * u;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.92 + i * (Math.PI * 0.27) + Math.sin(p.seed + i) * 0.08;
      const len = (30 + Math.sin(p.seed * 2 + i) * 8) * u;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo(tipX + Math.cos(a) * len * 0.62, tipY + Math.sin(a) * len * 0.5,
                           tipX + Math.cos(a) * len, tipY + Math.sin(a) * len * 0.78);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGround() {
    const g = ctx.createLinearGradient(0, groundY - 10, 0, H);
    g.addColorStop(0, '#c9662c');
    g.addColorStop(0.35, '#a8451c');
    g.addColorStop(1, '#5c210f');
    ctx.fillStyle = g;
    ctx.fillRect(0, groundY, VW, H - groundY);

    // wet sand line
    ctx.fillStyle = 'rgba(255,214,160,.32)';
    ctx.fillRect(0, groundY, VW, 2.5);

    // scrolling ground texture
    const off = G.cam % 64;
    ctx.strokeStyle = 'rgba(60,18,8,.42)';
    ctx.lineWidth = 2;
    for (let i = -1; i < VW / 64 + 2; i++) {
      const x = i * 64 - off;
      ctx.beginPath();
      ctx.moveTo(x, groundY + 12);
      ctx.quadraticCurveTo(x + 18, groundY + 26, x + 44, groundY + 16);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(43,30,74,.30)';
    for (let i = -1; i < VW / 128 + 2; i++) {
      const x = i * 128 - (G.cam * 0.7) % 128;
      ctx.fillRect(x, groundY + 34, 60, 3);
    }
  }

  function drawObstacle(o) {
    const sx = o.x - G.cam;
    ctx.save();
    if (o.kind === 'rock') {
      ctx.fillStyle = '#2b1e4a';
      ctx.beginPath();
      ctx.moveTo(sx, groundY);
      ctx.lineTo(sx + o.w * 0.18, groundY - o.h * 0.78);
      ctx.lineTo(sx + o.w * 0.48, groundY - o.h);
      ctx.lineTo(sx + o.w * 0.82, groundY - o.h * 0.62);
      ctx.lineTo(sx + o.w, groundY);
      ctx.closePath();
      ctx.fill();
      // carved glyph on the rock
      ctx.strokeStyle = 'rgba(240,199,138,.55)';
      ctx.lineWidth = 1.6;
      const cx = sx + o.w * 0.48, cy = groundY - o.h * 0.52, r = o.w * 0.17;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 3; a += 0.25) {
        const rr = r * (1 - a / (Math.PI * 5));
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else {
      // driftwood log
      ctx.fillStyle = '#3a2216';
      ctx.beginPath();
      ctx.roundRect(sx, groundY - o.h, o.w, o.h, o.h * 0.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,199,138,.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx + 8, groundY - o.h * 0.55);
      ctx.lineTo(sx + o.w - 10, groundY - o.h * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPickup(p) {
    const sx = p.x - G.cam, sy = groundY + p.y;
    ctx.save();
    ctx.translate(sx, sy);
    if (p.glyph) {
      ctx.rotate(p.spin * 0.4);
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 3.2; a += 0.2) {
        const rr = p.r * (1 - a / (Math.PI * 4.2));
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,243,214,.35)';
      ctx.beginPath(); ctx.arc(0, 0, p.r * 1.5, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.rotate(Math.sin(p.spin) * 0.35);
      // cowrie shell
      ctx.fillStyle = '#fff1d2';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 0.62, p.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c98a4a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -p.r * 0.55);
      for (let i = -3; i <= 3; i++) ctx.lineTo(i * 1.6, i % 2 ? p.r * 0.1 : -p.r * 0.1);
      ctx.lineTo(0, p.r * 0.55);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRunner() {
    const u = unit;
    const px = P.x;
    const py = groundY + P.y;
    const C = '#1b0d06', SKIN = '#8a4a22', CLOTH = '#f0c78a', ACCENT = '#e0603a';

    ctx.save();
    ctx.translate(px, py);

    // shadow
    const sh = clamp(1 - (-P.y) / (H * 0.5), 0.15, 1);
    ctx.globalAlpha = 0.28 * sh;
    ctx.fillStyle = '#3a1206';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 * u * sh, 5 * u * sh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    const running = P.onGround;
    const t = P.runT * 9;
    const lean = running ? 0.13 : -0.05;
    ctx.rotate(lean);

    const hipY = -34 * u;
    const shoulderY = -64 * u;

    // back leg
    const bl = running ? Math.sin(t) : -0.6;
    ctx.strokeStyle = SKIN; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(Math.sin(bl) * 13 * u, hipY + 17 * u);
    ctx.lineTo(Math.sin(bl) * 20 * u, hipY + (running ? 30 * u : 22 * u));
    ctx.stroke();

    // back arm
    const ba = running ? Math.sin(t + Math.PI) : 0.9;
    ctx.strokeStyle = SKIN; ctx.lineWidth = 5.5 * u;
    ctx.beginPath();
    ctx.moveTo(0, shoulderY + 4 * u);
    ctx.lineTo(Math.sin(ba) * 11 * u, shoulderY + 16 * u);
    ctx.lineTo(Math.sin(ba) * 15 * u + 4 * u, shoulderY + 24 * u);
    ctx.stroke();

    // torso: cloth wrap
    ctx.fillStyle = CLOTH;
    ctx.beginPath();
    ctx.moveTo(-8 * u, shoulderY);
    ctx.quadraticCurveTo(-11 * u, hipY - 8 * u, -7 * u, hipY + 2 * u);
    ctx.lineTo(8 * u, hipY + 2 * u);
    ctx.quadraticCurveTo(11 * u, hipY - 10 * u, 7 * u, shoulderY);
    ctx.closePath();
    ctx.fill();

    // wrap band
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.moveTo(-9 * u, hipY - 8 * u);
    ctx.lineTo(9 * u, hipY - 10 * u);
    ctx.lineTo(9 * u, hipY - 3 * u);
    ctx.lineTo(-9 * u, hipY - 1 * u);
    ctx.closePath();
    ctx.fill();

    // front leg
    const fl = running ? Math.sin(t + Math.PI) : 0.5;
    ctx.strokeStyle = SKIN; ctx.lineWidth = 7.4 * u;
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(Math.sin(fl) * 14 * u, hipY + 18 * u);
    ctx.lineTo(Math.sin(fl) * 22 * u, hipY + (running ? 32 * u : 24 * u));
    ctx.stroke();

    // front arm
    const fa = running ? Math.sin(t) : -0.7;
    ctx.strokeStyle = SKIN; ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.moveTo(0, shoulderY + 4 * u);
    ctx.lineTo(Math.sin(fa) * 12 * u + 2 * u, shoulderY + 15 * u);
    ctx.lineTo(Math.sin(fa) * 16 * u + 5 * u, shoulderY + 22 * u);
    ctx.stroke();

    // neck + head
    ctx.fillStyle = SKIN;
    ctx.fillRect(-3 * u, shoulderY - 6 * u, 6 * u, 8 * u);
    ctx.beginPath();
    ctx.arc(2 * u, shoulderY - 13 * u, 8.6 * u, 0, Math.PI * 2);
    ctx.fill();

    // braids streaming back
    ctx.strokeStyle = C; ctx.lineWidth = 2.6 * u;
    for (let i = 0; i < 5; i++) {
      const ph = t * 1.2 + i;
      ctx.beginPath();
      ctx.moveTo(2 * u - 5 * u, shoulderY - 16 * u + i * 2.2 * u);
      ctx.quadraticCurveTo(-14 * u, shoulderY - 10 * u + Math.sin(ph) * 4 * u,
                           -26 * u - Math.sin(ph) * 3 * u, shoulderY + 2 * u + i * 2.6 * u);
      ctx.stroke();
    }

    // head wrap
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.arc(2 * u, shoulderY - 16 * u, 8.2 * u, Math.PI * 1.05, Math.PI * 2.05);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles() {
    for (const q of G.particles) {
      const a = 1 - q.t / q.life;
      ctx.globalAlpha = Math.max(0, a) * 0.9;
      ctx.fillStyle = q.c;
      ctx.beginPath();
      ctx.arc(q.x, q.y + (groundY - 0), q.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(0.045, (now - last) / 1000 || 0.016);
    last = now;

    update(dt);

    const shakeX = G.shake > 0 ? (Math.random() - 0.5) * 8 * G.shake : 0;
    const shakeY = G.shake > 0 ? (Math.random() - 0.5) * 8 * G.shake : 0;
    ctx.fillStyle = '#120806';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(OX + shakeX, shakeY);
    ctx.beginPath();
    ctx.rect(0, -20, VW, H + 40);
    ctx.clip();

    drawBackdrop();
    drawGround();
    for (const o of G.obstacles) drawObstacle(o);
    for (const p of G.pickups) drawPickup(p);
    drawRunner();
    drawParticles();

    ctx.restore();
    requestAnimationFrame(frame);
  }

  /* ---------------- boot ---------------- */
  $('btnStart').addEventListener('click', () => { Sound.init(); Sound.resume(); reset(); });
  $('btnAgain').addEventListener('click', () => { Sound.init(); Sound.resume(); reset(); });
  $('mute').addEventListener('click', (e) => {
    Sound.muted = !Sound.muted;
    e.currentTarget.textContent = Sound.muted ? '🔇' : '🔊';
    e.currentTarget.setAttribute('aria-pressed', String(!Sound.muted));
  });

  $('best').textContent = G.best ? G.best + ' cowrie' : '—';
  updatePips();

  resize();
  P.x = 0;
  // playfield-local: the draw context is already translated by OX
  Object.defineProperty(P, 'x', { get() { return VW * 0.30; }, set() {} });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  requestAnimationFrame(frame);
})();
