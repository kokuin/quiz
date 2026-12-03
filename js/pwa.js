// ホーム画面に追加して遊ぶための準備：電波がなくても遊べるしくみ（sw.js）を登録する
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {
      // 登録できなくても、ふつうに遊べる
    });
  });
})();
