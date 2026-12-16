// 1問の画面：問題文・4択・入力・数字ボタン・段階ヒント・残り時間・答え合わせ
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let cur = null;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function setGenreColor(node, g) {
    node.style.setProperty('--g', g.color);
    node.style.setProperty('--gt', g.textColor);
  }

  // ---------- 開始 ----------
  // help はお助けが使えるときだけ：{ skill, left(), spend(), swap() }
  // rule は自力チャレンジのときだけ：{ seconds, hintRates }（見るほど点が下がるヒントと「おしい！」がつく）
  function start(q, ctx, onAnswer, help, rule) {
    stop();
    const b = ctx.state.balance;
    const isHint = q.style === 'hint' && Array.isArray(q.hints) && q.hints.length > 0;
    const interval = b.time.hintInterval;
    const hintPhase = isHint ? (q.hints.length - 1) * interval : 0;
    const limit = rule ? rule.seconds : b.time[q.type];
    cur = {
      q: q,
      ctx: ctx,
      onAnswer: onAnswer,
      isHint: isHint,
      interval: interval,
      hintPhase: hintPhase,
      total: hintPhase + limit, // 段階ヒントは「ヒントの時間＋制限時間」が全体の時間
      startAt: performance.now(),
      shownHints: 0,
      done: false,
      timer: 0,
      warned: 0,
      keyHandler: null,
      keypadValue: '',
      help: help || null,
      halved: false, // 「2つ消す」を使った
      guard: false,  // 「もう一回」がきいている
      rule: rule || null,
      hints: 0,        // 見たヒントの数
      asChoice: false, // ヒントで4択に変えた
      nearUsed: false  // 「おしい！」を出した
    };

    renderTags(q, ctx.state);
    $('q-text').textContent = q.question;
    const hints = $('q-hints');
    hints.textContent = '';
    hints.hidden = !isHint;
    if (isHint) showHints(1);
    $('q-feedback').hidden = true;
    $('q-feedback').textContent = '';
    renderAnswerArea(q, b);
    // 自力チャレンジのヒントは、キーボードや数字ボタンで見えなくならないよう、答える場所の上に出す
    $('screen-question').insertBefore($('q-help'), rule ? $('q-answer') : $('q-feedback'));
    $('screen-question').classList.toggle('typed', !!rule);
    if (rule) renderHints();
    else renderHelp();
    Q.effect.replay($('q-text'), 'enter');
    Q.effect.replay($('q-answer'), 'enter');
    $('timer-track').classList.remove('last');
    tick();
    cur.timer = setInterval(tick, 100);
  }

  function stop() {
    if (!cur) return;
    clearInterval(cur.timer);
    $('timer-track').classList.remove('last');
    if (cur.keyHandler) document.removeEventListener('keydown', cur.keyHandler);
    cur.keyHandler = null;
    cur.done = true;
  }

  function renderTags(q, state) {
    const box = $('q-tags');
    box.textContent = '';
    const g = state.genreMap[q.genre];
    const chip = el('span', 'q-tag genre', g.name);
    setGenreColor(chip, g);
    box.appendChild(chip);
    box.appendChild(el('span', 'q-tag', '★' + q.level));
    box.appendChild(el('span', 'q-tag', Q.data.formatLabel(state, q)));
    const topic = q.topic && state.topicMap[q.topic];
    if (topic) box.appendChild(el('span', 'q-tag', topic.name));
    if (!topic || q.style !== 'normal') box.appendChild(el('span', 'q-tag', state.styles[q.style] || q.style));
  }

  function showHints(n) {
    const ol = $('q-hints');
    while (cur.shownHints < n) {
      const li = el('li', 'new', cur.q.hints[cur.shownHints]);
      ol.appendChild(li);
      cur.shownHints++;
    }
  }

  // ---------- 時間 ----------
  function tick() {
    if (!cur || cur.done) return;
    const elapsed = (performance.now() - cur.startAt) / 1000;
    const remaining = Math.max(0, cur.total - elapsed);

    if (cur.isHint) {
      const n = Math.min(cur.q.hints.length, 1 + Math.floor(elapsed / cur.interval));
      if (n > cur.shownHints) showHints(n);
    }

    const ratio = cur.total > 0 ? Math.min(1, remaining / cur.total) : 0;
    const bar = $('timer-bar');
    bar.style.width = (ratio * 100).toFixed(1) + '%';
    bar.classList.toggle('warn', ratio <= 0.5 && ratio > 0.25);
    bar.classList.toggle('danger', ratio <= 0.25);

    // 残りわずかになったら、1秒ごとに合図を出す
    const left = Math.ceil(remaining);
    if (left > 0 && left <= cur.ctx.state.balance.sound.warnSeconds && left !== cur.warned) {
      cur.warned = left;
      $('timer-track').classList.add('last');
      Q.sound.play('tick');
    }

    const text = $('timer-text');
    if (cur.isHint && cur.shownHints < cur.q.hints.length) {
      const next = Math.ceil(cur.interval - (elapsed % cur.interval));
      text.textContent = 'ヒント' + cur.shownHints + '/' + cur.q.hints.length + '・次まで' + next + '秒';
    } else {
      text.textContent = '残り ' + Math.ceil(remaining) + '秒';
    }

    if (remaining <= 0) finish('', true);
  }

  // ---------- 答える場所 ----------
  function renderAnswerArea(q, b) {
    const area = $('q-answer');
    area.textContent = '';
    if (q.type === 'choice') {
      const list = el('div', 'choice-list');
      Q.panel.shuffle(q.choices).forEach(function (c) {
        const btn = el('button', 'choice', c);
        btn.type = 'button';
        btn.dataset.value = c;
        btn.addEventListener('click', function () { finish(c, false); });
        list.appendChild(btn);
      });
      area.appendChild(list);
    } else if (q.keypad) {
      renderKeypad(area, b);
    } else {
      renderTextInput(area, b);
    }
  }

  function renderTextInput(area, b) {
    const form = el('form', 'input-row');
    form.noValidate = true;
    const input = el('input', 'text-input');
    input.type = 'text';
    input.id = 'answer-input';
    input.maxLength = b.input.maxLength;
    input.autocomplete = 'off';
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.spellcheck = false;
    input.setAttribute('enterkeyhint', 'done');
    input.setAttribute('aria-label', '答え');
    input.placeholder = 'ここに答えを入力';
    const ok = el('button', 'btn btn-primary', '決定');
    ok.type = 'submit';
    form.appendChild(input);
    form.appendChild(ok);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const v = input.value.trim();
      if (!v) { input.focus(); return; }
      finish(v, false);
    });
    // スマホのキーボードで隠れないよう、入力欄を画面の見えるところへ
    input.addEventListener('focus', function () {
      setTimeout(function () { form.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 300);
    });
    area.appendChild(form);
    setTimeout(function () { input.focus(); }, 50);
  }

  function renderKeypad(area, b) {
    const display = el('div', 'keypad-display');
    display.id = 'keypad-display';
    display.setAttribute('aria-live', 'polite');
    area.appendChild(display);

    const pad = el('div', 'keypad');
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'クリア', '0', '消す'];
    keys.forEach(function (k) {
      const btn = el('button', 'key' + (k.length > 1 ? ' small' : ''), k);
      btn.type = 'button';
      btn.addEventListener('click', function () { pressKey(k, b); });
      pad.appendChild(btn);
    });
    area.appendChild(pad);

    const ok = el('button', 'btn btn-primary keypad-ok', '決定');
    ok.type = 'button';
    ok.addEventListener('click', function () { pressKey('決定', b); });
    area.appendChild(ok);

    // PCのキーボードでも打てるようにする
    cur.keyHandler = function (e) {
      if (/^[0-9]$/.test(e.key)) { pressKey(e.key, b); e.preventDefault(); }
      else if (e.key === 'Backspace') { pressKey('消す', b); e.preventDefault(); }
      else if (e.key === 'Enter') { pressKey('決定', b); e.preventDefault(); }
    };
    document.addEventListener('keydown', cur.keyHandler);
  }

  function pressKey(k, b) {
    if (!cur || cur.done) return;
    if (k === '決定') {
      if (cur.keypadValue) finish(cur.keypadValue, false);
      return;
    }
    if (k === 'クリア') cur.keypadValue = '';
    else if (k === '消す') cur.keypadValue = cur.keypadValue.slice(0, -1);
    else if (cur.keypadValue.length < b.input.keypadMaxLength) cur.keypadValue += k;
    $('keypad-display').textContent = cur.keypadValue;
  }

  // ---------- お助け ----------
  function renderHelp(message) {
    const box = $('q-help');
    box.textContent = '';
    const h = cur.help;
    box.hidden = !h;
    if (!h) return;
    const left = h.left();
    const btn = el('button', 'btn btn-help', 'お助け：' + h.skill.name + '（あと' + left + '回）');
    btn.type = 'button';
    btn.disabled = left <= 0 || (h.skill.id === 'half' && cur.halved) || (h.skill.id === 'retry' && cur.guard);
    btn.addEventListener('click', useHelp);
    box.appendChild(btn);
    if (message) box.appendChild(el('p', 'help-message', message));
  }

  function useHelp() {
    if (!cur || cur.done || !cur.help || cur.help.left() <= 0) return;
    const b = cur.ctx.state.balance;
    const h = cur.help;
    if (h.skill.id === 'swap') {
      if (!h.swap()) return;
      Q.sound.play('help');
      return; // 新しい問題の画面に変わっている
    }
    h.spend();
    Q.sound.play('help');
    if (h.skill.id === 'time') {
      cur.total += b.help.addSeconds;
      cur.warned = 0;
      $('timer-track').classList.remove('last');
      tick();
      renderHelp('残り時間が' + b.help.addSeconds + '秒ふえた！');
    } else if (h.skill.id === 'retry') {
      cur.guard = true;
      renderHelp('次の答えがまちがいでも、1回だけ答え直せます。');
    } else {
      cur.halved = true;
      renderHelp(half(b));
    }
  }

  // まちがいの選択肢を2つ消す。入力問題では、最初の1文字（1文字の答えなら、3つの候補）を教える
  function half(b) {
    const q = cur.q;
    if (q.type === 'choice') {
      const wrong = Array.prototype.filter.call(document.querySelectorAll('#q-answer .choice'), function (n) {
        return n.dataset.value !== q.answer && !n.disabled;
      });
      Q.panel.shuffle(wrong).slice(0, 2).forEach(function (n) {
        n.disabled = true;
        n.classList.add('erased');
      });
      return 'まちがいを2つ消した！';
    }
    const a = q.answer[0];
    if (a.length > 1) return '最初の1文字は「' + a[0] + '」。全部で' + a.length + '文字。';
    const pool = (q.keypad ? '123456789' : b.help.decoys).split('').filter(function (c) { return q.answer.indexOf(c) < 0; });
    const three = Q.panel.shuffle(Q.panel.shuffle(pool).slice(0, 2).concat(a));
    return '答えは「' + three.join('」「') + '」のどれか。';
  }

  // 「もう一回」がきいているときのまちがい：答えを見せずに、続きから答え直す
  function secondChance(given) {
    cur.guard = false;
    Q.sound.play('wrong');
    if (cur.q.type === 'choice') {
      document.querySelectorAll('#q-answer .choice').forEach(function (n) {
        if (n.dataset.value === given) { n.disabled = true; n.classList.add('wrong'); }
      });
    } else {
      const input = $('answer-input');
      if (input) { input.value = ''; input.focus(); }
      const display = $('keypad-display');
      if (display) { cur.keypadValue = ''; display.textContent = ''; }
      Q.effect.replay(input || display, 'shake');
    }
    renderHelp('「' + given + '」はちがうみたい。もう一回！');
  }

  // ---------- 自力チャレンジのヒント ----------
  function hintRate() { return cur.hints ? cur.rule.hintRates[cur.hints - 1] : 1; }

  function renderHints(message) {
    const box = $('q-help');
    box.textContent = '';
    box.hidden = false;
    const q = cur.q;
    if (message) box.appendChild(el('p', 'help-message', message));
    if (cur.hints && !cur.asChoice) box.appendChild(el('p', 'typed-hint', cur.hintShown));
    if (cur.hints < Q.typed.hintCount(q)) {
      const btn = el('button', 'btn btn-help');
      btn.type = 'button';
      btn.appendChild(document.createTextNode('ヒント' + (cur.hints + 1) + '：' + Q.typed.hintLabel(q, cur.hints)));
      btn.appendChild(el('small', null, '（点は' + cur.rule.hintRates[cur.hints] * 10 + '割）'));
      btn.addEventListener('click', takeHint);
      box.appendChild(btn);
    }
  }

  function takeHint() {
    if (!cur || cur.done || cur.hints >= Q.typed.hintCount(cur.q)) return;
    const b = cur.ctx.state.balance;
    Q.sound.play('help');
    cur.hints++;
    if (cur.hints === 3) {
      // もとの4択の問題にもどす
      cur.asChoice = true;
      if (cur.keyHandler) document.removeEventListener('keydown', cur.keyHandler);
      cur.keyHandler = null;
      $('q-text').textContent = cur.q.original.question;
      renderAnswerArea(cur.q.original, b);
    } else {
      cur.hintShown = Q.typed.hintText(cur.q, cur.hints - 1, cur.ctx.state.hard.decoys);
    }
    renderHints();
    const input = $('answer-input');
    if (input) input.focus();
  }

  // 1文字ちがいのときは、1回だけ打ち直せる
  function nearMiss(given) {
    cur.nearUsed = true;
    Q.sound.play('help');
    renderHints('おしい！「' + given + '」は1文字ちがい。もう一度！');
    const input = $('answer-input');
    input.focus();
    Q.effect.replay(input, 'shake');
  }

  // ---------- 答えたとき ----------
  function finish(given, timedOut) {
    if (!cur || cur.done) return;
    const elapsed = (performance.now() - cur.startAt) / 1000;
    const remaining = timedOut ? 0 : Math.max(0, cur.total - elapsed);
    const q = cur.q;
    const form = cur.asChoice ? q.original : q; // いま答えている形
    const correct = !timedOut && (form.type === 'choice'
      ? given === form.answer
      : Q.answer.isCorrect(given, form.answer));
    if (cur.rule && !correct && !timedOut && !cur.asChoice && !cur.nearUsed && Q.typed.isNear(given, q, cur.ctx.state)) {
      nearMiss(given);
      return;
    }
    if (!correct && !timedOut && cur.guard) { secondChance(given); return; }
    stop();
    $('q-help').hidden = true;

    // 答える場所を止めて、正解を見せる
    document.querySelectorAll('#q-answer button, #q-answer input').forEach(function (n) { n.disabled = true; });
    if (form.type === 'choice') {
      document.querySelectorAll('#q-answer .choice').forEach(function (btn) {
        if (btn.dataset.value === form.answer) btn.classList.add('right');
        else if (btn.dataset.value === given) btn.classList.add('wrong');
      });
    } else if (!correct && !timedOut) {
      const givenBox = $('answer-input') || $('keypad-display');
      if (givenBox) givenBox.classList.add('shake');
    }
    if (cur.isHint) showHints(q.hints.length);
    const active = document.activeElement;
    if (active && active.blur) active.blur(); // スマホのキーボードを閉じる

    cur.onAnswer({ q: q, given: given, correct: correct, timedOut: timedOut, remaining: remaining, total: cur.total, typed: form.type === 'input', hints: cur.hints, rate: cur.rule ? hintRate() : 1 });
  }

  // ---------- 答え合わせの表示 ----------
  // 案内役のセリフの場面を決める
  function feedbackScene(res, info) {
    if (res.timedOut) return 'timeout';
    if (!res.correct) return 'wrong';
    if (info && info.big) return 'big';
    if (info && Math.random() < 0.5) return 'streak';
    if (!cur.isHint && res.remaining / res.total >= 0.8) return 'fast';
    return 'correct';
  }

  // pts は正解のときだけ。streak は答えたあとの連続正解数
  // opt：{ scene: 案内役の場面を決めておくとき, note: ライフが減ったなどの知らせ, good: うれしい知らせ }
  function showFeedback(res, pts, streak, isLast, onNext, opt) {
    opt = opt || {};
    const q = res.q;
    const box = $('q-feedback');
    box.textContent = '';

    Q.sound.play(res.correct ? 'correct' : 'wrong', { streak: streak });
    const info = res.correct ? Q.effect.streakInfo(streak) : null;
    if (info && info.big) Q.sound.play('streak');

    // 左に案内役、右に「正解！」・連続正解・セリフ
    const head = el('div', 'fb-head');
    const headText = el('div', 'fb-head-text');
    const chara = Q.character.build(opt.scene || feedbackScene(res, info), { n: streak });
    if (chara) {
      head.className += ' ' + chara.className;
      head.appendChild(chara.querySelector('.chara-pic'));
    }
    head.appendChild(headText);
    box.appendChild(head);

    let mark;
    if (res.correct) mark = el('p', 'fb-mark good', '○ 正解！');
    else if (res.timedOut) mark = el('p', 'fb-mark bad', '時間切れ');
    else mark = el('p', 'fb-mark bad', '× ざんねん');
    headText.appendChild(mark);
    if (info) headText.appendChild(el('p', 'fb-streak' + (info.big ? ' big' : ''), info.text));
    if (chara) headText.appendChild(chara.querySelector('.chara-bubble'));

    if (opt.note) box.appendChild(el('p', 'fb-life', opt.note));

    if (opt.good) box.appendChild(el('p', 'fb-good', opt.good));
    if (res.added) box.appendChild(el('p', 'fb-good', '📖 雑学図鑑に入りました'));

    const answerText = q.shown || (q.type === 'choice' ? q.answer : q.answer[0]);
    const line = el('p', 'fb-line');
    line.appendChild(document.createTextNode('正解：'));
    line.appendChild(el('span', 'fb-answer', answerText));
    box.appendChild(line);
    if (q.type === 'input' && res.given) {
      box.appendChild(el('p', 'fb-line', 'あなたの答え：' + res.given));
    }

    box.appendChild(el('p', 'fb-explain', q.explanation));

    const table = el('table', 'fb-points');
    if (pts) {
      const baseNote = '★' + q.level + (q.type === 'input' ? '・入力×' + cur.ctx.state.balance.score.inputMultiplier : '');
      addRow(table, '基本点（' + baseNote + '）', pts.base);
      addRow(table, '早さボーナス', pts.speed);
      if (pts.streakBonus > 0) addRow(table, '連続正解ボーナス（' + streak + '連続・+' + pts.streakRate + '%）', pts.streakBonus);
      if (pts.hintCut) addRow(table, 'ヒント' + res.hints + 'つ（' + res.rate * 10 + '割になる）', -pts.hintCut);
      Q.effect.countUp(addRow(table, 'この問題の点数', pts.total, 'total'), pts.total, { from: 0, prefix: '+', suffix: '点' });
    } else {
      addRow(table, 'この問題の点数（連続正解はここで切れます）', 0, 'total');
    }
    box.appendChild(table);

    const next = el('button', 'btn btn-primary', isLast ? '結果を見る' : '次へ');
    next.type = 'button';
    next.addEventListener('click', onNext);
    box.appendChild(next);

    // 「この問題、変かも」：報告はこの端末に保存される
    const report = el('button', 'btn btn-report');
    report.type = 'button';
    const setReportLabel = function () {
      const done = Q.report.has(q.id);
      report.textContent = done ? '報告しました（書きなおす）' : 'この問題、変かも';
      report.classList.toggle('is-done', done);
    };
    setReportLabel();
    report.addEventListener('click', function () { Q.report.open(q, setReportLabel, res.typed && !res.correct ? res.given : ''); });
    box.appendChild(report);

    if (res.correct) Q.cutin.show(streak);

    box.hidden = false;
    setTimeout(function () {
      box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      next.focus({ preventScroll: true });
    }, 50);
  }

  function addRow(table, label, value, cls) {
    const tr = el('tr', cls || null);
    tr.appendChild(el('td', null, label));
    const num = el('td', 'num', (value > 0 ? '+' : '') + value + '点');
    tr.appendChild(num);
    table.appendChild(tr);
    return num;
  }

  Q.quiz = { start: start, stop: stop, showFeedback: showFeedback, setGenreColor: setGenreColor };
})(window.Quiz);
