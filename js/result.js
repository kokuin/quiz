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

  // extra：{ title, note }。練習のときはなし
  function show(set, ctx, extra) {
    extra = extra || {};
    $('r-head').textContent = extra.title ? extra.title + 'の結果' : '結果';
    $('r-note').textContent = extra.note || '';
    $('r-note').hidden = !extra.note;
    const correct = set.history.filter(function (h) { return h.correct; }).length;
    $('r-score').textContent = set.score + '点';
    $('r-correct').textContent = correct + ' / ' + set.history.length;
    $('r-streak').textContent = set.maxStreak;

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
  }

  Q.result = { show: show };
})(window.Quiz);
