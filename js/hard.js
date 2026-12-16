// 自力チャレンジ：選択肢なしで、自分で打って答えるむずかしいモード
// ・ステージ、時間、ライフ、ヒントの点数は data/hard.json。雑学チャレンジを unlock 番まで合格すると開く
// ・キャラのお助けは使わず、ヒントを順番に見られる（見るほど、その問題の点が下がる）
// ・ヒントを1つも見ずに全問正解すると、ステージに王冠がつく
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let ctx = null;
  let run = null;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function init(c) { ctx = c; }
  function conf() { return ctx.state.hard; }
  function count() { return conf().areas.length * conf().perArea; }
  function areaOf(n) { return conf().areas[Math.floor((n - 1) / conf().perArea)]; }
  function isOpen() { return Q.stage.clearedCount() >= conf().unlock; }

  function saved(n) { return Q.save.getHard()[n] || { stars: 0, score: 0, crown: false }; }
  function clearedCount() {
    let c = 0;
    while (c < count() && saved(c + 1).stars > 0) c++;
    return c;
  }
  function crownCount() {
    let t = 0;
    for (let n = 1; n <= count(); n++) if (saved(n).crown) t++;
    return t;
  }

  function starText(s) { return '★★★'.slice(0, s) + '☆☆☆'.slice(s); }

  function noteText() {
    if (!isOpen()) return '🔒 ステージ' + Q.stage.label(conf().unlock) + 'に合格すると開きます';
    return '選択肢なし。自分で打って答える上級モード';
  }
  function scoreText() {
    if (!isOpen()) return '';
    return '合格 ' + clearedCount() + ' / ' + count() + '　👑 ' + crownCount();
  }

  // ---------- ステージをえらぶ画面 ----------
  function showRules() {
    const c = conf();
    const list = $('hard-rules');
    list.textContent = '';
    [
      '選択肢は出ません。1問' + c.seconds + '秒で、答えを打ちます',
      '全部で' + c.questions + '問。ライフは' + '♥'.repeat(c.lives) + '。' + c.stars[0] + '問正解で合格',
      'ヒントは順番に見られますが、見るほどその問題の点が下がります（お助けは使えません）',
      'ヒントを見ずに全問正解すると、👑王冠がつきます'
    ].forEach(function (t) { list.appendChild(el('li', null, t)); });
  }

  function showMap() {
    showRules();
    const box = $('hard-areas');
    box.textContent = '';
    const open = clearedCount() + 1;
    $('hard-total').textContent = '合格 ' + clearedCount() + ' / ' + count() + '　👑 ' + crownCount() + ' / ' + count();
    let nowBtn = null;
    conf().areas.forEach(function (a, ai) {
      const first = ai * conf().perArea + 1;
      const locked = first > open;
      const sec = el('section', 'area' + (locked ? ' locked' : ''));
      sec.style.setProperty('--a', a.color);
      const head = el('div', 'area-head');
      const text = el('div', 'area-text');
      text.appendChild(el('h3', 'area-name', a.name));
      text.appendChild(el('p', 'area-intro', locked ? 'ステージ' + (first - 1) + 'に合格すると開きます' : a.intro));
      head.appendChild(text);
      const src = Q.character.picture(a.char, 'think');
      if (src) {
        const faces = el('div', 'area-faces');
        const img = el('img');
        img.src = src;
        img.alt = '';
        img.loading = 'lazy';
        faces.appendChild(img);
        head.appendChild(faces);
      }
      sec.appendChild(head);
      if (!locked) {
        const grid = el('div', 'stage-grid');
        for (let n = first; n < first + conf().perArea; n++) {
          const s = saved(n);
          const btn = el('button', 'stage-btn' + (s.crown ? ' crown' : '') + (n === open ? ' now' : ''));
          btn.type = 'button';
          btn.disabled = n > open;
          btn.appendChild(el('span', 'stage-no', n));
          btn.appendChild(el('span', 'stage-stars', n > open ? '🔒' : starText(s.stars)));
          if (s.crown) btn.appendChild(el('span', 'stage-crown', '👑'));
          btn.setAttribute('aria-label', 'ステージ' + n + (n > open ? '（まだ開いていません）' : '　星' + s.stars + (s.crown ? '　王冠つき' : '')));
          btn.addEventListener('click', function () {
            const msg = start(n);
            if (msg) ctx.toMenu(msg);
          });
          if (n === open) nowBtn = btn;
          grid.appendChild(btn);
        }
        sec.appendChild(grid);
      }
      box.appendChild(sec);
    });
    ctx.show('screen-hard');
    if (nowBtn && open > conf().perArea) nowBtn.scrollIntoView({ block: 'center' });
  }

  // ---------- 挑戦 ----------
  function start(n) {
    const c = conf();
    const qs = Q.picker.forStage(Q.typed.pool(ctx.state), areaOf(n).levels, c.topicMax);
    if (qs.length < c.questions) return '問題が足りないため、始められません。';
    run = {
      n: n, queue: qs, index: 0, lives: c.lives, shownLives: c.lives, hints: 0,
      score: 0, streak: 0, maxStreak: 0, history: [], added: 0
    };
    $('h-life').hidden = false;
    $('play-header').hidden = false;
    ask();
    return null;
  }

  function isActive() { return run !== null; }

  function updateHeader() {
    $('h-round').textContent = (run.index + 1) + ' / ' + run.queue.length;
    Q.effect.countUp($('h-score'), run.score);
    $('h-streak').textContent = run.streak;
    Q.effect.hearts($('h-life'), run.lives, run.shownLives, conf().lives);
    run.shownLives = run.lives;
  }

  function ask() {
    updateHeader();
    ctx.show('screen-question');
    Q.quiz.start(run.queue[run.index], ctx, onAnswer, null, { seconds: conf().seconds, hintRates: conf().hintRates });
  }

  function onAnswer(res) {
    const pts = Q.score.record(run, res, ctx.state.balance);
    run.hints += res.hints;
    if (!res.correct) run.lives--;
    updateHeader();
    const isLast = run.lives <= 0 || run.index >= run.queue.length - 1;
    const opt = {};
    if (!res.correct) {
      opt.note = run.lives > 0 ? 'ライフ −1（のこり ' + run.lives + '）' : 'ライフがなくなりました';
      if (run.lives === 1 && !isLast) opt.scene = 'lastLife';
      if (run.lives <= 0) opt.scene = 'over';
    }
    Q.quiz.showFeedback(res, pts, run.streak, isLast, next, opt);
  }

  function next() {
    run.index++;
    if (run.lives <= 0 || run.index >= run.queue.length) finish();
    else ask();
  }

  function close() {
    Q.quiz.stop();
    run = null;
    $('play-header').hidden = true;
    $('h-life').hidden = true;
  }

  function finish() {
    const r = run;
    const c = conf();
    close();
    const correct = r.history.filter(function (h) { return h.correct; }).length;
    const clear = r.lives > 0;
    const stars = clear ? c.stars.filter(function (s) { return correct >= s; }).length : 0;
    const crown = clear && correct === r.queue.length && r.hints === 0;
    const first = clear && saved(r.n).stars === 0;
    if (clear) Q.save.setHard(r.n, stars, r.score, crown);

    let note = '';
    if (!clear) note = 'ライフがなくなりました。\nヒントも使って、もう一度！';
    else if (first && r.n === count()) note = '自力チャレンジ制覇！ おめでとう！';
    else if (crown) note = '👑 ヒントなしで全問正解！ 王冠を手に入れました！';
    else if (stars === 3) note = '全問正解！ 次はヒントなしで👑をねらおう！';
    if (crown && first && r.n === count()) note += '\n👑 王冠も手に入れました！';

    Q.result.show(r, ctx, {
      title: '自力チャレンジ ' + r.n + (clear ? '　合格！' : '　失敗…'),
      note: note,
      scene: !clear ? 'resultLow' : stars === 3 ? 'resultPerfect' : stars === 2 ? 'resultGood' : 'resultMid',
      stars: stars,
      celebrate: clear && (stars === 3 || (first && r.n === count())),
      primary: clear && r.n < count() ? { text: '次のステージへ', go: function () { start(r.n + 1); } } : null,
      again: function () { return start(r.n); },
      back: { text: 'ステージ一覧へ', go: showMap }
    });
  }

  function quit() {
    ctx.confirm('この挑戦をやめて、ステージ一覧にもどりますか？', 'やめる', function () {
      if (!run) return;
      close();
      showMap();
    });
  }

  function setup() {
    $('btn-hard-back').addEventListener('click', function () { ctx.toMenu(); });
  }

  Q.hard = {
    init: init, setup: setup, start: start, isActive: isActive, quit: quit, showMap: showMap, isOpen: isOpen,
    clearedCount: clearedCount, crownCount: crownCount, noteText: noteText, scoreText: scoreText
  };
})(window.Quiz);
