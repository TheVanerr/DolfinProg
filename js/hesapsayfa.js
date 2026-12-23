/* Hesap sayfalarının ortak kabuğu: kayıt yoktur, sayfa açılınca hesap hazırdır. Yazılanlar yalnız bu sekmede durur
   (yenileyince kaybolmasın diye), sekme kapanınca silinir. Rapor PDF olarak TR, EN, DE çıkar. */

import { h, simge } from './arac.js';
import { bildir, guvenli } from './baglam.js';
import { DILLER } from './dil.js';
import { AD } from './ortam.js';
import { pencere } from './pencere.js';

export const dugme = (ic, onclick, sinif = '') => h('button', { type: 'button', class: `btn ${sinif}`, onclick }, ic);

/** Sekmede duran girdiler */
export function sekmeBellegi(ad, baslangic) {
  const anahtar = `${AD}_hesap_${ad}`;
  let v = {};
  try { v = JSON.parse(sessionStorage.getItem(anahtar)) || {}; } catch { /* bozuksa baştan */ }
  const taslak = { ...baslangic, ...v };
  return {
    taslak,
    sakla() { try { sessionStorage.setItem(anahtar, JSON.stringify(taslak)); } catch { /* gizli pencerede yer yoksa yalnız ekranda kalır */ } },
    sifirla() { for (const a of Object.keys(taslak)) delete taslak[a]; Object.assign(taslak, baslangic); sessionStorage.removeItem(anahtar); }
  };
}

/* ── Rapor ── */

const bayt = async (yol) => { const y = await fetch(yol); if (!y.ok) throw new Error('Rapor yazı tipi alınamadı. Sayfayı yenileyip yeniden deneyin.'); return new Uint8Array(await y.arrayBuffer()); };
/** Logo beyaz zeminde JPEG'e çevrilir */
async function logoOku() {
  const i = new Image();
  i.src = 'assets/dolfin.png';
  await i.decode();
  const t = h('canvas', { width: i.naturalWidth, height: i.naturalHeight });
  const c = t.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, t.width, t.height);
  c.drawImage(i, 0, 0);
  const b = await new Promise((r) => { t.toBlob(r, 'image/jpeg', 0.92); });
  return { veri: new Uint8Array(await b.arrayBuffer()), en: t.width, boy: t.height };
}
let kaynak = null;
const kaynaklar = () => { kaynak ||= Promise.all([bayt('assets/rapor-normal.ttf'), bayt('assets/rapor-kalin.ttf'), logoOku()]).then(([normal, kalin, logo]) => ({ normal, kalin, logo })).catch((e) => { kaynak = null; throw e; }); return kaynak; };

