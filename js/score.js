// 点数の計算（数値は data/balance.json）
// 点数 ＝ 基本点 ＋ 早さボーナス ＋ 連続正解ボーナス
//   基本点：難易度ごと。入力問題は inputMultiplier 倍
//   早さボーナス：基本点 × speedBonusMax × 残り時間 ÷ 全体の時間
//   連続正解ボーナス：（基本点＋早さボーナス）× 割合。2問目から streakStep ずつ、上限 streakMax
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  function basePoints(q, b) {
    let base = b.score.base[String(q.level)] || 0;
    if (q.type === 'input') base *= b.score.inputMultiplier;
    return Math.round(base);
  }

  // streak は、この問題に正解したあとの連続正解数
  function calc(q, b, remaining, total, streak) {
    const base = basePoints(q, b);
    const ratio = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
    const speed = Math.round(base * b.score.speedBonusMax * ratio);
    const rate = Math.min(Math.max(0, streak - 1) * b.score.streakStep, b.score.streakMax);
    const streakBonus = Math.round((base + speed) * rate);
    return {
      base: base,
      speed: speed,
      streakRate: Math.round(rate * 100),
      streakBonus: streakBonus,
      total: base + speed + streakBonus
    };
  }

  Q.score = { basePoints: basePoints, calc: calc };
})(window.Quiz);
