/* DolfinProg kabuğu: soldaki uygulama çubuğu, yön, durum göstergesi, açılış.
   Adres: #/ (ana sayfa) · #/<uygulama> · #/<uygulama>/<kayıt>/… (gerisini uygulamanın kendisi okur) · hesap uygulamalarında kayıt yoktur */

import { avatar, h, simge, tarihSaat } from './arac.js';
import { acilisIletisi, benimAdim, bildir, depo, guvenli, kapili, oturum } from './baglam.js';
import { girisFormu } from './giris.js';
import { AD, TEST } from './ortam.js';
import { eminMisiniz, girisPenceresi, hesapPenceresi, kapiPenceresi, kapiUyarisi, KURULUM } from './pencere.js';
import { SURUM } from './surum.js';
import { UYGULAMALAR, uygulama } from './uygulamalar.js';
import { tarayiciYerel } from './yerel.js';

const ARALIK_MS = 30000;
const SURUM_MS = 5 * 60000;
const $ = (id) => document.getElementById(id);

/* ── Sol çubuk ── */

const cubuk = (acik) => document.body.classList.toggle('menu-acik', acik);
function menuKur() {
  const satir = (adres, im, ad) => h('a', { href: adres, ...(adres.startsWith('http') && { target: '_blank', rel: 'noopener' }), onclick: () => cubuk(false) }, simge(im), h('span', {}, ad));
  $('uygulamalar').replaceChildren(satir('#/', 'ev', 'Ana sayfa'), h('p', {}, 'Uygulamalar'), ...UYGULAMALAR.map((u) => satir(u.adres || `#/${u.kimlik}`, u.simge, u.ad)));
  $('test-ac').replaceChildren(simge('deney'), h('span', {}, TEST ? 'Test modundan çık' : 'Test modu'));
  $('test-ac').href = TEST ? './' : './?test';
  $('menu').append(simge('menu'));
  $('menu').addEventListener('click', () => cubuk(true));
  $('perde').addEventListener('click', () => cubuk(false));
}

/* ── Ana sayfa ── */

function anaSayfa(kok) {
  const izgara = h('div', { class: 'kartlar' });
  kok.replaceChildren(h('div', { class: 'sayfa-bas' }, h('div', {}, h('h1', {}, benimAdim() ? `Merhaba, ${benimAdim()}` : 'DolfinProg'), h('p', {}, 'Günlük işleri kolaylaştıran uygulamalar'))), izgara);
  return {
    baslik: 'Ana sayfa',
    async ciz() {
      const kayitlar = await depo.projeler();
      izgara.replaceChildren(...UYGULAMALAR.map((u) => {
        const n = u.hesap ? 0 : kayitlar.filter((k) => k.uygulama === u.kimlik).length;
        return h('a', { class: 'kart uyg', href: u.adres || `#/${u.kimlik}`, ...(u.adres && { target: '_blank', rel: 'noopener' }) }, h('span', { class: 'uyg-im' }, simge(u.simge)), h('strong', {}, u.ad), h('p', {}, u.aciklama), n > 0 && h('span', { class: 'rozet' }, `${n} kayıt`));
      }));
    }
  };
}

/* ── Yön ── */

let sayfa = null;
let yonNo = 0;

function girisSayfasi() {
  document.body.dataset.sayfa = 'giris';
  document.title = 'Giriş · DolfinProg';
  $('sayfa').replaceChildren(h('div', { class: 'giris' }, h('div', { class: 'giris-ust' }, h('img', { src: 'assets/dolfin.png', alt: 'Dolfin' }), h('p', {}, 'DolfinProg')), girisFormu({
    ileti: acilisIletisi(),
    tamam: guvenli(async () => {
      const esitleme = depo.esitle();
      await yonlendir();
      await esitleme;
      await sayfa.ciz();
      if (depo.durum().kod === 'GITHUB' && oturum.ben.y === 'yonetici') kapiPenceresi(); // ilk kurulum
    })
  })));
}

