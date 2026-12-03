// 起動と画面の切り替え、タイトル・ニックネーム・メニュー
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };

  const ctx = {
    state: null,
    // アドレスの最後に ?test=1 をつけたときだけ、未確認の問題も出す（開発の確認用）
    testMode: new URLSearchParams(location.search).get('test') === '1',
    show: show,
    toMenu: toMenu
  };

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.hidden = s.id !== id; });
    window.scrollTo(0, 0);
  }

  function toMenu(message) {
    $('menu-name').textContent = Q.save.getNickname();
    $('menu-message').textContent = message || '';
    show('screen-menu');
  }

  function toNameScreen() {
    const input = $('name-input');
    input.value = Q.save.getNickname();
    $('name-error').textContent = '';
    show('screen-name');
    setTimeout(function () { input.focus(); }, 50);
  }

  async function load() {
    const tap = $('tap-start');
    tap.textContent = '読みこみ中…';
    tap.classList.add('is-loading');
    try {
      ctx.state = await Q.data.loadAll('');
    } catch (e) {
      tap.textContent = '';
      $('load-message').textContent =
        '問題を読みこめませんでした。\n' + e.message +
        '\n\nゲームのフォルダで「py -m http.server 8000」を実行し、http://localhost:8000 を開いているか確かめてください。';
      return;
    }
    tap.textContent = 'タップしてスタート';
    tap.classList.remove('is-loading');
  }

  function setup() {
    $('test-banner').hidden = !ctx.testMode;
    const max = 10;

    // タイトル：最初のタップ（音を鳴らせるようになるのはこのあと。音は段階5で入れる）
    $('screen-title').addEventListener('click', function () {
      if (!ctx.state) return;
      if (Q.save.getNickname()) toMenu();
      else toNameScreen();
    });

    // ニックネーム
    $('name-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const limit = (ctx.state && ctx.state.balance.nickname.maxLength) || max;
      const name = $('name-input').value.trim().replace(/\s+/g, ' ');
      if (!name) { $('name-error').textContent = 'ニックネームを入れてください。'; return; }
      if (name.length > limit) { $('name-error').textContent = limit + '文字までにしてください。'; return; }
      if (!Q.save.setNickname(name)) { $('name-error').textContent = '保存できませんでした。ブラウザの設定を確かめてください。'; return; }
      toMenu();
    });

    // メニュー
    $('btn-practice').addEventListener('click', function () {
      const msg = Q.game.startPractice();
      if (msg) $('menu-message').textContent = msg;
    });
    $('btn-rename').addEventListener('click', toNameScreen);

    // 結果
    $('btn-again').addEventListener('click', function () {
      const msg = Q.game.startPractice();
      if (msg) toMenu(msg);
    });
    $('btn-to-menu').addEventListener('click', function () { toMenu(); });

    Q.game.init(ctx);
    load();
  }

  setup();
})(window.Quiz);
