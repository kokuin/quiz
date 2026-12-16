// 音：すべてプログラムで作って鳴らす（音のファイルは使わない）
// ・スマホでは、最初のタップのあとにしか音を鳴らせない（unlock で準備する）
// ・大きさは data/balance.json の sound.volume。あり・なしは端末に保存する
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const LATE_MS = 300;                           // 準備に手間どったとき、これより遅れた音は鳴らさない
  const SCALE = [0, 2, 4, 5, 7, 9, 11, 12];      // 連続正解で音が上がっていく段（ドレミ…）
  let conf = { volume: 0.5 };
  let ac = null;
  let master = null;

  function init(c) {
    conf = Object.assign(conf, c || {});
    if (master) master.gain.value = conf.volume;
  }

  function isOn() { return Q.save.getSoundOn(); }

  function setOn(on) { Q.save.setSoundOn(on); }

  // 画面にさわったときに呼ぶ。音を出す準備をする
  function unlock() {
    if (!isOn()) return;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ac = new AC();
        master = ac.createGain();
        master.gain.value = conf.volume;
        master.connect(ac.destination);
      } catch (e) {
        ac = null;
        return;
      }
    }
    if (ac.state !== 'running') ac.resume().catch(function () { /* 次にさわったときに、また試す */ });
  }

  // 1つの音。at：何秒後から、len：長さ（秒）、to：終わりの高さ（なめらかに変える）
  function note(freq, at, len, opt) {
    opt = opt || {};
    const t = ac.currentTime + at;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = opt.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (opt.to) osc.frequency.exponentialRampToValueAtTime(opt.to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opt.vol || 0.3, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + len + 0.02);
  }

  // 鐘のような音（少し高い音を重ねる）
  function bell(freq, at, len, vol) {
    note(freq, at, len, { vol: vol });
    note(freq * 2, at, len * 0.5, { vol: vol * 0.25 });
  }

  const SOUNDS = {
    tap: function () { note(520, 0, 0.06, { to: 780, vol: 0.14 }); },
    tick: function () { note(1150, 0, 0.045, { to: 800, vol: 0.22, type: 'triangle' }); },
    // 「ピンポン」。連続正解が続くほど高くなる
    correct: function (opt) {
      const step = SCALE[Math.min(Math.max(1, opt.streak || 1) - 1, SCALE.length - 1)];
      const up = Math.pow(2, step / 12);
      bell(987.77 * up, 0, 0.28, 0.3);
      bell(783.99 * up, 0.13, 0.5, 0.3);
    },
    // 大きな節目の連続正解（「ピンポン」のあとに続ける）
    streak: function () {
      [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { bell(f, 0.38 + i * 0.07, 0.35, 0.2); });
    },
    // 低く短い、きつくない音
    wrong: function () {
      note(233, 0, 0.16, { vol: 0.28, type: 'triangle' });
      note(185, 0.14, 0.3, { vol: 0.28, type: 'triangle', to: 165 });
    },
    result: function () {
      [523.25, 659.25, 783.99].forEach(function (f, i) { bell(f, i * 0.13, 0.35, 0.24); });
      [523.25, 783.99, 1046.5].forEach(function (f) { bell(f, 0.42, 0.9, 0.16); });
    },
    // お助けを使ったとき
    help: function () {
      [880, 1174.7, 1568].forEach(function (f, i) { note(f, i * 0.06, 0.09, { vol: 0.16, type: 'triangle' }); });
    },
    // 新しい絵が開いたとき
    reward: function () {
      [659.25, 830.6, 987.77, 1318.5, 1661.2].forEach(function (f, i) { bell(f, i * 0.09, 0.6, 0.18); });
    },
    fanfare: function () {
      [[523.25, 0], [659.25, 0.1], [783.99, 0.2], [1046.5, 0.3], [880, 0.55], [1174.7, 0.7]]
        .forEach(function (n) { bell(n[0], n[1], 0.3, 0.24); });
      [523.25, 783.99, 1046.5, 1318.5].forEach(function (f) { bell(f, 0.95, 1.3, 0.15); });
    }
  };

  function play(name, opt) {
    if (!isOn() || !ac || document.hidden || !SOUNDS[name]) return;
    if (ac.state === 'running') { SOUNDS[name](opt || {}); return; }
    const asked = performance.now();
    ac.resume().then(function () {
      if (performance.now() - asked < LATE_MS) SOUNDS[name](opt || {});
    }).catch(function () { /* 鳴らせなくても、ふつうに遊べる */ });
  }

  // 画面のどこかにさわったら準備し、ボタンを押したら小さな音を出す。
  // 答えを決めるボタンは、正解・まちがいの音と重なるので鳴らさない（数字ボタンは鳴らす）
  function setup() {
    ['touchend', 'click', 'keydown'].forEach(function (type) {
      document.addEventListener(type, unlock, true);
    });
    document.addEventListener('click', function (e) {
      const btn = e.target.closest ? e.target.closest('button') : null;
      if (!btn) return;
      if (btn.closest('#q-answer') && !btn.classList.contains('key')) return;
      Q.sound.play('tap');
    });
  }

  Q.sound = { init: init, setup: setup, unlock: unlock, play: play, isOn: isOn, setOn: setOn };
})(window.Quiz);
