// 電波がなくても遊べるようにするしくみ（サービスワーカー）
// ・まずネットから新しいファイルを取りに行き、取れたら控え（キャッシュ）も新しくする
// ・ネットにつながらない／遅いときは、控えを使う
// こうすると、問題を直したときも次に開いたときに新しいほうが出る
'use strict';

const CACHE = 'quizgame-v10';
const TIMEOUT_MS = 4000;

// 最初に控えておくファイル（ゲームのフォルダから見た場所）
const FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'js/data.js',
  'js/validate.js',
  'js/save.js',
  'js/sound.js',
  'js/effect.js',
  'js/character.js',
  'js/album.js',
  'js/cutin.js',
  'js/report.js',
  'js/answer.js',
  'js/score.js',
  'js/panel.js',
  'js/picker.js',
  'js/typed.js',
  'js/quiz.js',
  'js/result.js',
  'js/game.js',
  'js/endless.js',
  'js/stage.js',
  'js/hard.js',
  'js/review.js',
  'js/zukan.js',
  'js/titles.js',
  'js/pwa.js',
  'js/main.js',
  'data/genres.json',
  'data/balance.json',
  'data/characters.json',
  'data/characters/guide.json',
  'data/characters/gal.json',
  'data/characters/science.json',
  'data/characters/explorer.json',
  'data/rewards.json',
  'data/stages.json',
  'data/hard.json',
  'data/typing.json',
  'data/topics.json',
  'data/titles.json',
  'data/questions/joshiki.json',
  'data/questions/zatu.json',
  'data/questions/hira.json',
  'data/questions/lang.json',
  'data/questions/hist.json',
  'data/questions/sci.json',
  'data/questions/cult.json',
  // ほかのキャラとごほうびイラストは数が多いので、見たときに控える
  'assets/character/guide/normal.webp',
  'assets/character/guide/happy.webp',
  'assets/character/guide/joy.webp',
  'assets/character/guide/cheer.webp',
  'assets/character/guide/think.webp',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function fromNetwork(request) {
  return new Promise(function (resolve, reject) {
    const timer = setTimeout(function () { reject(new Error('timeout')); }, TIMEOUT_MS);
    // ページを開くとき（navigate）は、オプションつきで取り直せないので、アドレスで取る
    const target = request.mode === 'navigate' ? request.url : request;
    fetch(target, { cache: 'no-store' }).then(function (res) {
      clearTimeout(timer);
      resolve(res);
    }, function (err) {
      clearTimeout(timer);
      reject(err);
    });
  });
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // 道具（tools/）は控えない
  if (new URL(req.url).pathname.indexOf('/tools/') >= 0) return;

  event.respondWith(
    fromNetwork(req)
      .then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      })
      .catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('index.html');
          return Response.error();
        });
      })
  );
});
