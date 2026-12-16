// 雑学図鑑：正解した雑学の解説が集まり、話題ごとに読み返せる
// ・話題の一覧は data/topics.json。どの問題がどの話題かは、問題データの topic
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let ctx = null;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function init(c) { ctx = c; }

  function pool() { return Q.picker.playable(ctx.state, ctx.state.topicGenre); }

  // 1回でも正解した問題
  function got(list) {
    const rec = Q.save.getRecords();
    return list.filter(function (q) { return rec[q.id] && rec[q.id][1] > 0; });
  }

  function count() { return got(pool()).length; }
  function total() { return pool().length; }

  function bar(n, all, color) {
    const b = el('span', 'zukan-bar');
    const f = el('span', 'zukan-fill');
    f.style.width = (all ? n / all * 100 : 0) + '%';
    f.style.background = color;
    b.appendChild(f);
    return b;
  }

  // ---------- 話題の一覧 ----------
  function show() {
    const all = pool();
    const mine = got(all);
    $('zukan-count').textContent = '集めた雑学 ' + mine.length + ' / ' + all.length + '問';
    const box = $('zukan-topics');
    box.textContent = '';
    ctx.state.topics.forEach(function (t) {
      const inTopic = function (q) { return q.topic === t.id; };
      const n = mine.filter(inTopic).length;
      const m = all.filter(inTopic).length;
      const li = el('li');
      const btn = el('button', 'zukan-topic');
      btn.type = 'button';
      btn.style.borderLeftColor = t.color;
      btn.appendChild(el('span', 'zukan-name', t.name));
      btn.appendChild(el('span', 'zukan-num', n + ' / ' + m));
      btn.appendChild(bar(n, m, t.color));
      btn.addEventListener('click', function () { showTopic(t); });
      li.appendChild(btn);
      box.appendChild(li);
    });
    ctx.show('screen-zukan');
  }

  // ---------- 1つの話題 ----------
  function showTopic(t) {
    const all = pool().filter(function (q) { return q.topic === t.id; });
    const rec = Q.save.getRecords();
    // 最近出たものを上に出す
    const mine = got(all).sort(function (a, b) { return rec[b.id][3] - rec[a.id][3]; });
    $('topic-title').textContent = t.name;
    $('topic-count').textContent = mine.length
      ? '集めた雑学 ' + mine.length + ' / ' + all.length + '問。タップすると解説が読めます。'
      : 'まだ1つも集めていません。この話題の問題に正解すると、ここに解説が入ります。';
    const box = $('topic-list');
    box.textContent = '';
    mine.forEach(function (q) {
      const d = el('details', 'zukan-item');
      d.style.borderLeftColor = t.color;
      d.appendChild(el('summary', null, q.question));
      d.appendChild(el('p', 'zukan-answer', '答え：' + (q.type === 'choice' ? q.answer : q.answer[0])));
      d.appendChild(el('p', 'zukan-explain', q.explanation));
      box.appendChild(d);
    });
    const rest = all.length - mine.length;
    if (rest > 0 && mine.length) box.appendChild(el('p', 'note', 'まだ見つけていない雑学が、あと' + rest + '問あります。'));
    ctx.show('screen-topic');
  }

  function setup() {
    $('btn-zukan-back').addEventListener('click', function () { ctx.toMenu(); });
    $('btn-topic-back').addEventListener('click', show);
  }

  Q.zukan = { init: init, setup: setup, show: show, count: count, total: total };
})(window.Quiz);
