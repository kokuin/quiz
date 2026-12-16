// 自分の記録を端末（ブラウザの保存領域）に保存する。ニックネーム、エンドレスの自己ベスト、音のあり・なし、
// 合計の正解数と、見せおわったごほうびイラストの枚数、えらんだキャラ
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const KEY = 'quizgame.save';
  let memory = null; // 保存領域が使えないブラウザでも、開いているあいだは覚えておく

  function empty() { return { version: 1, nickname: '', endlessBest: {}, soundOn: true, totalCorrect: 0, rewardsShown: 0, character: '' }; }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') return Object.assign(empty(), s);
    } catch (e) { /* 使えない・こわれているときは下へ */ }
    return memory ? Object.assign(empty(), memory) : empty();
  }

  function write(data) {
    memory = Object.assign({}, data);
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) { /* 保存できなくても、このあいだは遊べる */ }
    return true;
  }

  Q.save = {
    getNickname: function () { return load().nickname || ''; },
    setNickname: function (name) {
      const s = load();
      s.nickname = name;
      return write(s);
    },
    // 音のあり・なし（最初は「あり」）
    getSoundOn: function () { return load().soundOn !== false; },
    setSoundOn: function (on) {
      const s = load();
      s.soundOn = !!on;
      return write(s);
    },
    // えらんだキャラの id（「おまかせ」は random）。空なら、はじめのキャラ
    getCharacter: function () { return load().character || ''; },
    setCharacter: function (id) {
      const s = load();
      s.character = id;
      return write(s);
    },
    // 合計の正解数（ごほうびイラストが開く数。練習とエンドレスを合わせて数える）
    getTotalCorrect: function () { return load().totalCorrect || 0; },
    addCorrect: function () {
      const s = load();
      s.totalCorrect = (s.totalCorrect || 0) + 1;
      return write(s);
    },
    // 「開いたよ」と見せおわった、ごほうびイラストの枚数
    getRewardsShown: function () { return load().rewardsShown || 0; },
    setRewardsShown: function (n) {
      const s = load();
      s.rewardsShown = Math.max(s.rewardsShown || 0, n);
      return write(s);
    },
    // エンドレスの自己ベスト（正解数と点数を、それぞれいちばんよかった値で残す）
    getEndlessBest: function (genre) {
      const b = (load().endlessBest || {})[genre] || {};
      return { correct: b.correct || 0, score: b.score || 0 };
    },
    setEndlessBest: function (genre, correct, score) {
      const s = load();
      s.endlessBest = s.endlessBest || {};
      const b = s.endlessBest[genre] || {};
      const nb = { correct: Math.max(b.correct || 0, correct), score: Math.max(b.score || 0, score) };
      s.endlessBest[genre] = nb;
      write(s);
      return nb;
    }
  };
})(window.Quiz);
