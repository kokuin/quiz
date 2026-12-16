// まちがえた問題の復習：まちがえたままの問題だけが出る。正解すると一覧から消える
// ・1回に出す問題数は data/balance.json の review
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let ctx = null;
  let run = null;

  function init(c) { ctx = c; }

  function list() {
    const rec = Q.save.getRecords();
    return Q.picker.playable(ctx.state).filter(function (q) { return rec[q.id] && rec[q.id][2]; });
  }

  function count() { return list().length; }

  // 始められなければ、理由の文を返す
  function start() {
    const qs = Q.picker.fresh(list()).slice(0, ctx.state.balance.review.questions);
    if (!qs.length) return 'まちがえたままの問題はありません。';
    run = { queue: qs, index: 0, score: 0, streak: 0, maxStreak: 0, history: [], added: 0 };
    $('play-header').hidden = false;
    ask();
    return null;
  }

  function isActive() { return run !== null; }

  function updateHeader() {
    $('h-round').textContent = (run.index + 1) + ' / ' + run.queue.length;
    Q.effect.countUp($('h-score'), run.score);
    $('h-streak').textContent = run.streak;
  }

  function ask() {
    updateHeader();
    ctx.show('screen-question');
    Q.quiz.start(run.queue[run.index], ctx, onAnswer);
  }

  function onAnswer(res) {
    const pts = Q.score.record(run, res, ctx.state.balance);
    updateHeader();
    Q.quiz.showFeedback(res, pts, run.streak, run.index >= run.queue.length - 1, next, {
      note: res.correct ? '' : 'この問題は、復習にもう一度出ます',
      good: res.correct ? '復習クリア！' : ''
    });
  }

  function next() {
    run.index++;
    if (run.index < run.queue.length) { ask(); return; }
    const r = run;
    close();
    const rest = count();
    const cleared = r.history.filter(function (h) { return h.correct; }).length;
    Q.result.show(r, ctx, {
      title: '復習の結果',
      note: cleared + '問クリア！' + (rest ? '　復習する問題は、あと' + rest + '問' : '\nまちがえた問題が、全部なくなりました！'),
      celebrate: rest === 0,
      scene: rest === 0 ? 'resultPerfect' : null,
      again: rest ? start : null
    });
  }

  function close() {
    Q.quiz.stop();
    run = null;
    $('play-header').hidden = true;
  }

  function quit() {
    ctx.confirm('復習をやめて、メニューにもどりますか？', 'やめる', function () {
      if (!run) return;
      close();
      ctx.toMenu();
    });
  }

  Q.review = { init: init, start: start, isActive: isActive, quit: quit, count: count };
})(window.Quiz);
