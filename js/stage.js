// 雑学チャレンジ：5つのエリアに10ステージずつ。ライフがなくなる前に10問終われば合格。
// ・エリア、問題の難しさ、ライフの数、星のつく正解数は data/stages.json
// ・合格すると次のステージが開き、ごほうびイラストが1枚開く（絵の順番は data/rewards.json）
// ・ステージには、はじめから数えた番号（1〜50）をつける。画面には「1-3」のように出す
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let ctx = null;
  let run = null;
  let entryNo = 1; // 入口の画面に出しているステージ

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function init(c) { ctx = c; }
  function conf() { return ctx.state.stages; }
  function count() { return conf().areas.length * conf().perArea; }
  function areaIndex(n) { return Math.floor((n - 1) / conf().perArea); }
  function label(n) { return (areaIndex(n) + 1) + '-' + ((n - 1) % conf().perArea + 1); }
  function isGate(n) { return n % conf().perArea === 0; }

  // そのステージの決まり：難しさ、ライフ、星のつく正解数
  function rule(n) {
    const a = conf().areas[areaIndex(n)];
    return isGate(n) ? a.gate : a;
  }

  function starsOf(n) {
    const s = Q.save.getStages()[n];
    return s ? s.stars : 0;
  }

  // 合格したステージの数
  function clearedCount() {
    let c = 0;
    while (c < count() && starsOf(c + 1) > 0) c++;
    return c;
  }
  function totalStars() {
    let t = 0;
    for (let n = 1; n <= count(); n++) t += starsOf(n);
    return t;
  }
  function perfectCount() {
    let t = 0;
    for (let n = 1; n <= count(); n++) if (starsOf(n) === 3) t++;
    return t;
  }
  function nextNo() { return Math.min(count(), clearedCount() + 1); }

  function starText(s) { return '★★★'.slice(0, s) + '☆☆☆'.slice(s); }

  function noteText() {
    if (clearedCount() >= count()) return '全ステージ制覇！　星 ' + totalStars() + ' / ' + count() * 3;
    return 'つぎは ステージ' + label(nextNo()) + '　星 ' + totalStars() + ' / ' + count() * 3;
  }

  // ---------- ステージをえらぶ画面 ----------
  function showMap() {
    const box = $('stage-areas');
    box.textContent = '';
    const open = clearedCount() + 1;
    $('stage-total').textContent = '合格 ' + clearedCount() + ' / ' + count() + '　星 ' + totalStars() + ' / ' + count() * 3;
    let nowBtn = null;
    conf().areas.forEach(function (a, ai) {
      const first = ai * conf().perArea + 1;
      const locked = first > open;
      const sec = el('section', 'area' + (locked ? ' locked' : ''));
      sec.style.setProperty('--a', a.color);
      const head = el('div', 'area-head');
      const text = el('div', 'area-text');
      text.appendChild(el('h3', 'area-name', 'エリア' + (ai + 1) + '　' + a.name));
      text.appendChild(el('p', 'area-intro', locked ? 'ステージ' + label(first - 1) + 'に合格すると開きます' : a.intro));
      head.appendChild(text);
      const faces = el('div', 'area-faces');
      a.chars.forEach(function (id) {
        const src = Q.character.picture(id, 'normal');
        if (!src) return;
        const img = el('img');
        img.src = src;
        img.alt = '';
        img.loading = 'lazy';
        faces.appendChild(img);
      });
      head.appendChild(faces);
      sec.appendChild(head);

      if (!locked) {
        const grid = el('div', 'stage-grid');
        for (let n = first; n < first + conf().perArea; n++) {
          const btn = el('button', 'stage-btn' + (isGate(n) ? ' gate' : '') + (n === open ? ' now' : ''));
          btn.type = 'button';
          btn.disabled = n > open;
          btn.appendChild(el('span', 'stage-no', label(n)));
          btn.appendChild(el('span', 'stage-stars', n > open ? '🔒' : starText(starsOf(n))));
          if (isGate(n)) btn.appendChild(el('span', 'stage-tag', '関門'));
          btn.setAttribute('aria-label', 'ステージ' + label(n) + (n > open ? '（まだ開いていません）' : '　星' + starsOf(n)));
          btn.addEventListener('click', function () { showEntry(n); });
          if (n === open) nowBtn = btn;
          grid.appendChild(btn);
        }
        sec.appendChild(grid);
      }
      box.appendChild(sec);
    });
    ctx.show('screen-stages');
    if (nowBtn) nowBtn.scrollIntoView({ block: 'center' });
  }

  // ---------- ステージの入口 ----------
  function showEntry(n) {
    entryNo = n;
    const r = rule(n);
    const a = conf().areas[areaIndex(n)];
    $('screen-entry').style.setProperty('--a', a.color);
    $('entry-area').textContent = a.name;
    $('entry-title').textContent = 'ステージ ' + label(n) + (isGate(n) ? '　関門' : '');
    $('entry-stars').textContent = starText(starsOf(n));

    const list = $('entry-rules');
    list.textContent = '';
    const total = conf().questions;
    [
      '全部で ' + total + '問。ライフは ' + '♥'.repeat(r.lives),
      'まちがいと時間切れで、ライフが1つ減る',
      r.stars[0] + '問正解で合格。' + r.stars[1] + '問で★2つ、' + r.stars[2] + '問で★3つ'
    ].forEach(function (t) { list.appendChild(el('li', null, t)); });

    const prize = Q.album.prizeOf(n);
    $('entry-prize').hidden = !prize;
    if (prize) {
      const got = starsOf(n) > 0;
      $('entry-prize-img').src = prize.thumb;
      $('entry-prize-img').classList.toggle('secret', !got);
      $('entry-prize-text').textContent = got ? 'この絵は手に入れました' : '合格すると、この絵が開く！';
    }
    renderEntryHelp();
    ctx.show('screen-entry');
  }

  function renderEntryHelp() {
    const sk = Q.character.skill();
    const pic = $('entry-chara');
    pic.textContent = '';
    $('entry-help').hidden = !sk;
    if (!sk) return;
    const img = el('img');
    img.src = Q.character.picture(null, 'cheer');
    img.alt = '';
    pic.appendChild(img);
    $('entry-help-name').textContent = Q.character.name() + 'のお助け「' + sk.name + '」';
    $('entry-help-desc').textContent = sk.desc + '（' + ctx.state.balance.help.uses + '回まで）';
  }

  // ---------- 挑戦 ----------
  function start(n) {
    n = n || entryNo;
    const r = rule(n);
    const pool = Q.picker.playable(ctx.state, conf().genre);
    const qs = Q.picker.forStage(pool, r.levels, conf().topicMax);
    if (qs.length < conf().questions) return '問題が足りないため、始められません。';
    run = {
      n: n, rule: r, pool: pool, queue: qs, index: 0, helps: ctx.state.balance.help.uses, used: qs.map(function (q) { return q.id; }),
      lives: r.lives, shownLives: r.lives, score: 0, streak: 0, maxStreak: 0, history: [], added: 0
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
    Q.effect.hearts($('h-life'), run.lives, run.shownLives, run.rule.lives);
    run.shownLives = run.lives;
  }

  function ask() {
    updateHeader();
    ctx.show('screen-question');
    const sk = Q.character.skill();
    Q.quiz.start(run.queue[run.index], ctx, onAnswer, sk ? {
      skill: sk,
      left: function () { return run ? run.helps : 0; },
      spend: function () { run.helps--; },
      swap: swap
    } : null);
  }

  // お助け「問題チェンジ」
  function swap() {
    const q = Q.picker.swap(run.pool, run.queue[run.index].level, run.used);
    if (!q) return false;
    run.helps--;
    run.used.push(q.id);
    run.queue[run.index] = q;
    ask();
    return true;
  }

  function onAnswer(res) {
    const pts = Q.score.record(run, res, ctx.state.balance);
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
    close();
    const correct = r.history.filter(function (h) { return h.correct; }).length;
    const clear = r.lives > 0;
    const stars = clear ? r.rule.stars.filter(function (s) { return correct >= s; }).length : 0;
    const first = clear && starsOf(r.n) === 0;
    if (clear) Q.save.setStage(r.n, stars, r.score);
    const ending = first && r.n === count();

    let note = '';
    if (!clear) {
      note = 'ライフがなくなりました。\n何回でも挑戦できます！';
    } else if (ending) note = '全ステージ制覇！ おめでとう！\nあなたが雑学王です！';
    else if (first && isGate(r.n)) note = '関門突破！ 次のエリア「' + conf().areas[areaIndex(r.n) + 1].name + '」が開きました！';
    else if (stars === 3) note = '全問正解！';

    let scene = 'resultLow';
    if (clear) scene = stars === 3 || isGate(r.n) ? 'resultPerfect' : (stars === 2 ? 'resultGood' : 'resultMid');
    if (clear && isGate(r.n) && correct < r.queue.length) scene = 'resultGood';

    Q.result.show(r, ctx, {
      title: 'ステージ ' + label(r.n) + (clear ? '　合格！' : '　失敗…'),
      note: note,
      scene: scene,
      stars: stars,
      celebrate: clear && (stars === 3 || (first && isGate(r.n))),
      primary: clear && r.n < count() ? { text: '次のステージへ', go: function () { showEntry(r.n + 1); } } : null,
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
    $('btn-stage-back').addEventListener('click', function () { ctx.toMenu(); });
    $('btn-entry-back').addEventListener('click', showMap);
    $('btn-entry-start').addEventListener('click', function () {
      const msg = start(entryNo);
      if (msg) ctx.toMenu(msg);
    });
    $('btn-entry-pick').addEventListener('click', function () {
      Q.character.openPick(ctx, function () { showEntry(entryNo); });
    });
  }

  Q.stage = {
    init: init, setup: setup, start: start, isActive: isActive, quit: quit, showMap: showMap, label: label,
    clearedCount: clearedCount, totalStars: totalStars, perfectCount: perfectCount, noteText: noteText
  };
})(window.Quiz);
