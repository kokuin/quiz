// 練習モード1セットの進行：パネル選び → 問題 → 答え合わせ → … → 結果
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let ctx = null;
  let set = null;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function init(c) {
    ctx = c;
  }

  // 出してよい問題：データの形にまちがいのないもの
  function playablePool() {
    return ctx.state.questions.filter(function (q) {
      return Q.validate.checkQuestion(q, ctx.state, q.genre).errors.length === 0;
    });
  }

  // 始められなければ、理由の文を返す
  function startPractice() {
    const b = ctx.state.balance;
    const pool = playablePool();
    const chk = Q.panel.check(pool, b);
    if (!chk.ok) {
      const mainNames = b.set.mustIncludeOneOf.map(function (id) { return ctx.state.genreMap[id].name; }).join('か');
      const parts = [];
      if (chk.lackAll) parts.push('あと ' + chk.lackAll + ' 問');
      if (chk.lackMain) parts.push(mainNames + 'があと ' + chk.lackMain + ' 問');
      return '問題が足りないため、始められません（' + parts.join('、') + ' 必要です）。';
    }
    Q.character.setMode('practice');
    set = {
      rounds: Q.panel.build(pool, b),
      index: 0,
      score: 0,
      streak: 0,
      maxStreak: 0,
      history: []
    };
    $('play-header').hidden = false;
    showPanels();
    return null;
  }

  function updateHeader() {
    $('h-round').textContent = Math.min(set.index + 1, set.rounds.length) + ' / ' + set.rounds.length + '問目';
    Q.effect.countUp($('h-score'), set.score);
    $('h-streak').textContent = set.streak;
  }

  function showPanels() {
    updateHeader();
    Q.character.put('panels-chara', 'panels');
    const list = $('panel-list');
    list.textContent = '';
    set.rounds[set.index].forEach(function (q) {
      const g = ctx.state.genreMap[q.genre];
      const btn = el('button', 'panel');
      btn.type = 'button';
      Q.quiz.setGenreColor(btn, g);
      btn.appendChild(el('span', 'panel-genre', g.name));
      const stars = el('span', 'panel-stars');
      for (let i = 1; i <= 3; i++) stars.appendChild(el('span', i <= q.level ? null : 'off', '★'));
      stars.setAttribute('aria-label', '難易度' + q.level);
      btn.appendChild(stars);
      btn.appendChild(el('span', 'panel-format', Q.data.formatLabel(ctx.state, q)));
      btn.appendChild(el('span', 'panel-style', ctx.state.styles[q.style] || q.style));
      btn.addEventListener('click', function () { choose(q); });
      list.appendChild(btn);
    });
    ctx.show('screen-panels');
  }

  function choose(q) {
    ctx.show('screen-question');
    Q.quiz.start(q, ctx, onAnswer);
  }

  function onAnswer(res) {
    let pts = null;
    if (res.correct) {
      Q.save.addCorrect();
      set.streak++;
      set.maxStreak = Math.max(set.maxStreak, set.streak);
      pts = Q.score.calc(res.q, ctx.state.balance, res.remaining, res.total, set.streak);
      set.score += pts.total;
    } else {
      set.streak = 0;
    }
    set.history.push({ q: res.q, correct: res.correct, timedOut: res.timedOut, points: pts ? pts.total : 0 });
    updateHeader();
    const isLast = set.index >= set.rounds.length - 1;
    Q.quiz.showFeedback(res, pts, set.streak, isLast, next);
  }

  function next() {
    set.index++;
    if (set.index >= set.rounds.length) {
      $('play-header').hidden = true;
      const perfect = set.history.every(function (h) { return h.correct; });
      Q.result.show(set, ctx, perfect ? { note: '全問正解！', celebrate: true, scene: 'resultPerfect' } : null);
    } else {
      showPanels();
    }
  }

  // 「やめる」：画面の中の小窓で確かめる
  function quit() {
    ctx.confirm('この挑戦をやめて、メニューにもどりますか？', 'やめる', function () {
      if (!set) return;
      Q.quiz.stop();
      set = null;
      $('play-header').hidden = true;
      ctx.toMenu();
    });
  }

  Q.game = { init: init, startPractice: startPractice, quit: quit };
})(window.Quiz);
