// 点数の計算（数値は data/balance.json）
// 点数 ＝ 基本点 ＋ 早さボーナス ＋ 連続正解ボーナス
//   基本点：難易度ごと。入力問題は inputMultiplier 倍
//   早さボーナス：基本点 × speedBonusMax × 残り時間 ÷ 全体の時間
//   自力チャレンジでヒントを見たときは、合計が hintRates（data/hard.json）の割合になる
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
  // rate はヒントを見たときの割合（見ていなければ 1）
  function calc(q, b, remaining, total, streak, rate) {
    const base = basePoints(q, b);
    const ratio = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
    const speed = Math.round(base * b.score.speedBonusMax * ratio);
    const streakRate = Math.min(Math.max(0, streak - 1) * b.score.streakStep, b.score.streakMax);
    const streakBonus = Math.round((base + speed) * streakRate);
    const full = base + speed + streakBonus;
    const points = Math.round(full * (rate || 1));
    return {
      base: base,
      speed: speed,
      streakRate: Math.round(streakRate * 100),
      streakBonus: streakBonus,
      hintCut: full - points,
      total: points
    };
  }

  // 1問答えたあと、挑戦（run）の点数・連続正解・履歴と、端末の記録を更新する。正解なら点数の内わけを返す
  // run.added は、この挑戦で図鑑に新しく入った数
  function record(run, res, balance) {
    let pts = null;
    if (res.correct) {
      run.streak++;
      run.maxStreak = Math.max(run.maxStreak, run.streak);
      pts = calc(res.q, balance, res.remaining, res.total, run.streak, res.rate);
      run.score += pts.total;
    } else {
      run.streak = 0;
    }
    res.added = Q.save.recordAnswer(res.q.id, res.correct, run.streak) && !!res.q.topic;
    if (res.added) run.added++;
    run.history.push({ q: res.q, correct: res.correct, timedOut: res.timedOut, points: pts ? pts.total : 0 });
    return pts;
  }

  Q.score = { record: record, basePoints: basePoints, calc: calc };
})(window.Quiz);
