// 連続正解のカットイン：節目の連続正解で、案内役の絵が画面いっぱいに飛び出す
// ・pictureFrom 連続からは、手に入れたごほうびイラストも出す（まだ1枚もないときは案内役だけ）
// ・出す節目と長さは data/balance.json の cutin。タップすればすぐ消える
window.Quiz = window.Quiz || {};
(function (Q) {
  'use strict';

  let conf = { at: [], pictureFrom: 10, ms: 1500, pictureMs: 2600 };
  let node = null;
  let timer = 0;

  function init(c) { conf = Object.assign(conf, c || {}); }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function close() {
    clearTimeout(timer);
    if (node) node.remove();
    node = null;
  }

  function show(streak) {
    close();
    if (conf.at.indexOf(streak) < 0) return;
    const body = Q.character.picture(null, streak >= 5 ? 'joy' : 'happy');
    if (!body) return;
    const card = streak >= conf.pictureFrom ? Q.album.openedOf(Q.character.id()) : null;

    node = el('div', 'cutin ' + (streak >= conf.pictureFrom ? 'lv3' : streak >= 5 ? 'lv2' : 'lv1') + (card ? ' with-card' : ''));
    node.setAttribute('aria-hidden', 'true');
    node.appendChild(el('div', 'cutin-rays'));
    node.appendChild(el('div', 'cutin-band'));
    if (card) {
      const img = el('img', 'cutin-card');
      img.addEventListener('load', function () { img.classList.add('ready'); });
      img.src = card.image;
      img.alt = '';
      node.appendChild(img);
    }
    const chara = el('img', 'cutin-chara');
    chara.src = body;
    chara.alt = '';
    node.appendChild(chara);
    const text = el('p', 'cutin-text');
    text.appendChild(el('b', null, String(streak)));
    text.appendChild(document.createTextNode('連続正解！'));
    node.appendChild(text);
    node.addEventListener('click', close);
    document.getElementById('app').appendChild(node);
    timer = setTimeout(close, card ? conf.pictureMs : conf.ms);
  }

  Q.cutin = { init: init, show: show, close: close };
})(window.Quiz);
