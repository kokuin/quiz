// 称号：遊んだ記録が目標にとどくと手に入る。1つえらんで、名前の横につけられる
// ・称号の一覧と目標の数は data/titles.json
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let ctx = null;
  let list = [];
  let kinds = {};

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function init(c) { ctx = c; }
  function setData(d) { list = d.titles || []; kinds = d.kinds || {}; }
  function isReady() { return list.length > 0; }

  // いまの記録（称号の種類ごとの数）
  function values() {
    const s = Q.save.getStats();
    return {
      stage: Q.stage.clearedCount(), perfect: Q.stage.perfectCount(), stars: Q.stage.totalStars(),
      streak: s.streak, zukan: Q.zukan.count(), review: s.review, total: s.total,
      hard: Q.hard.clearedCount(), crown: Q.hard.crownCount(),
      endless: Q.save.getEndlessBest(ctx.state.balance.endless.genre).correct
    };
  }

  function earned(v) { return list.filter(function (t) { return v[t.kind] >= t.need; }); }

  // 前に見せたときより後に手に入った称号。見せたことにして返す
  function takeNew() {
    if (!isReady()) return [];
    const shown = Q.save.getTitlesShown();
    const fresh = earned(values()).filter(function (t) { return shown.indexOf(t.id) < 0; });
    if (fresh.length) {
      Q.save.setTitlesShown(shown.concat(fresh.map(function (t) { return t.id; })));
      // はじめての称号は、そのまま名前の横につける
      if (!shown.length) Q.save.setTitle(fresh[0].id);
    }
    return fresh;
  }

  function nowName() {
    const id = Q.save.getTitle();
    const t = list.filter(function (x) { return x.id === id; })[0];
    return t ? t.name : '';
  }

  function countText() { return earned(values()).length + ' / ' + list.length; }

  function show() {
    takeNew();
    const v = values();
    const now = Q.save.getTitle();
    $('titles-count').textContent = '手に入れた称号 ' + earned(v).length + ' / ' + list.length;
    const box = $('titles-list');
    box.textContent = '';
    list.forEach(function (t) {
      const has = v[t.kind] >= t.need;
      const on = has && t.id === now;
      const li = el('li');
      const btn = el('button', 'title-item' + (has ? '' : ' locked') + (on ? ' is-on' : ''));
      btn.type = 'button';
      btn.disabled = !has;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.appendChild(el('span', 'title-name', t.name));
      btn.appendChild(el('span', 'title-state', on ? 'つけている' : has ? 'つける' : v[t.kind] + ' / ' + t.need));
      btn.appendChild(el('span', 'title-how', (kinds[t.kind] || '').replace('{n}', t.need)));
      btn.addEventListener('click', function () {
        Q.sound.play('tap');
        Q.save.setTitle(on ? '' : t.id);
        const y = window.scrollY;
        show();
        window.scrollTo(0, y);
      });
      li.appendChild(btn);
      box.appendChild(li);
    });
    ctx.show('screen-titles');
  }

  function setup() { $('btn-titles-back').addEventListener('click', function () { ctx.toMenu(); }); }

  Q.titles = {
    init: init, setData: setData, setup: setup, isReady: isReady, takeNew: takeNew, nowName: nowName,
    countText: countText, show: show
  };
})(window.Quiz);