async function yonlendir() {
  if (kapili && !oturum.ben) { girisSayfasi(); return; }
  const no = (yonNo += 1);
  const [, kimlik = '', yol = ''] = (location.hash || '#/').split('/');
  const u = uygulama(kimlik);
  const id = u && u.hesap ? '' : yol;
  const anahtar = u && u.yukle ? `${kimlik}/${id}` : '';
  if (sayfa && sayfa.anahtar === anahtar) { if (sayfa.altYol) await sayfa.altYol(); return; }
  const modul = anahtar ? await u.yukle() : null;
  if (no !== yonNo) return; // beklerken başka sayfaya geçildi
  if (sayfa) { if (sayfa.kapat) sayfa.kapat(); sayfa.kapandi = true; }
  sayfa = !modul ? anaSayfa($('sayfa')) : u.hesap ? modul.hesapSayfasiAc($('sayfa')) : id ? modul.kayitSayfasi($('sayfa'), id) : modul.listeSayfasi($('sayfa'));
  sayfa.anahtar = anahtar;
  document.body.dataset.sayfa = anahtar ? kimlik : 'ana';
  for (const a of $('uygulamalar').querySelectorAll('a')) a.setAttribute('aria-current', a.hash === (anahtar ? `#/${kimlik}` : '#/') ? 'page' : 'false');
  scrollTo(0, 0);
  await sayfa.ciz();
  if (no === yonNo) document.title = `${sayfa.baslik} · DolfinProg`;
}

const tazele = guvenli(async (idler) => {
  if (!sayfa) return;
  const acik = sayfa.anahtar.split('/')[1];
  if (!acik || idler.includes(acik)) await sayfa.ciz();
});

/* ── Durum göstergesi ── */

function durumCiz(s) {
  const d = $('durum');
  const bekleyen = s.bekleyen ? ` (${s.bekleyen})` : '';
  if (s.durum === 'esitleniyor' && s.son && !s.bekleyen && d.classList.contains('tamam')) return; // düzenli yoklama göstergeyi yanıp söndürmesin
  const [sinif, yazi] = {
    yerel: TEST ? ['uyari', 'Test modu'] : ['uyari', 'Bu cihazda'],
    bosta: ['', 'Hazır'],
    esitleniyor: ['suruyor', `Eşitleniyor${bekleyen}`],
    tamam: s.bekleyen ? ['suruyor', `Gönderilecek${bekleyen}`] : ['tamam', 'Kayıtlı'],
    cevrimdisi: ['uyari', `Çevrimdışı${bekleyen}`],
    giris: ['hata', 'Giriş gerekli'],
    hata: s.kod === 'GECICI' || s.kod === 'KAPI' ? ['uyari', `Bekliyor${bekleyen}`] : ['hata', `Gönderilemedi${bekleyen}`]
  }[s.durum];
  d.className = `durum ${sinif}`;
  d.replaceChildren(oturum.ben ? avatar(benimAdim()) : '', h('span', { class: 'durum-yazi' }, oturum.ben && h('b', {}, benimAdim()), yazi));
  d.title = s.mesaj || (s.son ? `Son eşitleme: ${tarihSaat(s.son)}` : 'Hesap ve eşitleme');
  if (s.durum === 'esitleniyor') return;
  const uyari = s.durum === 'yerel' ? !TEST && { yazi: 'Kapı henüz kurulmadı: kayıtlar yalnız bu cihazda.', dugme: 'Nasıl kurulur?', tikla: () => open(KURULUM, '_blank', 'noopener') }
    : s.durum === 'giris' && oturum.ben ? { yazi: 'Oturum kapanmış: kayıtlar bu cihazda bekliyor.', dugme: 'Giriş yap', tikla: girisPenceresi }
      : oturum.ben ? kapiUyarisi(s) : null;
  $('serit').hidden = !uyari;
  if (uyari) $('serit').replaceChildren(h('span', {}, uyari.yazi), uyari.dugme ? h('button', { type: 'button', class: 'btn', onclick: uyari.tikla }, uyari.dugme) : '');
}

/* ── Test modu: ayrı veritabanı (js/ortam.js), kapıya bağlanmaz ── */

