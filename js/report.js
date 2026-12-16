// 「この問題、変かも」の報告。報告はこの端末に保存し、一覧をコピーして Claude Code に渡す
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const KEY = 'quizgame.reports';
  const REASONS = [
    { id: 'mine', label: '自分の答えも正解のはず' }, // 打った答えがまちがいになったときだけ出す
    { id: 'answer', label: '正解がちがうかも' },
    { id: 'question', label: '問題文が分かりにくい' },
    { id: 'choices', label: '選択肢が変' },
    { id: 'other', label: 'その他' }
  ];
  let memory = null; // 保存領域が使えないときの控え

  const $ = function (id) { return document.getElementById(id); };

  // ---------- 保存 ----------
  function load() {
    try {
      const r = JSON.parse(localStorage.getItem(KEY));
      if (r && typeof r === 'object') return r;
    } catch (e) { /* 下へ */ }
    return memory ? Object.assign({}, memory) : {};
  }

  function write(all) {
    memory = Object.assign({}, all);
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* 開いているあいだは控えで動く */ }
  }

  function today() {
    const d = new Date();
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function add(q, reason, memo, given) {
    const all = load();
    all[q.id] = { id: q.id, reason: reason, memo: memo, question: q.question, date: today() };
    if (given) all[q.id].given = given;
    write(all);
  }

  function remove(id) {
    const all = load();
    delete all[id];
    write(all);
  }

  function clearAll() { write({}); }

  function list() {
    const all = load();
    return Object.keys(all).sort().map(function (id) { return all[id]; });
  }

  function count() { return Object.keys(load()).length; }

  function has(id) { return !!load()[id]; }

  function reasonLabel(id) {
    const r = REASONS.find(function (x) { return x.id === id; });
    return r ? r.label : id;
  }

  // Claude Code に貼りつける文
  function toText(items) {
    items = items || list();
    if (!items.length) return '';
    const lines = items.map(function (r) {
      let s = r.id + '（' + reasonLabel(r.reason) + '）';
      if (r.given) s += '：打った答え「' + r.given + '」';
      if (r.memo) s += '：' + r.memo;
      return s + '\n　問題：' + r.question;
    });
    return '「この問題、変かも」で報告した問題です。直してください。\n' + lines.join('\n');
  }

  // ---------- 報告の小窓（ゲーム画面で使う） ----------
  let current = null;   // 報告中の問題
  let selected = '';
  let afterSend = null;
  let answered = '';    // まちがいになった、打った答え

  function open(q, onSent, given) {
    current = q;
    answered = given || '';
    afterSend = onSent || null;
    const old = load()[q.id];
    selected = old ? old.reason : '';
    if (selected === 'mine' && !answered) answered = old.given || '';
    $('report-id').textContent = '問題ID：' + q.id;
    $('report-memo').value = old ? old.memo : '';
    $('report-error').textContent = '';
    renderReasons();
    $('report').hidden = false;
  }

  function close() {
    $('report').hidden = true;
    current = null;
  }

  function renderReasons() {
    const box = $('report-reasons');
    box.textContent = '';
    REASONS.forEach(function (r) {
      if (r.id === 'mine' && !answered) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'report-reason' + (selected === r.id ? ' is-on' : '');
      b.textContent = r.label + (r.id === 'mine' ? '（' + answered + '）' : '');
      b.setAttribute('aria-pressed', selected === r.id ? 'true' : 'false');
      b.addEventListener('click', function () {
        selected = r.id;
        $('report-error').textContent = '';
        renderReasons();
      });
      box.appendChild(b);
    });
  }

  function send() {
    if (!current) return;
    if (!selected) { $('report-error').textContent = 'どこが変か、1つ選んでください。'; return; }
    const memo = $('report-memo').value.trim().replace(/\s+/g, ' ');
    add(current, selected, memo, selected === 'mine' ? answered : '');
    const done = afterSend;
    close();
    if (done) done();
  }

  // ゲーム画面の小窓のボタンをつなぐ（ゲームの起動時に1回だけ呼ぶ）
  function setupDialog() {
    $('report-cancel').addEventListener('click', close);
    $('report-send').addEventListener('click', send);
  }

  Q.report = {
    REASONS: REASONS,
    load: load,
    list: list,
    count: count,
    has: has,
    remove: remove,
    clearAll: clearAll,
    reasonLabel: reasonLabel,
    toText: toText,
    open: open,
    setupDialog: setupDialog
  };
})(window.Quiz);
