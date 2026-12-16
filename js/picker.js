// 出す問題を選ぶ
// ・まだ出ていない問題を先に出す。全部出たら、前に出てから長くたった問題から出す
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  // データの形にまちがいのない問題だけを使う。点検は1回だけ
  const okCache = new WeakMap();
  function playable(state, genre) {
    if (!okCache.has(state)) {
      okCache.set(state, state.questions.filter(function (q) {
        return Q.validate.checkQuestion(q, state, q.genre).errors.length === 0;
      }));
    }
    return okCache.get(state).filter(function (q) { return !genre || q.genre === genre; });
  }

  // 出す順に並べる
  function fresh(list) {
    const rec = Q.save.getRecords();
    return Q.panel.shuffle(list).sort(function (a, b) {
      return (rec[a.id] ? rec[a.id][3] : 0) - (rec[b.id] ? rec[b.id][3] : 0);
    });
  }

  // 1ステージ分。levels は { "1": 6, "2": 4 } のような、難易度ごとの問題数。やさしい順に並べる
  // 同じ話題は topicMax 問まで（足りないときは、こえてもよい）
  function forStage(list, levels, topicMax) {
    const topics = {};
    const out = [];
    Object.keys(levels).sort().forEach(function (lv) {
      const cand = fresh(list.filter(function (q) { return String(q.level) === lv; }));
      const got = [];
      const spare = [];
      cand.forEach(function (q) {
        if (got.length >= levels[lv]) return;
        if ((topics[q.topic] || 0) >= topicMax) { spare.push(q); return; }
        topics[q.topic] = (topics[q.topic] || 0) + 1;
        got.push(q);
      });
      while (got.length < levels[lv] && spare.length) got.push(spare.shift());
      out.push.apply(out, Q.panel.shuffle(got));
    });
    return out;
  }

  // 「問題チェンジ」：同じ難易度で、まだ使っていない問題
  function swap(list, level, used) {
    return fresh(list.filter(function (q) {
      return q.level === level && used.indexOf(q.id) < 0;
    }))[0] || null;
  }

  Q.picker = { playable: playable, fresh: fresh, forStage: forStage, swap: swap };
})(window.Quiz);
