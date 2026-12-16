// データ（ジャンル・数値・問題）の読みこみ
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  async function getJSON(path) {
    const res = await fetch(path, { cache: 'no-store' });
    if (!res.ok) throw new Error(path + ' を読みこめませんでした（' + res.status + '）');
    return res.json();
  }

  // base はこのページから見た、ゲームのフォルダの場所（ゲームは ''、tools は '../'）
  async function loadAll(base) {
    base = base || '';
    const genreData = await getJSON(base + 'data/genres.json');
    const balance = await getJSON(base + 'data/balance.json');
    const files = await Promise.all(
      genreData.genres.map(function (g) {
        return getJSON(base + 'data/questions/' + g.id + '.json');
      })
    );
    const state = makeState(genreData, balance, files);
    const topicData = await getJSON(base + 'data/topics.json');
    state.topicGenre = topicData.genre;
    state.topics = topicData.topics;
    state.topicMap = {};
    state.topics.forEach(function (t) { state.topicMap[t.id] = t; });
    state.stages = await getJSON(base + 'data/stages.json');
    state.hard = await getJSON(base + 'data/hard.json');
    state.typing = (await getJSON(base + 'data/typing.json')).answers;
    return state;
  }

  function makeState(genreData, balance, files) {
    const genreMap = {};
    genreData.genres.forEach(function (g) { genreMap[g.id] = g; });
    const questions = [];
    files.forEach(function (f) {
      (f.questions || []).forEach(function (q) { questions.push(q); });
    });
    return {
      genres: genreData.genres,
      genreMap: genreMap,
      formats: genreData.formats,
      styles: genreData.styles,
      balance: balance,
      files: files,
      questions: questions
    };
  }

  // 問題の種類の表示名（例：「入力（数字）」）
  function formatLabel(state, q) {
    let label = state.formats[q.type] || q.type;
    if (q.type === 'input' && q.keypad) label += '（数字）';
    return label;
  }

  Q.data = { getJSON: getJSON, loadAll: loadAll, makeState: makeState, formatLabel: formatLabel };
})(window.Quiz);
