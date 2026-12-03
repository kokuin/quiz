// 自分の記録を端末（ブラウザの保存領域）に保存する。段階1ではニックネームだけ
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const KEY = 'quizgame.save';

  function empty() { return { version: 1, nickname: '' }; }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') return Object.assign(empty(), s);
    } catch (e) { /* こわれていたら作り直す */ }
    return empty();
  }

  function write(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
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
