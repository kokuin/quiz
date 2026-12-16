// 入力した答えの判定
// 次のちがいは同じとみなす：ひらがなとカタカナ、全角と半角、空白、記号（・、。「」）、英字の大文字と小文字
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  function normalize(text) {
    let s = String(text == null ? '' : text).normalize('NFKC'); // 全角・半角をそろえる
    s = s.replace(/[ァ-ヶ]/g, function (ch) {            // カタカナ → ひらがな
      return String.fromCharCode(ch.charCodeAt(0) - 0x60);
    });
    s = s.replace(/[\s・、。「」]/g, '');                           // 空白と記号を取る
    return s.toLowerCase();
  }

  function isCorrect(given, answers) {
    const g = normalize(given);
    if (!g) return false;
    const list = Array.isArray(answers) ? answers : [answers];
    return list.some(function (a) { return normalize(a) === g; });
  }

  Q.answer = { normalize: normalize, isCorrect: isCorrect };
})(window.Quiz);
