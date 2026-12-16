// 自分の記録を端末（ブラウザの保存領域）に保存する。ニックネーム、ステージの星、自力チャレンジの星と王冠、問題ごとの記録（図鑑・復習・出題のもと）、
// エンドレスの自己ベスト、最高連続正解、称号、見せおわったごほうびイラストの枚数、えらんだキャラ、音のあり・なし
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const KEY = 'quizgame.save';
  let memory = null; // 保存領域が使えないブラウザでも、開いているあいだは覚えておく

  function empty() {
    return {
      version: 1, nickname: '', endlessBest: {}, soundOn: true, totalCorrect: 0, picturesShown: 0, character: '',
      stages: {}, hard: {}, q: {}, turn: 0, bestStreak: 0, reviewCleared: 0, title: '', titlesShown: []
    };
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') return Object.assign(empty(), s);
    } catch (e) { /* 使えない・こわれているときは下へ */ }
    return memory ? Object.assign(empty(), memory) : empty();
  }

  function write(data) {
    memory = Object.assign({}, data);
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) { /* 保存できなくても、このあいだは遊べる */ }
    return true;
  }

  // 1つの項目だけ書きかえる
  function set(name, value) {
    const s = load();
    s[name] = value;
    return write(s);
  }

  Q.save = {
    getNickname: function () { return load().nickname || ''; },
    setNickname: function (name) { return set('nickname', name); },
    // 音のあり・なし（最初は「あり」）
    getSoundOn: function () { return load().soundOn !== false; },
    setSoundOn: function (on) { return set('soundOn', !!on); },
    // えらんだキャラの id（「おまかせ」は random）。空なら、はじめのキャラ
    getCharacter: function () { return load().character || ''; },
    setCharacter: function (id) { return set('character', id); },

    // ---------- 1問ごとの記録 ----------
    // q[問題id] = [出た回数, 正解した回数, まちがえたままなら1, 最後に出た順番]
    // はじめて正解したときは true を返す
    recordAnswer: function (id, correct, streak) {
      const s = load();
      const r = s.q[id] || [0, 0, 0, 0];
      const first = !!correct && r[1] === 0;
      s.turn++;
      r[0]++;
      r[3] = s.turn;
      if (correct) {
        r[1]++;
        if (r[2]) s.reviewCleared++;
        r[2] = 0;
        s.totalCorrect++;
        s.bestStreak = Math.max(s.bestStreak, streak || 0);
      } else {
        r[2] = 1;
      }
      s.q[id] = r;
      write(s);
      return first;
    },
    getRecords: function () { return load().q; },
    getStats: function () {
      const s = load();
      return { total: s.totalCorrect, streak: s.bestStreak, review: s.reviewCleared };
    },

    // ---------- ステージ ----------
    // stages[番号] = { stars, score }（それぞれいちばんよかった値）
    getStages: function () { return load().stages; },
    setStage: function (n, stars, score) {
      const s = load();
      const b = s.stages[n] || { stars: 0, score: 0 };
      s.stages[n] = { stars: Math.max(b.stars, stars), score: Math.max(b.score, score) };
      return write(s);
    },

    // ---------- 自力チャレンジ ----------
    // hard[番号] = { stars, score, crown }（crown はヒントなしの全問正解をしたことがあるか）
    getHard: function () { return load().hard; },
    setHard: function (n, stars, score, crown) {
      const s = load();
      const b = s.hard[n] || { stars: 0, score: 0, crown: false };
      s.hard[n] = { stars: Math.max(b.stars, stars), score: Math.max(b.score, score), crown: b.crown || crown };
      return write(s);
    },

    // ---------- 称号 ----------
    getTitle: function () { return load().title || ''; },
    setTitle: function (id) { return set('title', id); },
    getTitlesShown: function () { return load().titlesShown; },
    setTitlesShown: function (ids) { return set('titlesShown', ids); },

    // 「開いたよ」と見せおわった、ごほうびイラストの枚数
    getRewardsShown: function () { return load().picturesShown || 0; },
    setRewardsShown: function (n) { return set('picturesShown', Math.max(load().picturesShown || 0, n)); },

    // エンドレスの自己ベスト（正解数と点数を、それぞれいちばんよかった値で残す）
    getEndlessBest: function (genre) {
      const b = (load().endlessBest || {})[genre] || {};
      return { correct: b.correct || 0, score: b.score || 0 };
    },
    setEndlessBest: function (genre, correct, score) {
      const s = load();
      s.endlessBest = s.endlessBest || {};
      const b = s.endlessBest[genre] || {};
      const nb = { correct: Math.max(b.correct || 0, correct), score: Math.max(b.score || 0, score) };
      s.endlessBest[genre] = nb;
      write(s);
      return nb;
    }
  };
})(window.Quiz);
