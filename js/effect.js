// 動き（演出）：数字の数え上がり、動きのやり直し、紙ふぶき
// ・端末で「動きを減らす」設定にしている人には、動きを出さない
// ・数値は data/balance.json の effect
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  let conf = { streakFrom: 3, streakBig: [5, 10], countMs: 600, confetti: 90 };
  const counts = new WeakMap(); // 数え上げている途中の場所

  function init(c) { conf = Object.assign(conf, c || {}); }

  function isCalm() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // node の数字を from から to まで数え上げる。途中で呼びなおすと、いまの数から続ける
  function countUp(node, to, opt) {
    opt = opt || {};
    const suffix = opt.suffix || '';
    const prefix = opt.prefix || '';
    const before = counts.get(node);
    if (before && before.to === to && opt.from === undefined) return;
    if (before) before.cancel();
    const from = opt.from !== undefined ? opt.from : (before ? before.value : 0);
    const put = function (v) { job.value = v; node.textContent = prefix + v + suffix; };
    const job = { to: to, value: from, cancel: function () { cancelAnimationFrame(raf); clearTimeout(end); } };
    let raf = 0;
    let end = 0;
    counts.set(node, job);
    if (isCalm() || to <= from || document.hidden) { put(to); return; }
    const ms = conf.countMs;
    const startAt = performance.now();
    const step = function (now) {
      const p = Math.min(1, Math.max(0, (now - startAt) / ms));
      put(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    put(from);
    raf = requestAnimationFrame(step);
    // 画面が裏に回って動きが止まっても、最後は必ず正しい数にする
    end = setTimeout(function () { cancelAnimationFrame(raf); put(to); }, ms + 80);
  }

  // 同じ場所の動きを、もう一度はじめから見せる
  function replay(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }

  // 連続正解の表示。出さないときは null、出すときは { text, big }
  function streakInfo(streak) {
    if (streak < conf.streakFrom) return null;
    return { text: streak + '連続！', big: conf.streakBig.indexOf(streak) >= 0 };
  }

  // ライフのハートを並べる。いま減ったハートには「割れて消える」動きをつける
  function hearts(box, lives, shown, max) {
    box.textContent = '';
    for (let i = 0; i < max; i++) {
      const heart = document.createElement('span');
      heart.textContent = i < lives ? '♥' : '♡';
      if (i >= lives && i < shown) heart.className = 'lost';
      box.appendChild(heart);
    }
    box.setAttribute('aria-label', 'ライフのこり' + lives);
  }

  // ---------- 紙ふぶき ----------
  let confettiJob = null;

  function stopConfetti() {
    if (!confettiJob) return;
    cancelAnimationFrame(confettiJob.raf);
    clearTimeout(confettiJob.end);
    confettiJob.canvas.remove();
    confettiJob = null;
  }

  function confetti(colors) {
    stopConfetti();
    if (isCalm() || document.hidden) return;
    const MS = 2800;
    const canvas = document.createElement('canvas');
    canvas.className = 'confetti';
    canvas.setAttribute('aria-hidden', 'true');
    const box = document.getElementById('app').getBoundingClientRect();
    const w = box.width;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.left = box.left + 'px';
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const g = canvas.getContext('2d');
    if (!g) return;
    document.body.appendChild(canvas);

    const bits = [];
    for (let i = 0; i < conf.confetti; i++) {
      bits.push({
        x: Math.random() * w,
        y: -20 - Math.random() * h * 0.6,
        vy: h * (0.45 + Math.random() * 0.35),
        sway: 12 + Math.random() * 22,
        turn: 2 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length]
      });
    }
    const startAt = performance.now();
    const job = { canvas: canvas, raf: 0, end: 0 };
    confettiJob = job;
    const draw = function (now) {
      const t = Math.max(0, (now - startAt) / 1000);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.max(0, Math.min(1, (MS / 1000 - t) / 0.6));
      bits.forEach(function (b) {
        g.save();
        g.translate(b.x + Math.sin(t * 2 + b.phase) * b.sway, b.y + b.vy * t);
        g.rotate(b.phase + t * b.turn);
        g.scale(1, Math.cos(t * b.turn * 1.5 + b.phase));
        g.fillStyle = b.color;
        g.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
        g.restore();
      });
      job.raf = requestAnimationFrame(draw);
    };
    job.raf = requestAnimationFrame(draw);
    job.end = setTimeout(stopConfetti, MS);
  }

  Q.effect = { init: init, countUp: countUp, replay: replay, streakInfo: streakInfo, isCalm: isCalm, hearts: hearts, confetti: confetti, stopConfetti: stopConfetti };
})(window.Quiz);