const kimlik = { proje: '', not: '' }; // aynı oturumda ikinci rapor için yeniden yazılmasın
/** @param yap (dil, veri) → { baslik, bolumler } · hesapsa ad ve not sorulur; değilse proje yazısı ve ek alanlar verilir, hazirla(form) → veri */
export function raporPenceresi(yap, { proje, ek, hazirla } = {}) {
  const hesap = proje === undefined;
  const uret = (diller) => guvenli(async () => {
    const f = new FormData(d.querySelector('form'));
    if (hesap) { kimlik.proje = f.get('proje').trim(); kimlik.not = f.get('not').trim(); }
    const ust = hesap ? kimlik : { proje };
    const veri = hazirla && await hazirla(f);
    const [{ raporYaz }, k] = await Promise.all([import('./rapor.js'), kaynaklar()]);
    const l = diller.map((dil) => ({ ...yap(dil, veri), dil, ...ust }));
    const adres = URL.createObjectURL(new Blob([await raporYaz(l, k)], { type: 'application/pdf' }));
    const a = h('a', { href: adres, download: `${[l[0].baslik, ust.proje, diller.join('-').toUpperCase()].filter(Boolean).join(' - ')}.pdf`.replace(/[\\/:*?"<>|]+/g, ' ') });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(adres), 60000);
    d.close();
    bildir('Rapor indirildi');
  });
  const not = h('textarea', { class: 'girdi', name: 'not', rows: 2, maxLength: 2000 });
  not.value = kimlik.not;
  const d = pencere(h('form', { class: 'pencere', onsubmit: (e) => e.preventDefault() }, h('h2', {}, 'PDF rapor'),
    ek, hesap && h('label', { class: 'alan' }, h('span', {}, 'Raporda yazacak ad (isteğe bağlı)'), h('input', { class: 'girdi', name: 'proje', maxLength: 80, autocomplete: 'off', placeholder: 'Firma, makine, proje', value: kimlik.proje })),
    hesap && h('label', { class: 'alan' }, h('span', {}, 'Not (isteğe bağlı)'), not),
    h('p', { class: 'karisim' }, 'Dili seçince dosya iner:'),
    h('div', { class: 'rapor-diller' }, Object.entries(DILLER).map(([k, [ad]]) => dugme([simge('indir'), ad], uret([k]), 'ana')), dugme([simge('indir'), 'Üç dil tek dosyada'], uret(Object.keys(DILLER)))),
    h('div', { class: 'pencere-alt' }, dugme('Kapat', () => d.close()))));
}
/** hazir(): sonuç yoksa neden (yazı), varsa '' */
export const raporDugmesi = (hazir, yap) => dugme([simge('yazdir'), 'PDF rapor'], () => { const neden = hazir(); if (neden) bildir(`Rapor için önce sonuç çıkmalı. ${neden}`, { hata: true }); else raporPenceresi(yap); }, 'ana');
export const sayfaBasi = (baslik, aciklama, ...dugmeler) => h('div', { class: 'sayfa-bas' }, h('div', {}, h('h1', {}, baslik), h('p', {}, aciklama)), h('div', { class: 'eylem' }, dugmeler));

/* ── Sayfa ── */

/** @param form (a) → sol taraftaki bölümler; a: { taslak, sayi, secim, etiketli, bolum, alanlar, yaz, olcu, yenile }
    @param sonuc (taslak, a) → { kutular: [düğüm], canli: [düğüm], sonra: () => … (kutular sayfaya girince), neden: rapor çıkamıyorsa yazısı }
    @param rapor (taslak, dil) → { baslik, bolumler } */
export function hesapSayfasi(kok, { ad, baslik, aciklama, baslangic, dipnot, form, sonuc, rapor }) {
  const { taslak, sakla, sifirla } = sekmeBellegi(ad, baslangic);
  const formKutu = h('div', {});
  const sonucKutu = h('div', { class: 'sonuclar' });
  const canli = h('div', { class: 'canli', 'aria-live': 'polite' }); // hangi kutu yazılırsa yazılsın sonuç görünür
  let neden = '';
  let kare = 0;
  let kuruldu = false;
  const goster = (v) => String(v ?? '').replace('.', ',');
  const etiketli = (yazi, ic, sinif = '') => h('label', { class: `alan ${sinif}` }, h('span', {}, yazi), ic);
  const a = {
    taslak, etiketli,
    olcu() { cancelAnimationFrame(kare); kare = requestAnimationFrame(sonucCiz); },
    yaz(alanlar) { Object.assign(taslak, alanlar); sakla(); a.olcu(); },
    yenile() { formKutu.replaceChildren(...[form(a)].flat(2).filter(Boolean)); sonucCiz(); },
    sayi: (yazi, alan) => etiketli(yazi, h('input', { class: 'girdi', type: 'text', inputmode: 'decimal', autocomplete: 'off', maxLength: 10, value: goster(taslak[alan]), 'data-alan': alan, oninput: (e) => a.yaz({ [alan]: e.target.value.trim().replace(',', '.') }) })),
    secim(yazi, alan, liste, sonra) {
      const e = h('select', { class: 'girdi', 'data-alan': alan, onchange: () => { a.yaz({ [alan]: e.value }); if (sonra) sonra(e.value); } }, liste.map(([v, y]) => h('option', { value: v }, y)));
      e.value = taslak[alan];
      return etiketli(yazi, e);
    },
    bolum: (yazi, im, ...ic) => h('section', { class: 'bolum' }, h('h2', {}, simge(im), yazi), ...ic),
    alanlar: (...ic) => h('div', { class: 'alanlar' }, ...ic)
  };
  function sonucCiz() {
    if (!kuruldu || bilgi.kapandi) return;
    const s = sonuc(taslak, a);
    neden = s.neden || '';
    sonucKutu.replaceChildren(...s.kutular.filter(Boolean));
    canli.replaceChildren(...s.canli);
    if (s.sonra) s.sonra();
  }
  let en = 0;
  const olculdu = () => { if (innerWidth !== en) { en = innerWidth; a.olcu(); } }; // telefonda klavye yalnız boyu değiştirir
  addEventListener('resize', olculdu);
  const bilgi = {
    baslik, kapandi: false,
    kapat() { bilgi.kapandi = true; cancelAnimationFrame(kare); removeEventListener('resize', olculdu); },
    ciz() { // eşitleme de çağırır: hesap veriye bağlı değildir, bir kez kurulur
      if (kuruldu) return;
      kuruldu = true;
      kok.replaceChildren(sayfaBasi(baslik, aciklama, dugme([simge('yenile'), 'Sıfırla'], () => { sifirla(); a.yenile(); }), raporDugmesi(() => neden, (dil) => rapor(taslak, dil))),
        h('div', { class: 'iki hesap' }, formKutu, sonucKutu), h('p', { class: 'ipucu-yazi dipnot' }, dipnot), canli);
      a.yenile();
    }
  };
  return bilgi;
}

/** Sonuç kutusundaki uyarı satırları */
export const uyariKutusu = (liste) => (liste.length ? h('div', { class: 'uyari-kutu' }, liste.map((u) => h('p', { class: `not-satir ${u.ne}` }, simge('yardim'), u.yazi))) : null);
export const deger = (ad, v, b) => h('div', {}, h('span', {}, ad), h('b', {}, v), b && h('small', {}, b));
