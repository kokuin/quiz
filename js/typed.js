// 自力チャレンジの問題：4択の問題を「自分で打って答える問題」に変える。ヒントと「おしい！」の判定もここ
// ・打つ答えのリストは data/typing.json（問題id → answer：正解とみなす書き方。1つ目は読みがな。ask：言いかえた問題文）
// ・もともと入力の問題は、そのまま使う（絵や段階ヒントの問題は使わない）
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const poolCache = new WeakMap();
  let words = null; // ほかの問題の答え（べつの言葉を「おしい」にしないため）

  function convert(q, t) {
    return Object.assign({}, q, {
      type: 'input', question: t.ask || q.question, answer: t.answer, keypad: !!t.keypad,
      shown: q.answer,  // 答え合わせで見せる正解
      original: q       // 4択にもどすヒントで使う
    });
  }

  // 自力チャレンジで出せる問題
  function pool(state) {
    if (!poolCache.has(state)) {
      const list = [];
      Q.picker.playable(state, state.hard.genre).forEach(function (q) {
        const t = state.typing[q.id];
        if (q.type === 'choice' && t) list.push(convert(q, t));
        else if (q.type === 'input' && q.style !== 'hint') list.push(q);
      });
      poolCache.set(state, list);
    }
    return poolCache.get(state);
  }

  // ---------- ヒント ----------
  // 数えるのは読みがな（かなだけの正解）。なければ1つ目の正解
  function reading(q) {
    return q.answer.filter(function (a) { return /^[ぁ-んァ-ヶー・]+$/.test(a); })[0] || q.answer[0];
  }

  // n 番目（0から）のヒントの文。3つ目（4択にする）は文がない
  function hintText(q, n, decoys) {
    const a = reading(q);
    const unit = q.keypad ? '数字で' + a.length + 'けた' : (/^[ぁ-んァ-ヶー・]+$/.test(a) ? 'ひらがなかカタカナで' : '') + a.length + '文字';
    if (n === 0) return unit + '\n' + '○'.repeat(a.length);
    if (a.length > 1) return unit + '\n' + a[0] + '○'.repeat(a.length - 1);
    // 1文字の答えは、3つの候補にする
    const others = (q.keypad ? '123456789' : decoys).split('').filter(function (c) { return q.answer.indexOf(c) < 0; });
    return '「' + Q.panel.shuffle(Q.panel.shuffle(others).slice(0, 2).concat(a)).join('」「') + '」のどれか';
  }

  function hintLabel(q, n) {
    if (n === 2) return '4択にする';
    if (n === 0) return q.keypad ? 'けた数を見る' : '文字数を見る';
    return reading(q).length > 1 ? (q.keypad ? '最初の数字を見る' : '最初の1文字を見る') : '3つの候補を見る';
  }

  function hintCount(q) { return q.original ? 3 : 2; }

  // ---------- おしい！ ----------
  // 1文字ちがい（1文字多い・少ない・別の文字）かどうか
  function oneOff(a, b) {
    if (Math.abs(a.length - b.length) > 1 || a === b) return false;
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    let j = 0;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j === 1;
  }

  function allWords(state) {
    if (words) return words;
    words = new Set();
    const add = function (t) { words.add(Q.answer.normalize(t)); };
    state.questions.forEach(function (q) { (q.type === 'choice' ? q.choices : q.answer).forEach(add); });
    Object.keys(state.typing).forEach(function (id) { state.typing[id].answer.forEach(add); });
    return words;
  }

  // 打ちまちがいらしい答え。「オーストラリア」と「オーストリア」のような、べつの言葉はふくめない
  function isNear(given, q, state) {
    const g = Q.answer.normalize(given);
    if (q.keypad || allWords(state).has(g)) return false;
    return q.answer.some(function (a) {
      const n = Q.answer.normalize(a);
      return n.length >= state.hard.nearMin && oneOff(g, n);
    });
  }

  Q.typed = { pool: pool, hintText: hintText, hintLabel: hintLabel, hintCount: hintCount, isNear: isNear };
})(window.Quiz);