async function testKur() {
  const { ornekKayitlar } = await import('./ornek.js');
  const ORNEK = `${AD}_ornek`;
  const ornekle = async () => { for (const k of ornekKayitlar()) await depo.projeEkle(k); localStorage.setItem(ORNEK, '1'); };
  if (!localStorage.getItem(ORNEK)) await ornekle();
  const bosalt = async () => { for (const k of await depo.projeler()) await depo.projeDegistir(k.id, (p) => { p.silindi = true; }); };
  const dugme = (yazi, fn) => h('button', { type: 'button', onclick: guvenli(async () => { location.hash = '#/'; await fn(); }) }, yazi);
  $('test-cubuk').hidden = false;
  $('test-cubuk').append(h('strong', {}, 'TEST MODU'), h('span', {}, 'Burada yazılanlar gerçek kayıtlara geçmez.'),
    dugme('Gerçek kayıtları kopyala', async () => {
      const gercek = (await tarayiciYerel('dolfinprog').hepsi('projeler')).map((k) => k.proje).filter((p) => !p.silindi);
      if (!gercek.length) { bildir('Bu cihazda gerçek kayıt yok. Önce asıl uygulamaya girin.', { hata: true }); return; }
      for (const p of gercek) await depo.projeEkle(p);
      bildir(`${gercek.length} kayıt test moduna kopyalandı. Fotoğrafların kendisi kopyalanmaz.`);
    }),
    dugme('Örneklere sıfırla', async () => {
      if (!await eminMisiniz({ baslik: 'Test kayıtları silinsin mi?', metin: 'Yalnız test modundaki kayıtlar silinir, örnekler yeniden gelir.' })) return;
      await bosalt();
      await ornekle();
    }));
}

/* ── Açılış ── */

const kanal = 'BroadcastChannel' in window ? new BroadcastChannel(AD) : null;
depo.veriDinle((idler) => { tazele(idler); if (kanal) kanal.postMessage(idler); });
if (kanal) kanal.onmessage = (e) => tazele(e.data);
depo.durumDinle(durumCiz);
$('durum').addEventListener('click', () => { cubuk(false); hesapPenceresi(); });
addEventListener('hashchange', guvenli(yonlendir));
addEventListener('online', () => depo.esitle());
document.addEventListener('visibilitychange', () => depo.esitle()); // gizlenirken gönder, dönünce al
setInterval(() => { if (!document.hidden) depo.esitle(); }, ARALIK_MS);

const dosyaVar = (t) => t && [...t.types].includes('Files');
addEventListener('dragover', (e) => { if (dosyaVar(e.dataTransfer)) { e.preventDefault(); document.body.classList.toggle('surukle', !!(sayfa && sayfa.birak)); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('surukle'); });
addEventListener('drop', (e) => {
  if (!dosyaVar(e.dataTransfer)) return;
  e.preventDefault();
  document.body.classList.remove('surukle');
  if (sayfa && sayfa.birak) sayfa.birak([...e.dataTransfer.files]);
});
addEventListener('paste', (e) => {
  const f = [...e.clipboardData.files];
  if (f.length && sayfa && sayfa.yapistir && !document.querySelector('dialog[open]')) { e.preventDefault(); sayfa.yapistir(f); }
});

/* Yeni sürüm yayınlanınca açık kalmış ekran haber verir, yenilemeye kişi karar verir */
let sonBakis = Date.now();
async function surumBak() {
  if (document.hidden || Date.now() - sonBakis < SURUM_MS) return;
  sonBakis = Date.now();
  const metin = await fetch('js/surum.js', { cache: 'no-cache' }).then((y) => (y.ok ? y.text() : '')).catch(() => '');
  const [, yayinda] = metin.match(/SURUM = '([^']+)'/) || [];
  $('yeni-surum').hidden = !yayinda || yayinda === SURUM;
}
$('yeni-surum').addEventListener('click', () => location.reload());
document.addEventListener('visibilitychange', surumBak);
setInterval(surumBak, 60000);

guvenli(async () => {
  menuKur();
  durumCiz(depo.durum());
  if (TEST) await testKur();
  await depo.bekleyenSay();
  const esitleme = depo.esitle();
  await yonlendir();
  await esitleme;
  if (sayfa) await sayfa.ciz();
})();

// Tarayıcı yer açmak için gönderilmemiş fotoğrafları silmesin
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
