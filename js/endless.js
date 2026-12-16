// 雑学エンドレス：1つのジャンルの問題だけが、パネルなしで次々に出る。
// まちがい・時間切れでライフが1つ減り、0になったら終わり。同じ問題は1回の挑戦で1度だけ。
// ジャンルとライフの数は data/balance.json の endless に置く
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let ctx = null;
  let run = null;

  function init(c) { ctx = c; }

  function conf() { return ctx.state.balance.endless; }

  function genreName() {
    const g = ctx.state.genreMap[conf().genre];
    return g ? g.name : conf().genre;
  }

  function title() { return genreName() + 'エンドレス'; }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 出してよい問題：そのジャンルで、データの形にまちがいのないもの
  function pool() {
    const genre = conf().genre;
    return ctx.state.questions.filter(function (q) {
      return q.genre === genre && Q.validate.checkQuestion(q, ctx.state, q.genre).errors.length === 0;
    });
  }

  // 始められなければ、理由の文を返す
  function start() {
    const qs = pool();
    if (qs.length === 0) return title() + 'の問題がないため、始められません。';
    Q.character.setMode('endless');
    run = {
      title: title(),
      queue: shuffle(qs.slice()),
      index: 0,
      lives: conf().lives,
      shownLives: conf().lives,
      score: 0,
      streak: 0,
      maxStreak: 0,
      history: []
    };
    $('h-life').hidden = false;
    $('play-header').hidden = false;
    ask();
    return null;
  }

  function isActive() { return run !== null; }

  function updateHeader() {
    $('h-round').textContent = (run.index + 1) + '問目';
    Q.effect.countUp($('h-score'), run.score);
    $('h-streak').textContent = run.streak;
    const max = conf().lives;
    // ハートを並べる。いま減ったハートには「割れて消える」動きをつける
    const box = $('h-life');
    box.textContent = '';
    for (let i = 0; i < max; i++) {
      const heart = document.createElement('span');
      heart.textContent = i < run.lives ? '♥' : '♡';
      if (i >= run.lives && i < run.shownLives) heart.className = 'lost';
      box.appendChild(heart);
    }
    run.shownLives = run.lives;
    $('h-life').setAttribute('aria-label', 'のこり' + run.lives);
  }

  function ask() {
    updateHeader();
    ctx.show('screen-question');
    Q.quiz.start(run.queue[run.index], ctx, onAnswer);
  }

  function onAnswer(res) {
    let pts = null;
    if (res.correct) {
      Q.save.addCorrect();
      run.streak++;
      run.maxStreak = Math.max(run.maxStreak, run.streak);
      pts = Q.score.calc(res.q, ctx.state.balance, res.remaining, res.total, run.streak);
      run.score += pts.total;
    } else {
      run.streak = 0;
      run.lives--;
    }
    run.history.push({ q: res.q, correct: res.correct, timedOut: res.timedOut, points: pts ? pts.total : 0 });
    updateHeader();
    const isLast = run.lives <= 0 || run.index >= run.queue.length - 1;
    let scene = null; // 案内役のセリフ：ライフが残り1つ、またはなくなったとき
    if (!res.correct && run.lives === 1) scene = 'lastLife';
    if (!res.correct && run.lives <= 0) scene = 'over';
    Q.quiz.showFeedback(res, pts, run.streak, isLast, next, scene);
    if (!res.correct) {
      const box = $('q-feedback');
      const msg = document.createElement('p');
      msg.className = 'fb-life';
      msg.textContent = run.lives > 0 ? 'ライフ −1（のこり ' + run.lives + '）' : 'ライフがなくなりました';
      box.insertBefore(msg, box.firstChild.nextSibling);
    }
  }

  function next() {
    run.index++;
    if (run.lives <= 0 || run.index >= run.queue.length) finish();
    else ask();
  }

  // 終わり：結果画面を出し、自己ベストを更新する
  function finish() {
    Q.quiz.stop();
    const r = run;
    run = null;
    $('play-header').hidden = true;
    $('h-life').hidden = true;
    const correct = r.history.filter(function (h) { return h.correct; }).length;
    const before = Q.save.getEndlessBest(conf().genre);
    const after = Q.save.setEndlessBest(conf().genre, correct, r.score);
    let note;
    if (r.index >= r.queue.length && r.lives > 0) note = '全部の問題を出しきりました！';
    const newRecord = after.correct > before.correct || after.score > before.score;
    const best = '自己ベスト：正解 ' + after.correct + '問・' + after.score + '点';
    Q.result.show(r, ctx, {
      title: r.title,
      celebrate: newRecord,
      scene: newRecord ? 'best' : null,
      note: (note ? note + '\n' : '') + (newRecord ? '自己ベスト更新！\n' : '') + best
    });
  }

  // 「やめる」：ここまでの結果を出す
  function quit() {
    ctx.confirm('ここで終わりにして、結果を見ますか？', '終わりにする', function () {
      if (!run) return;
      finish();
    });
  }

  function bestText() {
    const b = Q.save.getEndlessBest(conf().genre);
    if (!b.correct && !b.score) return 'まだ記録はありません。';
    return '自己ベスト：正解 ' + b.correct + '問・' + b.score + '点';
  }

  function noteText() {
    return genreName() + 'の問題だけが次々に出ます。' + conf().lives + '回まちがえたら終わり。';
  }

  Q.endless = { init: init, start: start, isActive: isActive, quit: quit, title: title, noteText: noteText, bestText: bestText };
})(window.Quiz);
