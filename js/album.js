// ごほうびイラスト：合計の正解数で1枚ずつ開く。集めた絵はアルバムで見返せる
// ・絵の一覧と、開く正解数は data/rewards.json に置く（正解数の少ない順に並べる）
// ・開いたことを見せた枚数は端末に保存する（途中でやめても、次の結果画面で見せる）
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let list = [];
  let timer = 0;
  let queue = [];
  let returnFocus = null;

  function init(d) { list = (d && d.rewards) || []; }

  function isReady() { return list.length > 0; }

  function openCount() {
    const n = Q.save.getTotalCorrect();
    return list.filter(function (r) { return n >= r.at; }).length;
  }

  function hasNew() { return openCount() > Q.save.getRewardsShown(); }

  function buttonText() { return 'アルバム（' + openCount() + ' / ' + list.length + '枚）'; }

  // 次の絵まであと何問か。全部開いていたら空
  function nextText() {
    if (!isReady()) return '';
    const next = list[openCount()];
    if (!next) return '全部の絵が開いています！';
    return '次の絵まで、あと ' + (next.at - Q.save.getTotalCorrect()) + '問正解';
  }

  // ---------- 大きく見る ----------
  // fresh：新しく開いた絵として見せる
  function view(r, fresh) {
    $('viewer-head').hidden = !fresh;
    $('viewer-chara').hidden = true;
    if (fresh) {
      Q.character.put('viewer-chara', 'reward');
      Q.sound.play('reward');
    }
    $('viewer-img').src = r.image;
    $('viewer-img').alt = r.title;
    $('viewer-title').textContent = r.title;
    $('viewer-close').textContent = fresh && queue.length ? '次の絵を見る' : 'とじる';
    $('viewer').hidden = false;
    if (fresh) Q.effect.replay($('viewer-img'), 'reveal');
    else $('viewer-img').classList.remove('reveal');
    $('viewer-close').focus({ preventScroll: true });
  }

  function close() {
    if (queue.length) { showNextNew(); return; }
    $('viewer').hidden = true;
    $('viewer-img').removeAttribute('src');
    if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }

  // ---------- 新しく開いた絵 ----------
  function showNextNew() {
    const r = queue.shift();
    Q.save.setRewardsShown(list.indexOf(r) + 1);
    view(r, true);
  }

  // 結果画面から呼ぶ。少し待ってから、新しい絵を順番に見せる
  function showNewSoon() {
    cancel();
    if (!hasNew()) return;
    timer = setTimeout(function () {
      queue = list.slice(Q.save.getRewardsShown(), openCount());
      if (queue.length) showNextNew();
    }, 1400);
  }

  function cancel() { clearTimeout(timer); }

  // ---------- アルバム ----------
  function render() {
    const n = openCount();
    const total = Q.save.getTotalCorrect();
    $('album-count').textContent = '集めた絵 ' + n + ' / ' + list.length + '枚　合計正解 ' + total + '問';
    $('album-next').textContent = nextText();
    const box = $('album-list');
    box.textContent = '';
    list.forEach(function (r, i) {
      const li = document.createElement('li');
      if (i < n) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'album-item';
        const img = document.createElement('img');
        img.src = r.thumb;
        img.alt = r.title;
        img.loading = 'lazy';
        btn.appendChild(img);
        btn.addEventListener('click', function () { returnFocus = btn; view(r, false); });
        li.appendChild(btn);
      } else {
        const lock = document.createElement('div');
        lock.className = 'album-item locked';
        const mark = document.createElement('span');
        mark.className = 'album-mark';
        mark.textContent = '？';
        const rest = document.createElement('span');
        rest.textContent = 'あと' + (r.at - total) + '問';
        lock.appendChild(mark);
        lock.appendChild(rest);
        li.appendChild(lock);
      }
      box.appendChild(li);
    });
    // アルバムを開いたら、まだ見せていない絵も見たことにする
    Q.save.setRewardsShown(n);
  }

  function setup() {
    $('viewer-close').addEventListener('click', close);
    $('viewer-img').addEventListener('click', close);
  }

  Q.album = {
    init: init, setup: setup, isReady: isReady, hasNew: hasNew, buttonText: buttonText, nextText: nextText,
    render: render, showNewSoon: showNewSoon, cancel: cancel
  };
})(window.Quiz);
