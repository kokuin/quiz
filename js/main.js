// 起動と画面の切り替え、タイトル・ニックネーム・メニュー・報告した問題の一覧
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };

  const ctx = {
    state: null,
    show: show,
    toMenu: toMenu,
    confirm: askConfirm
  };

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.hidden = s.id !== id; });
    if (id !== 'screen-result') {
      Q.effect.stopConfetti();
      Q.album.cancel();
    }
    window.scrollTo(0, 0);
  }

  // ---------- 確認の小窓（ブラウザの確認窓は使えない場所があるため、画面の中に出す） ----------
  let confirmYes = null;
  function askConfirm(text, yesLabel, onYes, noLabel) {
    $('confirm-text').textContent = text;
    $('confirm-yes').textContent = yesLabel;
    $('confirm-no').textContent = noLabel || '続ける';
    confirmYes = onYes;
    $('confirm').hidden = false;
    $('confirm-no').focus();
  }
  function closeConfirm(yes) {
    $('confirm').hidden = true;
    const f = confirmYes;
    confirmYes = null;
    if (yes && f) f();
  }

  // ---------- メニュー・ニックネーム ----------
  function toMenu(message) {
    $('menu-name').textContent = Q.save.getNickname();
    Q.character.renew();
    Q.character.put('menu-chara', 'menu');
    $('btn-pick').hidden = !Q.character.isReady();
    $('btn-pick').textContent = Q.character.buttonText();
    $('btn-album').hidden = !Q.album.isReady();
    $('btn-album').textContent = Q.album.buttonText();
    $('btn-album').classList.toggle('has-new', Q.album.hasNew());
    $('menu-message').textContent = message || '';
    $('btn-endless').textContent = Q.endless.title();
    $('endless-note').textContent = Q.endless.noteText();
    $('endless-best').textContent = Q.endless.bestText();
    const n = Q.report.count();
    $('btn-reports').hidden = n === 0;
    $('btn-reports').textContent = '報告した問題（' + n + '件）';
    showSoundLabel();
    show('screen-menu');
  }

  function showSoundLabel() {
    $('btn-sound').textContent = Q.sound.isOn() ? '音：あり' : '音：なし';
  }

  function toNameScreen() {
    const input = $('name-input');
    input.value = Q.save.getNickname();
    $('name-error').textContent = '';
    show('screen-name');
    setTimeout(function () { input.focus(); }, 50);
  }

  // ---------- 報告した問題の一覧 ----------
  function toReports() {
    const items = Q.report.list();
    const ul = $('report-list');
    ul.textContent = '';
    items.forEach(function (r) {
      const li = document.createElement('li');
      li.className = 'report-item';
      const head = document.createElement('span');
      head.className = 'r-head';
      head.textContent = r.id + '・' + Q.report.reasonLabel(r.reason);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'r-del';
      del.textContent = '消す';
      del.addEventListener('click', function () {
        Q.report.remove(r.id);
        toReports();
      });
      const qText = document.createElement('span');
      qText.className = 'r-q';
      qText.textContent = r.question;
      li.appendChild(head);
      li.appendChild(del);
      li.appendChild(qText);
      if (r.memo) {
        const memo = document.createElement('span');
        memo.className = 'r-memo';
        memo.textContent = 'メモ：' + r.memo;
        li.appendChild(memo);
      }
      ul.appendChild(li);
    });
    $('report-empty').hidden = items.length > 0;
    $('btn-report-copy').hidden = items.length === 0;
    $('btn-report-clear').hidden = items.length === 0;
    $('report-copy-area').hidden = true;
    $('report-copy-msg').textContent = '';
    show('screen-reports');
  }

  async function copyReports() {
    const text = Q.report.toText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      $('report-copy-msg').textContent = 'コピーしました。Claude Code に貼りつけてください。';
    } catch (e) {
      // 自動でコピーできないときは、文を出して選んでもらう
      const area = $('report-copy-area');
      area.value = text;
      area.hidden = false;
      area.focus();
      area.select();
      $('report-copy-msg').textContent = '自動でコピーできませんでした。上の文を長押し（PCは Ctrl＋C）でコピーしてください。';
    }
  }

  // ---------- 案内役とごほうびイラスト（読みこめなくても、クイズは遊べる） ----------
  async function loadExtras() {
    try { await Q.character.load(); } catch (e) { console.warn(e.message); }
    try { Q.album.init(await Q.data.getJSON('data/rewards.json')); } catch (e) { console.warn(e.message); }
  }

  // ---------- 起動 ----------
  async function load() {
    const tap = $('tap-start');
    tap.textContent = '読みこみ中…';
    tap.classList.add('is-loading');
    let state;
    try {
      state = await Q.data.loadAll('');
    } catch (e) {
      tap.textContent = '';
      $('load-message').textContent =
        '問題を読みこめませんでした。\n' + e.message +
        '\n\nゲームのフォルダで「py -m http.server 8000」を実行し、http://localhost:8000 を開いているか確かめてください。';
      return;
    }
    await loadExtras();
    Q.character.put('title-chara', 'title');
    Q.sound.init(state.balance.sound);
    Q.effect.init(state.balance.effect);
    ctx.state = state;
    tap.textContent = 'タップしてスタート';
    tap.classList.remove('is-loading');
  }

  let lastMode = 'practice'; // 結果画面の「もう一度」で同じモードを始めるため

  function setup() {
    const max = 10;

    // タイトル：最初のタップ（音を鳴らせるようになるのはこのあと）
    $('screen-title').addEventListener('click', function () {
      if (!ctx.state) return;
      Q.sound.play('tap');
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
      Q.save.setNickname(name);
      toMenu();
    });

    // メニュー
    $('btn-practice').addEventListener('click', function () {
      lastMode = 'practice';
      const msg = Q.game.startPractice();
      if (msg) $('menu-message').textContent = msg;
    });
    $('btn-endless').addEventListener('click', function () {
      lastMode = 'endless';
      const msg = Q.endless.start();
      if (msg) $('menu-message').textContent = msg;
    });
    $('btn-rename').addEventListener('click', toNameScreen);
    $('btn-album').addEventListener('click', function () {
      Q.album.render();
      show('screen-album');
    });
    $('btn-pick').addEventListener('click', function () {
      Q.character.renderPick();
      show('screen-pick');
    });
    $('btn-pick-back').addEventListener('click', function () { toMenu(); });
    $('btn-album-back').addEventListener('click', function () { toMenu(); });
    $('btn-sound').addEventListener('click', function () {
      Q.sound.setOn(!Q.sound.isOn());
      Q.sound.unlock();
      showSoundLabel();
    });

    // 遊んでいるあいだの「やめる」
    $('btn-quit').addEventListener('click', function () {
      if (Q.endless.isActive()) Q.endless.quit();
      else Q.game.quit();
    });
    $('btn-reports').addEventListener('click', toReports);

    // 報告した問題の一覧
    $('btn-report-copy').addEventListener('click', copyReports);
    $('btn-report-clear').addEventListener('click', function () {
      askConfirm('報告した問題を全部消しますか？（直してもらったあとに消してください）', '全部消す', function () {
        Q.report.clearAll();
        toReports();
      }, '消さない');
    });
    $('btn-report-back').addEventListener('click', function () { toMenu(); });

    // 結果
    $('btn-again').addEventListener('click', function () {
      Q.character.renew();
      const msg = lastMode === 'endless' ? Q.endless.start() : Q.game.startPractice();
      if (msg) toMenu(msg);
    });
    $('btn-to-menu').addEventListener('click', function () { toMenu(); });

    // 小窓
    $('confirm-yes').addEventListener('click', function () { closeConfirm(true); });
    $('confirm-no').addEventListener('click', function () { closeConfirm(false); });
    Q.report.setupDialog();

    Q.sound.setup();
    Q.album.setup();
    Q.game.init(ctx);
    Q.endless.init(ctx);
    load();
  }

  setup();
})(window.Quiz);
