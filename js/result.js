// 結果画面
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function showStars(stars) {
    const box = $('r-stars');
    box.textContent = '';
    box.hidden = stars === undefined;
    if (box.hidden) return;
    for (let i = 1; i <= 3; i++) {
      const s = el('span', i <= stars ? 'on' : '', i <= stars ? '★' : '☆');
      s.style.animationDelay = i * 0.22 + 's';
      box.appendChild(s);
    }
    box.setAttribute('aria-label', '星' + stars);
  }

  // 新しい称号
  function showTitles(list) {
    const box = $('r-titles');
    box.textContent = '';
    box.hidden = !list.length;
    list.forEach(function (t) {
      const p = el('p', null, '新しい称号：');
      p.appendChild(el('b', null, '「' + t.name + '」'));
      box.appendChild(p);
    });
  }

  // 成績に合わせた、案内役の場面
  function sceneFor(correct, all) {
    const rate = all ? correct / all : 0;
    if (rate >= 0.8) return 'resultGood';
    return rate >= 0.5 ? 'resultMid' : 'resultLow';
  }

  let actions = {};

  // extra：
  //   title, note, scene … 見出し、知らせ、案内役の場面
  //   celebrate … 全問正解や自己ベスト更新のお祝い
  //   stars … ステージの星の数（ステージのときだけ）
  //   primary … いちばん上の青いボタン { text, go }（ないときは「もう一度」が青くなる）
  //   again … もう一度はじめる。始められないときは理由の文を返す
  //   back … もどるボタン { text, go }（ないときは「メニューへ」）
  function show(set, ctx, extra) {
    extra = extra || {};
    $('r-head').textContent = extra.title || '結果';
    $('r-note').textContent = extra.note || '';
    $('r-note').hidden = !extra.note;
    actions = { primary: extra.primary, again: extra.again, back: extra.back };
    $('btn-next-stage').hidden = !extra.primary;
    $('btn-next-stage').textContent = extra.primary ? extra.primary.text : '';
    $('btn-again').hidden = !extra.again;
    $('btn-again').classList.toggle('btn-primary', !extra.primary);
    $('btn-to-menu').textContent = extra.back ? extra.back.text : 'メニューへ';
    showStars(extra.stars);
    const correct = set.history.filter(function (h) { return h.correct; }).length;
    Q.effect.countUp($('r-score'), set.score, { from: 0, suffix: '点' });
    $('r-correct').textContent = correct + ' / ' + set.history.length;
    $('r-streak').textContent = set.maxStreak;

    Q.character.put('result-chara', extra.scene || sceneFor(correct, set.history.length));
    $('r-zukan').textContent = set.added ? '📖 雑学図鑑に' + set.added + '問ふえました（' + Q.zukan.count() + ' / ' + Q.zukan.total() + '問）' : '';
    showTitles(Q.titles.takeNew());

    const list = $('r-list');
    list.textContent = '';
    set.history.forEach(function (h) {
      const g = ctx.state.genreMap[h.q.genre];
      const li = el('li', 'result-item');
      Q.quiz.setGenreColor(li, g);
      li.appendChild(el('span', 'mark ' + (h.correct ? 'good' : 'bad'), h.correct ? '○' : '×'));
      li.appendChild(el('span', 'text', g.name + '・★' + h.q.level + '　' + h.q.question));
      li.appendChild(el('span', 'pts', h.points + '点'));
      list.appendChild(li);
    });
    ctx.show('screen-result');
    Q.sound.play(extra.celebrate ? 'fanfare' : 'result');
    Q.album.showNewSoon();
    if (extra.celebrate) Q.effect.confetti(ctx.state.genres.map(function (g) { return g.color; }));
  }

  function setup(ctx) {
    $('btn-next-stage').addEventListener('click', function () { actions.primary.go(); });
    $('btn-again').addEventListener('click', function () {
      Q.character.renew();
      const msg = actions.again();
      if (msg) ctx.toMenu(msg);
    });
    $('btn-to-menu').addEventListener('click', function () {
      if (actions.back) actions.back.go();
      else ctx.toMenu();
    });
  }

  Q.result = { show: show, setup: setup };
})(window.Quiz);
