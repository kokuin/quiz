// 案内役のキャラ：場面に合わせた顔とセリフを出す
// ・絵の場所、場面ごとの顔、セリフは data/character.json に置く
// ・data の use で、モード（practice / endless）ごとに別のキャラを担当にできる。指定がなければ default
// ・読みこめなかったときは、キャラなしでふつうに遊べる
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  let data = null;
  let mode = 'default';
  const bags = {}; // 場面ごとの、まだ言っていないセリフ（ひと回りするまで同じものを出さない）
  const last = {};

  function init(d) {
    data = d;
    // 絵が遅れて出ないよう、先に読みこんでおく
    Object.keys(d.characters).forEach(function (id) {
      const images = d.characters[id].images;
      Object.keys(images).forEach(function (k) { new Image().src = images[k]; });
    });
  }

  function setMode(m) { mode = m; }

  function current() {
    if (!data) return null;
    return data.characters[data.use[mode] || data.use.default] || null;
  }

  function pickLine(c, scene) {
    const lines = c.lines[scene] || [];
    if (!lines.length) return '';
    const key = c.name + '/' + scene;
    if (!bags[key] || !bags[key].length) {
      bags[key] = Q.panel.shuffle(lines);
      // ひと回りした境目で、同じセリフが続かないようにする
      if (bags[key].length > 1 && bags[key][bags[key].length - 1] === last[key]) bags[key].reverse();
    }
    last[key] = bags[key].pop();
    return last[key];
  }

  // 顔とセリフのかたまりを作る。vars は {n}（連続正解の数）など。出せないときは null
  function build(scene, vars) {
    const c = current();
    if (!c) return null;
    const face = c.faces[scene] || 'normal';
    const values = Object.assign({ name: Q.save.getNickname() }, vars || {});
    const text = pickLine(c, scene).replace(/\{(\w+)\}/g, function (all, k) {
      return values[k] === undefined ? all : values[k];
    });
    const box = document.createElement('div');
    box.className = 'chara chara-' + face;
    const pic = document.createElement('div');
    pic.className = 'chara-pic';
    const img = document.createElement('img');
    img.src = c.images[face];
    img.alt = '';
    img.draggable = false;
    pic.appendChild(img);
    const bubble = document.createElement('p');
    bubble.className = 'chara-bubble';
    bubble.textContent = text;
    box.appendChild(pic);
    box.appendChild(bubble);
    return box;
  }

  // 決まった場所（空の箱）に出す
  function put(id, scene, vars) {
    const place = document.getElementById(id);
    place.textContent = '';
    const box = build(scene, vars);
    if (box) place.appendChild(box);
    place.hidden = !box;
  }

  Q.character = { init: init, setMode: setMode, build: build, put: put };
})(window.Quiz);
