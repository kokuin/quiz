// 問題データの点検（チェック画面とゲームの両方で使う）
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const BANNED_CHOICES = ['どれも正しい', 'どれもちがう', 'どれも違う', 'すべて正しい', 'すべてちがう'];

  // 1問を点検して、まちがい（errors）と注意（warnings）を返す
  function checkQuestion(q, state, fileGenre) {
    const errors = [];
    const warnings = [];
    const err = function (m) { errors.push(m); };
    const warn = function (m) { warnings.push(m); };

    if (!q || typeof q !== 'object') return { errors: ['問題の形になっていません'], warnings: warnings };

    if (!state.genreMap[q.genre]) err('genre「' + q.genre + '」は知らないジャンルです');
    if (fileGenre && q.genre !== fileGenre) err('genre「' + q.genre + '」がファイル（' + fileGenre + '）と合いません');
    if (typeof q.id !== 'string' || !/^[a-z]+-\d{4}$/.test(q.id)) err('id の形がちがいます（例 zatu-0012）');
    else if (q.id.split('-')[0] !== q.genre) err('id の前半がジャンルと合いません');

    if (state.topicMap && q.genre === state.topicGenre && !state.topicMap[q.topic]) err('話題 topic「' + q.topic + '」は知らない話題です');
    if ([1, 2, 3].indexOf(q.level) < 0) err('level は 1〜3 にしてください');
    if (!state.styles[q.style]) err('style「' + q.style + '」は知らないタイプです');
    if (typeof q.question !== 'string' || !q.question.trim()) err('問題文がありません');

    if (q.type === 'choice') {
      if (!Array.isArray(q.choices) || q.choices.length !== 4) err('4択の選択肢が4つではありません');
      else {
        if (new Set(q.choices).size !== 4) err('同じ選択肢があります');
        if (q.choices.indexOf(q.answer) < 0) err('正解が選択肢の中にありません');
        q.choices.forEach(function (c) {
          if (BANNED_CHOICES.indexOf(String(c).trim()) >= 0) err('使わない選択肢「' + c + '」があります');
        });
      }
      if (q.keypad) warn('4択なのに keypad が true です');
    } else if (q.type === 'input') {
      if (!Array.isArray(q.answer) || q.answer.length === 0) err('入力問題の正解がリストになっていません');
      else {
        q.answer.forEach(function (a) {
          if (typeof a !== 'string' || !a.trim()) err('空の正解があります');
          if (q.keypad && !/^\d+$/.test(String(a))) err('数字ボタンの問題なのに、数字でない正解「' + a + '」があります');
        });
        // 長い別解（フルネームなど）はあってよい。いちばん短い正解が10文字をこえるときだけ注意する
        const shortest = Math.min.apply(null, q.answer.map(function (a) { return String(a).length; }));
        if (shortest > 10) warn('正解が10文字をこえています（打つのに時間がかかります）');
      }
    } else {
      err('type は choice か input にしてください');
    }

    if (q.style === 'hint') {
      if (!Array.isArray(q.hints) || q.hints.length < 2) err('段階ヒントのヒントが2つ以上ありません');
    } else if (Array.isArray(q.hints) && q.hints.length > 0) {
      warn('段階ヒントではないのにヒントが入っています（使われません）');
    }

    if (typeof q.explanation !== 'string' || !q.explanation.trim()) err('解説がありません');
    if (typeof q.source !== 'string' || !q.source.trim()) warn('確認のヒント（source）がありません');
    if (q.timeSensitive && !q.asOf) err('時がたつと変わる問題なのに、いつの時点か（asOf）がありません');

    return { errors: errors, warnings: warnings };
  }

  // 全問を点検する。id の重複も調べる
  function checkAll(state) {
    const list = [];
    const seen = {};
    state.files.forEach(function (f) {
      (f.questions || []).forEach(function (q) {
        const r = checkQuestion(q, state, f.genre);
        if (q && q.id) {
          if (seen[q.id]) r.errors.push('id「' + q.id + '」が重複しています');
          seen[q.id] = true;
        }
        if (r.errors.length || r.warnings.length) {
          list.push({ id: (q && q.id) || '（idなし）', errors: r.errors, warnings: r.warnings });
        }
      });
    });
    return list.concat(checkTyping(state));
  }

  // 自力チャレンジの、打つ答えのリスト（data/typing.json）の点検
  function checkTyping(state) {
    const list = [];
    const norm = Q.answer.normalize;
    const bare = function (t) { return norm(String(t).replace(/（.*?）/g, '')); };
    Object.keys(state.typing || {}).forEach(function (id) {
      const t = state.typing[id];
      const errors = [];
      const q = state.questions.filter(function (x) { return x.id === id; })[0];
      if (!q) errors.push('typing.json にあるのに、問題がありません');
      else if (q.type !== 'choice') errors.push('typing.json に入れられるのは4択の問題だけです');
      if (!Array.isArray(t.answer) || !t.answer.length) errors.push('打つ答えのリストがありません');
      else {
        t.answer.forEach(function (a) {
          if (!norm(a)) errors.push('空の答えがあります');
          if (a.length > state.balance.input.maxLength) errors.push('答え「' + a + '」が長すぎて打てません');
          if (t.keypad && !/^\d+$/.test(a)) errors.push('数字ボタンなのに、数字でない答え「' + a + '」があります');
        });
        if (q && q.type === 'choice') {
          const ok = t.answer.map(norm);
          q.choices.forEach(function (c) {
            if (c !== q.answer && (ok.indexOf(norm(c)) >= 0 || ok.indexOf(bare(c)) >= 0)) errors.push('まちがいの選択肢「' + c + '」が、打つ答えに入っています');
          });
        }
      }
      if (errors.length) list.push({ id: id, errors: errors, warnings: [] });
    });
    return list;
  }

  Q.validate = { checkQuestion: checkQuestion, checkAll: checkAll };
})(window.Quiz);
