// 問題一覧画面：全問を見る、メモを書く、ゲームでの報告とあわせてコピーする
(function (Q) {
  'use strict';

  const MEMO_KEY = 'quizcheck.memos';
  let state = null;
  let memos = loadMemos();

  const $ = function (id) { return document.getElementById(id); };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function loadMemos() {
    try {
      const m = JSON.parse(localStorage.getItem(MEMO_KEY));
      return m && typeof m === 'object' ? m : {};
    } catch (e) { return {}; }
  }
  function saveMemos() {
    try { localStorage.setItem(MEMO_KEY, JSON.stringify(memos)); } catch (e) { /* 保存できなくても表示は続ける */ }
  }

  async function init() {
    try {
      state = await Q.data.loadAll('../');
    } catch (e) {
      $('summary').textContent = 'データを読みこめませんでした：' + e.message;
      return;
    }
    const sel = $('f-genre');
    sel.appendChild(new Option('すべて', 'all'));
    state.genres.forEach(function (g) { sel.appendChild(new Option(g.name, g.id)); });
    ['f-genre', 'f-flag', 'f-time'].forEach(function (id) { $(id).addEventListener('change', renderList); });
    $('btn-copy').addEventListener('click', copyAll);
    $('btn-clear-memo').addEventListener('click', function () {
      if (!Object.keys(memos).length) return;
      if (!confirm('この画面で書いたメモを全部消します。（ゲームでの報告は、ゲームのメニューから消してください）')) return;
      memos = {};
      saveMemos();
      renderAll();
    });
    renderAll();
  }

  function renderAll() {
    renderSummary();
    renderErrors();
    renderSimilar();
    renderList();
    renderOut();
  }

  function renderSummary() {
    const box = $('summary');
    box.textContent = '';
    const table = el('table', 'sum');
    const head = el('tr');
    ['ジャンル', '問題数', '報告・メモ'].forEach(function (t) { head.appendChild(el('th', null, t)); });
    table.appendChild(head);
    const reports = Q.report.load();
    let total = 0, flagged = 0;
    state.genres.forEach(function (g) {
      const qs = state.questions.filter(function (q) { return q.genre === g.id; });
      const f = qs.filter(function (q) { return reports[q.id] || memos[q.id]; }).length;
      total += qs.length;
      flagged += f;
      const tr = el('tr');
      const name = el('td');
      const chip = el('span', 'chip', g.name);
      chip.style.background = g.color;
      chip.style.color = g.textColor;
      name.appendChild(chip);
      tr.appendChild(name);
      tr.appendChild(el('td', 'num', qs.length + ' 問'));
      tr.appendChild(el('td', 'num', f + ' 問'));
      table.appendChild(tr);
    });
    const tr = el('tr');
    tr.appendChild(el('th', null, '合計'));
    tr.appendChild(el('th', 'num', total + ' 問'));
    tr.appendChild(el('th', 'num', flagged + ' 問'));
    table.appendChild(tr);
    box.appendChild(table);
  }

  function renderErrors() {
    const withErrors = Q.validate.checkAll(state).filter(function (p) { return p.errors.length; });
    $('error-box').hidden = withErrors.length === 0;
    const ul = $('error-list');
    ul.textContent = '';
    withErrors.forEach(function (p) { ul.appendChild(el('li', 'err', p.id + '：' + p.errors.join('／'))); });
  }

  function renderSimilar() {
    const pairs = Q.similar.find(state.questions);
    $('similar-count').textContent = pairs.length ? pairs.length + ' 組あります。' : '似ている問題はありません。';
    const ul = $('similar-list');
    ul.textContent = '';
    pairs.forEach(function (p) {
      const li = el('li');
      li.appendChild(el('p', 'sim-reason', p.reason + '（似ている度合い ' + p.like + '%）'));
      li.appendChild(el('p', null, p.a.id + '：' + p.a.question));
      li.appendChild(el('p', null, p.b.id + '：' + p.b.question));
      ul.appendChild(li);
    });
  }

  function renderList() {
    const genre = $('f-genre').value;
    const onlyFlag = $('f-flag').checked;
    const onlyTime = $('f-time').checked;
    const reports = Q.report.load();
    const qs = state.questions.filter(function (q) {
      if (genre !== 'all' && q.genre !== genre) return false;
      if (onlyFlag && !reports[q.id] && !memos[q.id]) return false;
      if (onlyTime && !q.timeSensitive) return false;
      return true;
    });
    const list = $('list');
    list.textContent = '';
    $('list-count').textContent = qs.length + ' 問を表示しています。';
    qs.forEach(function (q) { list.appendChild(renderCard(q, reports[q.id])); });
  }

  function renderCard(q, report) {
    const g = state.genreMap[q.genre] || { name: q.genre, color: '#999', textColor: '#fff' };
    const card = el('article', 'card');
    card.style.borderLeftColor = g.color;

    const head = el('div', 'card-head');
    head.appendChild(el('span', 'card-id', q.id));
    const chip = el('span', 'chip', g.name);
    chip.style.background = g.color;
    chip.style.color = g.textColor;
    head.appendChild(chip);
    head.appendChild(el('span', 'tag', '★' + q.level));
    head.appendChild(el('span', 'tag', Q.data.formatLabel(state, q)));
    head.appendChild(el('span', 'tag', state.styles[q.style] || q.style));
    if (q.timeSensitive) head.appendChild(el('span', 'tag time', '時がたつと変わるかも（' + (q.asOf || '時点の記入なし') + '）'));
    if (report) head.appendChild(el('span', 'tag state-no', 'ゲームで報告あり'));
    card.appendChild(head);

    if (report) {
      card.appendChild(el('p', 'report-note',
        'ゲームでの報告（' + report.date + '）：' + Q.report.reasonLabel(report.reason) + (report.memo ? '／' + report.memo : '')));
    }

    if (q.style === 'hint' && Array.isArray(q.hints) && q.hints.length) {
      card.appendChild(el('p', 'label', 'ヒント（5秒ごとに1つずつ出る）'));
      const ol = el('ol', 'hints');
      q.hints.forEach(function (h) { ol.appendChild(el('li', null, h)); });
      card.appendChild(ol);
    }
    card.appendChild(el('p', 'q', q.question));

    if (q.type === 'choice') {
      card.appendChild(el('p', 'label', '選択肢（ゲームでは並びがばらばらになります）'));
      const ol = el('ol', 'choices');
      (q.choices || []).forEach(function (c) {
        const right = c === q.answer;
        ol.appendChild(el('li', right ? 'right' : null, c + (right ? '　← 正解' : '')));
      });
      card.appendChild(ol);
    } else {
      card.appendChild(el('p', 'label', '正解（別解もふくむ。ひらがな／カタカナ、全角／半角、空白、中黒、大文字／小文字のちがいは同じとみなします）'));
      card.appendChild(el('p', 'answers', (q.answer || []).join('　／　')));
      if (q.keypad) card.appendChild(el('p', 'label', '数字ボタンで答える問題'));
    }

    card.appendChild(el('p', 'label', '解説'));
    card.appendChild(el('p', 'explain', q.explanation));
    card.appendChild(el('p', 'label', '確認のヒント（ゲームの画面には出ない）'));
    card.appendChild(el('p', 'source', q.source || '（なし）'));

    const r = Q.validate.checkQuestion(q, state, q.genre);
    if (r.errors.length || r.warnings.length) {
      const ul = el('ul', 'card-errors');
      r.errors.forEach(function (m) { ul.appendChild(el('li', 'err', 'まちがい：' + m)); });
      r.warnings.forEach(function (m) { ul.appendChild(el('li', 'warn', '注意：' + m)); });
      card.appendChild(ul);
    }

    const actions = el('div', 'card-actions');
    const fix = el('button', 'btn', memos[q.id] ? 'メモを書きなおす' : '直してほしい');
    fix.type = 'button';
    actions.appendChild(fix);
    card.appendChild(actions);

    const memoBox = el('div', 'memo-box');
    memoBox.hidden = !memos[q.id];
    const ta = el('textarea');
    ta.rows = 2;
    ta.placeholder = 'どこがおかしいか書いてください（例：正解は〇〇ではないか）';
    ta.value = memos[q.id] || '';
    ta.addEventListener('input', function () {
      const v = ta.value.trim();
      if (v) memos[q.id] = v; else delete memos[q.id];
      saveMemos();
      renderOut();
    });
    ta.addEventListener('change', renderSummary);
    memoBox.appendChild(ta);
    card.appendChild(memoBox);
    fix.addEventListener('click', function () { memoBox.hidden = false; ta.focus(); });
    return card;
  }

  // ゲームでの報告と、この画面のメモをまとめた文
  function renderOut() {
    const reports = Q.report.load();
    const ids = Object.keys(Object.assign({}, reports, memos)).sort();
    const byId = {};
    state.questions.forEach(function (q) { byId[q.id] = q; });
    const lines = ids.map(function (id) {
      const parts = [];
      if (reports[id]) parts.push(Q.report.reasonLabel(reports[id].reason) + (reports[id].memo ? '：' + reports[id].memo : ''));
      if (memos[id]) parts.push(memos[id]);
      const qText = byId[id] ? byId[id].question : (reports[id] ? reports[id].question : '');
      return id + '（' + parts.join('／') + '）\n　問題：' + qText;
    });
    $('memo-out').value = lines.length ? '次の問題を直してください。\n' + lines.join('\n') : '';
  }

  async function copyAll() {
    const text = $('memo-out').value;
    if (!text) { $('copy-msg').textContent = '報告もメモもまだありません。'; return; }
    try {
      await navigator.clipboard.writeText(text);
      $('copy-msg').textContent = 'コピーしました。Claude Code に貼りつけてください。';
    } catch (e) {
      $('memo-out').select();
      $('copy-msg').textContent = '自動でコピーできませんでした。選ばれている文を Ctrl＋C でコピーしてください。';
    }
  }

  init();
})(window.Quiz);
