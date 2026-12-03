// 自分の記録を端末（ブラウザの保存領域）に保存する。段階1ではニックネームだけ
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const KEY = 'quizgame.save';
  let memory = null; // 保存領域が使えないブラウザでも、開いているあいだは覚えておく

  function empty() { return { version: 1, nickname: '' }; }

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
    }
  };
})(window.Quiz);
