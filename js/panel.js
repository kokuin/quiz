// 1セット分のパネル（4枚 × 10回）を選ぶ
// ・問題は、渡された順（まだ出ていない問題が先）に使う。同じ問題は1セットに1回だけ
// ・4枚の中に、常識か雑学（mustIncludeOneOf）が少なくとも1枚入る
// ・残りの3枚は、なるべくちがうジャンルにする
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 足りるかどうか。足りなければ、あと何問いるかを返す
  function check(pool, b) {
    const s = b.set;
    const mains = pool.filter(function (q) { return s.mustIncludeOneOf.indexOf(q.genre) >= 0; });
    const lackAll = Math.max(0, s.rounds * s.panels - pool.length);
    const lackMain = Math.max(0, s.rounds - mains.length);
    return { ok: lackAll === 0 && lackMain === 0, lackAll: lackAll, lackMain: lackMain };
  }

  function build(pool, b) {
    const s = b.set;
    const isMain = function (q) { return s.mustIncludeOneOf.indexOf(q.genre) >= 0; };
    const mains = pool.filter(isMain).slice(0, s.rounds);
    const used = new Set(mains.map(function (q) { return q.id; }));
    const rest = pool.filter(function (q) { return !used.has(q.id); });

    const rounds = [];
    for (let r = 0; r < s.rounds; r++) {
      const panels = [mains[r]];
      const genres = new Set([mains[r].genre]);
      while (panels.length < s.panels) {
        let idx = rest.findIndex(function (q) { return !genres.has(q.genre); });
        if (idx < 0) idx = 0;
        const q = rest.splice(idx, 1)[0];
        panels.push(q);
        genres.add(q.genre);
      }
      rounds.push(shuffle(panels));
    }
    return rounds;
  }

  Q.panel = { shuffle: shuffle, check: check, build: build };
})(window.Quiz);
