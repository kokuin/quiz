// 問題チェック画面
(function (Q) {
  'use strict';

  const MEMO_KEY = 'quizcheck.memos';
  const canSaveDirect = typeof window.showDirectoryPicker === 'function';

  let state = null;        // 読みこんだデータ
  let dirHandle = null;    // つないだ data/questions フォルダ
  const dirty = {};        // 直接保存できないブラウザで、変更があったジャンル
  let memos = loadMemos();
  let lastAction = null;   // 取り消し用
  let toastTimer = null;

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
  function saveMemos() { localStorage.setItem(MEMO_KEY, JSON.stringify(memos)); }

  // ---------- 読みこみ ----------
  async function init() {
    try {
      state = await Q.data.loadAll('../');
    } catch (e) {
      $('summary').textContent = 'データを読みこめませんでした：' + e.message;
      return;
    }
    setupFolderBox();
    setupFilters();
    $('btn-copy').addEventListener('click', copyMemos);
    $('btn-clear-memo').addEventListener('click', function () {
      if (!Object.keys(memos).length) return;
      if (!confirm('「直してほしい」のメモを全部消します。よいですか？')) return;
      memos = {};
      saveMemos();
      renderAll();
    });
    $('toast-undo').addEventListener('click', undo);
    renderAll();
  }

  function setupFolderBox() {
    if (!canSaveDirect) {
      $('folder-help').textContent =
        'このブラウザでは、ファイルに直接保存できません（Edge か Chrome なら直接保存できます）。' +
        'OKを押したあと、下に出るボタンでファイルをダウンロードし、data → questions フォルダのファイルと入れかえてください。';
      $('btn-connect').hidden = true;
      return;
    }
    $('btn-connect').addEventListener('click', connectFolder);
    setFolderStatus('まだつないでいません。OKを押す前につないでください。', '');
  }

  function setFolderStatus(text, kind) {
    const s = $('folder-status');
    s.textContent = text;
    s.className = 'status' + (kind ? ' ' + kind : '');
  }

  async function connectFolder() {
    let handle;
    try {
      handle = await window.showDirectoryPicker({ id: 'quiz-questions', mode: 'readwrite' });
    } catch (e) {
      return; // 選ぶのをやめたとき
    }
    // 必要なファイルがそろっているか
    const missing = [];
    for (const g of state.genres) {
      try { await handle.getFileHandle(g.id + '.json'); } catch (e) { missing.push(g.id + '.json'); }
    }
    if (missing.length) {
      setFolderStatus('このフォルダには ' + missing.join('、') + ' がありません。data → questions フォルダを選んでください。', 'ng');
      return;
    }
    dirHandle = handle;
    try {
      const files = [];
      for (const g of state.genres) files.push(await readFile(g.id));
      replaceFiles(files);
    } catch (e) {
      dirHandle = null;
      setFolderStatus('ファイルを読みこめませんでした：' + e.message, 'ng');
      return;
    }
    setFolderStatus('つなぎました（' + handle.name + ' フォルダ）。OKを押すと、すぐファイルに保存されます。', 'ok');
    renderAll();
  }

  function replaceFiles(files) {
    state = Q.data.makeState(
      { genres: state.genres, formats: state.formats, styles: state.styles },
      state.balance,
      files
    );
  }

  async function readFile(genreId) {
    const fh = await dirHandle.getFileHandle(genreId + '.json');
    const file = await fh.getFile();
    return JSON.parse(await file.text());
  }

  async function writeFile(genreId, obj) {
    const fh = await dirHandle.getFileHandle(genreId + '.json');
    const w = await fh.createWritable();
    await w.write(JSON.stringify(obj, null, 2) + '\n');
    await w.close();
  }

  // ---------- 確認済みにする／もどす ----------
  async function setChecked(id, value) {
    const genreId = id.split('-')[0];
    const idx = state.genres.findIndex(function (g) { return g.id === genreId; });
    if (idx < 0) return false;

    if (canSaveDirect) {
      if (!dirHandle) {
        alert('先に、上の「フォルダをつなぐ」を押して data → questions フォルダを選んでください。');
        return false;
      }
      try {
        // ほかで書きかえられていてもこわさないよう、保存の直前にファイルを読み直す
        const fresh = await readFile(genreId);
        const q = fresh.questions.find(function (x) { return x.id === id; });
        if (!q) { alert(id + ' がファイルの中に見つかりません。ページを開き直してください。'); return false; }
        q.checked = value;
        await writeFile(genreId, fresh);
        const files = state.files.slice();
        files[idx] = fresh;
        replaceFiles(files);
      } catch (e) {
        alert('保存できませんでした：' + e.message + '\nもう一度「フォルダをつなぐ」を押してから、やり直してください。');
        return false;
      }
    } else {
      const q = state.files[idx].questions.find(function (x) { return x.id === id; });
      if (!q) return false;
      q.checked = value;
      dirty[genreId] = true;
    }
    return true;
  }

  async function onOk(id, value) {
    const ok = await setChecked(id, value);
    if (!ok) return;
    lastAction = { id: id, value: value };
    showToast(id + (value ? ' を確認済みにしました' : ' を未確認にもどしました'));
    renderAll();
  }

  async function undo() {
    if (!lastAction) return;
    const a = lastAction;
    lastAction = null;
    hideToast();
    const ok = await setChecked(a.id, !a.value);
    if (ok) renderAll();
  }

  function showToast(text) {
    $('toast-text').textContent = text;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 6000);
  }
  function hideToast() { $('toast').hidden = true; }

  // ---------- 表示 ----------
  function renderAll() {
    renderSummary();
    renderErrors();
    renderList();
    renderMemos();
    renderDownloads();
  }

  function renderSummary() {
    const box = $('summary');
    box.textContent = '';
    const table = el('table', 'sum');
    const head = el('tr');
    ['ジャンル', '確認済み', '未確認', '合計'].forEach(function (t) { head.appendChild(el('th', null, t)); });
    table.appendChild(head);
    let total = 0, done = 0, mainDone = 0;
    const must = state.balance.set.mustIncludeOneOf;
    state.genres.forEach(function (g) {
      const qs = state.questions.filter(function (q) { return q.genre === g.id; });
      const c = qs.filter(function (q) { return q.checked === true; }).length;
      total += qs.length;
      done += c;
      if (must.indexOf(g.id) >= 0) mainDone += c;
      const tr = el('tr');
      const name = el('td');
      const chip = el('span', 'chip', g.name);
      chip.style.background = g.color;
      chip.style.color = g.textColor;
      name.appendChild(chip);
      tr.appendChild(name);
      tr.appendChild(el('td', 'num', c + ' 問'));
      tr.appendChild(el('td', 'num', (qs.length - c) + ' 問'));
      tr.appendChild(el('td', 'num', qs.length + ' 問'));
      table.appendChild(tr);
    });
    const tr = el('tr');
    tr.appendChild(el('th', null, '合計'));
    tr.appendChild(el('th', 'num', done + ' 問'));
    tr.appendChild(el('th', 'num', (total - done) + ' 問'));
    tr.appendChild(el('th', 'num', total + ' 問'));
    table.appendChild(tr);
    box.appendChild(table);

    const set = state.balance.set;
    const need = set.rounds * set.panels;
    const needMain = set.rounds;
    const mainNames = must.map(function (id) { return state.genreMap[id] ? state.genreMap[id].name : id; }).join('か');
    const p = el('p', 'playable');
    if (done >= need && mainDone >= needMain) {
      p.textContent = '確認済みの問題で、練習を1セット遊べます。';
      p.classList.add('ok');
    } else {
      const parts = [];
      if (done < need) parts.push('全体であと ' + (need - done) + ' 問');
      if (mainDone < needMain) parts.push(mainNames + 'があと ' + (needMain - mainDone) + ' 問');
      p.textContent = '1セット遊ぶには、確認済みの問題が ' + need + ' 問（うち' + mainNames + 'が ' + needMain + ' 問）必要です。' + parts.join('、') + ' 確認してください。';
      p.classList.add('ng');
    }
    box.appendChild(p);
  }

  function renderErrors() {
    const problems = Q.validate.checkAll(state);
    const withErrors = problems.filter(function (p) { return p.errors.length; });
    $('error-box').hidden = withErrors.length === 0;
    const ul = $('error-list');
    ul.textContent = '';
    withErrors.forEach(function (p) {
      ul.appendChild(el('li', 'err', p.id + '：' + p.errors.join('／')));
    });
  }

  function setupFilters() {
    const sel = $('f-genre');
    sel.appendChild(new Option('すべて', 'all'));
    state.genres.forEach(function (g) { sel.appendChild(new Option(g.name, g.id)); });
    ['f-genre', 'f-state', 'f-time', 'f-memo'].forEach(function (id) {
      $(id).addEventListener('change', renderList);
    });
  }

  function filtered() {
    const genre = $('f-genre').value;
    const st = $('f-state').value;
    const onlyTime = $('f-time').checked;
    const onlyMemo = $('f-memo').checked;
    return state.questions.filter(function (q) {
      if (genre !== 'all' && q.genre !== genre) return false;
      if (st === 'checked' && q.checked !== true) return false;
      if (st === 'unchecked' && q.checked === true) return false;
      if (onlyTime && !q.timeSensitive) return false;
      if (onlyMemo && !memos[q.id]) return false;
      return true;
    });
  }

  function renderList() {
    const list = $('list');
    list.textContent = '';
    const qs = filtered();
    $('list-count').textContent = qs.length + ' 問を表示しています。';
    qs.forEach(function (q) { list.appendChild(renderCard(q)); });
  }

  function renderCard(q) {
    const g = state.genreMap[q.genre] || { name: q.genre, color: '#999', textColor: '#fff' };
    const card = el('article', 'card' + (q.checked ? ' is-checked' : ''));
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
    head.appendChild(el('span', q.checked ? 'tag state-ok' : 'tag state-no', q.checked ? '確認済み' : '未確認'));
    card.appendChild(head);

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
      card.appendChild(el('p', 'label', '正解（別解もふくむ。ひらがな／カタカナ、全角／半角、空白、大文字／小文字のちがいは同じとみなします）'));
      card.appendChild(el('p', 'answers', (q.answer || []).join('　／　')));
      if (q.keypad) card.appendChild(el('p', 'label', '数字ボタンで答える問題'));
    }

    card.appendChild(el('p', 'label', '解説（図鑑に入る）'));
    card.appendChild(el('p', 'explain', q.explanation));
    card.appendChild(el('p', 'label', '確認のヒント（画面には出ない）'));
    card.appendChild(el('p', 'source', q.source || '（なし）'));

    const r = Q.validate.checkQuestion(q, state, q.genre);
    if (r.errors.length || r.warnings.length) {
      const ul = el('ul', 'card-errors');
      r.errors.forEach(function (m) { ul.appendChild(el('li', 'err', 'まちがい：' + m)); });
      r.warnings.forEach(function (m) { ul.appendChild(el('li', 'warn', '注意：' + m)); });
      card.appendChild(ul);
    }

    const actions = el('div', 'card-actions');
    if (q.checked) {
      const back = el('button', 'btn', '未確認にもどす');
      back.type = 'button';
      back.addEventListener('click', function () { onOk(q.id, false); });
      actions.appendChild(back);
    } else {
      const ok = el('button', 'btn btn-ok', 'OK（確認済みにする）');
      ok.type = 'button';
      if (r.errors.length) { ok.disabled = true; ok.title = 'データのまちがいを直してからOKにできます'; }
      ok.addEventListener('click', function () { onOk(q.id, true); });
      actions.appendChild(ok);
    }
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
      renderMemos();
    });
    memoBox.appendChild(ta);
    card.appendChild(memoBox);
    fix.addEventListener('click', function () {
      memoBox.hidden = false;
      ta.focus();
    });
    return card;
  }

  function renderMemos() {
    const lines = Object.keys(memos).sort().map(function (id) { return id + '：' + memos[id]; });
    $('memo-out').value = lines.length ? '次の問題を直してください。\n' + lines.join('\n') : '';
  }

  async function copyMemos() {
    const text = $('memo-out').value;
    if (!text) { alert('メモはまだありません。'); return; }
    try {
      await navigator.clipboard.writeText(text);
      showToast('コピーしました');
    } catch (e) {
      $('memo-out').select();
      alert('自動でコピーできませんでした。選んだ文字を Ctrl＋C でコピーしてください。');
    }
  }

  // 直接保存できないブラウザ用：変更したファイルをダウンロード
  function renderDownloads() {
    if (canSaveDirect) return;
    const area = $('download-area');
    area.textContent = '';
    const ids = Object.keys(dirty);
    area.hidden = ids.length === 0;
    if (!ids.length) return;
    area.appendChild(el('p', 'status ng', '保存していない変更があります。下のボタンでダウンロードして、data → questions のファイルと入れかえてください。'));
    const row = el('div', 'row');
    ids.forEach(function (gid) {
      const idx = state.genres.findIndex(function (g) { return g.id === gid; });
      const b = el('button', 'btn', gid + '.json をダウンロード');
      b.type = 'button';
      b.addEventListener('click', function () {
        const blob = new Blob([JSON.stringify(state.files[idx], null, 2) + '\n'], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = gid + '.json';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        delete dirty[gid];
        renderDownloads();
      });
      row.appendChild(b);
    });
    area.appendChild(row);
  }

  init();
})(window.Quiz);
