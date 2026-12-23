/* Program dosyaları cihazda saklanır, bağlantı yokken de açılır. Önce ağ: internet varken hep yeni sürüm gelir.
   Veri (script.google.com) buradan geçmez. Aynı adreste başka Dolfin uygulamaları da var: yalnız kendi önbelleği silinir. */
const ON_EK = 'dolfinprog-';
const ONBELLEK = `${ON_EK}v5`;
const AG_BEKLEME = 4000;
const DOSYALAR = [
  './', 'manifest.webmanifest', 'css/temel.css', 'css/stil.css', 'css/hesap.css', 'css/havabicagi.css',
  'js/app.js', 'js/arac.js', 'js/ayar.js', 'js/baglam.js', 'js/cekirdek.js', 'js/depo.js', 'js/foto.js', 'js/giris.js', 'js/gunluk.js', 'js/havabicagi.js', 'js/havahesap.js', 'js/kapi.js', 'js/ornek.js', 'js/ortam.js',
  'js/pencere.js', 'js/pompa.js', 'js/pompahesap.js', 'js/pompaveri.js', 'js/cizim.js', 'js/surum.js', 'js/tablo.js', 'js/uygulamalar.js', 'js/yerel.js', 'js/dil.js', 'js/hesapsayfa.js', 'js/isi.js', 'js/isihesap.js', 'js/kapak.js', 'js/kapakhesap.js', 'js/pdf.js', 'js/rapor.js', 'js/raporhava.js', 'js/raporisi.js', 'js/raporkapak.js', 'js/raporpompa.js', 'js/raporyikama.js', 'js/yikama.js', 'js/yikamabilgi.js', 'js/yikamaveri.js', 'js/yukle.js', 'js/zip.js',
  'assets/dolfin.png', 'assets/rapor-normal.ttf', 'assets/rapor-kalin.ttf', 'assets/simge.svg', 'assets/simge-180.png', 'assets/simge-192.png', 'assets/simge-512.png', 'assets/simge-maskeli-512.png'
];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const o = await caches.open(ONBELLEK);
  await o.addAll(DOSYALAR.map((d) => new Request(d, { cache: 'no-cache' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const ad of await caches.keys()) if (ad.startsWith(ON_EK) && ad !== ONBELLEK) await caches.delete(ad);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const sayfa = e.request.mode === 'navigate';
  const anahtar = sayfa ? './' : e.request;
  // no-cache: sunucuya sorulur (GitHub Pages dosyaları 10 dakika saklatır)
  const ag = fetch(sayfa ? url.pathname : e.request, { cache: 'no-cache' }).then(async (y) => {
    if (y.ok) await (await caches.open(ONBELLEK)).put(anahtar, y.clone());
    return y;
  });
  e.waitUntil(ag.catch(() => {}));
  e.respondWith((async () => {
    const ilk = await Promise.race([ag.catch(() => null), new Promise((r) => setTimeout(r, AG_BEKLEME))]);
    if (ilk && ilk.ok) return ilk;
    return (await (await caches.open(ONBELLEK)).match(anahtar)) || ag;
  })());
});
