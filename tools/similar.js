// 似ている問題を見つける（問題一覧画面で使う）
// ・答えが同じ問題（数字だけの答えは、問題文も似ているときだけ）
// ・問題文と答えの文字の並びがよく似ている問題
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const TEXT_LIMIT = 0.45;  // 文字の並びがこれ以上似ていたら知らせる
  const NUM_LIMIT = 0.3;    // 数字の答えが同じときは、これ以上似ていたら知らせる
  const FIXED = ['kanji', 'number'];

  function answersOf(q) {
    const list = Array.isArray(q.answer) ? q.answer : [q.answer];
    return list.map(Q.answer.normalize).filter(Boolean);
  }

  // 2文字ずつの組の集まり
  function bigrams(text) {
    const s = Q.answer.normalize(text).replace(/[「」『』（）()、。，．？！?!・…〜ー]/g, '');
    const set = new Set();
    for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
    return set;
  }

  function likeness(a, b) {
    if (!a.size || !b.size) return 0;
    let same = 0;
    a.forEach(function (x) { if (b.has(x)) same++; });
    return same / (a.size + b.size - same);
  }

  function find(questions) {
    const info = questions.map(function (q) {
      return { q: q, ans: answersOf(q), grams: bigrams(q.question + ' ' + answersOf(q).join(' ')) };
    });
    const pairs = [];
    for (let i = 0; i < info.length; i++) {
      for (let j = i + 1; j < info.length; j++) {
        const a = info[i], b = info[j];
        const sameAns = a.ans.some(function (x) { return b.ans.indexOf(x) >= 0; });
        const like = likeness(a.grams, b.grams);
        const numeric = a.ans.every(function (x) { return /^[0-9.]+$/.test(x); });
        // 漢字パズルと数のきまりは、決まった形の問題文なので、文の似かたでは比べない
        const fixedForm = FIXED.indexOf(a.q.style) >= 0 && a.q.style === b.q.style;
        let reason = '';
        if (sameAns && !numeric) reason = '答えが同じ';
        else if (sameAns && like >= NUM_LIMIT) reason = '答えの数字が同じで、問題文も似ている';
        else if (like >= TEXT_LIMIT && !fixedForm) reason = '問題文がよく似ている';
        if (reason) pairs.push({ a: a.q, b: b.q, reason: reason, like: Math.round(like * 100) });
      }
    }
    return pairs;
  }

  Q.similar = { find: find };
})(window.Quiz);
