// 案内役のキャラ：えらんだキャラが、場面に合わせた顔とセリフを出す
// ・キャラの一覧と並び順は data/characters.json。1人ずつの名前・絵の場所・顔・セリフは data/characters/<id>.json
// ・絵がまだのキャラは ready を false にしておく（えらぶ画面に「もうすぐ登場」と出る）
// ・読みこめなかったときは、キャラなしでふつうに遊べる
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  const RANDOM = 'random'; // 「おまかせ」
  let index = null;
  let chars = {};
  let nowId = null;        // いま出ているキャラ
  const bags = {};         // 場面ごとの、まだ言っていないセリフ（ひと回りするまで同じものを出さない）
  const last = {};

  async function load() {
    const idx = await Q.data.getJSON('data/characters.json');
    const list = await Promise.all(idx.order.map(function (id) {
      return Q.data.getJSON('data/characters/' + id + '.json').catch(function () { return null; });
    }));
    idx.order.forEach(function (id, i) { if (list[i]) chars[id] = list[i]; });
    index = idx;
    renew();
  }

  function readyIds() {
    return index ? index.order.filter(function (id) { return chars[id] && chars[id].ready; }) : [];
  }

  // えらんだキャラ（または「おまかせ」）。なくなったキャラなら、はじめのキャラにもどす
  function chosen() {
    const id = Q.save.getCharacter();
    if (id === RANDOM || readyIds().indexOf(id) >= 0) return id;
    return index ? index.default : null;
  }

  // 出すキャラを決める。「おまかせ」のときは、前とちがう人にする
  function renew() {
    const ids = readyIds();
    const id = chosen();
    if (id === RANDOM) {
      const others = ids.filter(function (x) { return x !== nowId; });
      const from = others.length ? others : ids;
      nowId = from[Math.floor(Math.random() * from.length)] || null;
    } else {
      nowId = ids.indexOf(id) >= 0 ? id : (ids[0] || null);
    }
    preload(nowId);
  }

  // 絵が遅れて出ないよう、先に読みこんでおく
  function preload(id) {
    if (!id) return;
    const images = chars[id].images;
    Object.keys(images).forEach(function (k) { new Image().src = images[k]; });
  }

  function choose(id) {
    Q.save.setCharacter(id);
    renew();
  }

  function current() { return nowId ? chars[nowId] : null; }

  function pickLine(c, scene) {
    const lines = c.lines[scene] || [];
    if (!lines.length) return '';
    const key = nowId + '/' + scene;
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

  // 絵の場所。id がなければ、いま出ているキャラ
  function picture(id, face) {
    const c = chars[id || nowId];
    return c && c.ready ? c.images[face] : '';
  }
  function id() { return nowId; }
  function name() { return current() ? current().name : ''; }
  // ステージで使えるお助け（data/characters/<id>.json の skill）
  function skill() { return (current() && current().skill) || null; }

  // ---------- えらぶ画面 ----------
  let onBack = null;

  // back はえらび終わったあとにもどる場所
  function openPick(ctx, back) {
    onBack = back;
    renderPick();
    ctx.show('screen-pick');
  }
  function closePick() { if (onBack) onBack(); }

  function card(id, name, intro, picture, ready, sk) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pick-item' + (ready ? '' : ' locked');
    btn.disabled = !ready;
    const on = ready && chosen() === id;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    const pic = document.createElement('span');
    pic.className = 'pick-pic';
    if (ready && picture) {
      const img = document.createElement('img');
      img.src = picture;
      img.alt = '';
      pic.appendChild(img);
    } else {
      pic.textContent = '？';
    }
    const n = document.createElement('span');
    n.className = 'pick-name';
    n.textContent = name;
    const t = document.createElement('span');
    t.className = 'pick-intro';
    t.textContent = ready ? intro : 'もうすぐ登場';
    btn.appendChild(pic);
    btn.appendChild(n);
    btn.appendChild(t);
    if (ready && sk) {
      const h = document.createElement('span');
      h.className = 'pick-skill';
      h.textContent = 'お助け：' + sk.name;
      btn.appendChild(h);
    }
    btn.addEventListener('click', function () {
      choose(id);
      renderPick('picked');
    });
    li.appendChild(btn);
    return li;
  }

  // scene は上に出すセリフの場面
  function renderPick(scene) {
    put('pick-chara', scene || 'menu');
    const box = document.getElementById('pick-list');
    box.textContent = '';
    index.order.forEach(function (id) {
      const c = chars[id];
      if (c) box.appendChild(card(id, c.name, c.intro, c.images.normal, c.ready, c.skill));
    });
    // 「おまかせ」は、2人以上そろってから
    if (readyIds().length > 1) box.appendChild(card(RANDOM, 'おまかせ', '毎回ちがう人が出るよ', null, true));
  }

  function isReady() { return readyIds().length > 0; }

  function buttonText() {
    const name = chosen() === RANDOM ? 'おまかせ' : (current() ? current().name : '');
    return 'キャラをえらぶ（' + name + '）';
  }

  Q.character = {
    load: load, isReady: isReady, renew: renew, choose: choose, build: build, put: put,
    picture: picture, id: id, name: name, skill: skill, openPick: openPick, closePick: closePick, buttonText: buttonText
  };
})(window.Quiz);
