/* Pompa Hesabı: emiş, boru, dirsek, nozzle ve pompa seçilir; nozzle'daki basınç yazarken hesaplanır. Formüller js/pompahesap.js */

import { h, kisaGun, simge } from './arac.js';
import { bildir, depo, guvenli, ilkEsitleme, yazabilir } from './baglam.js';
import { alanYaz, sade } from './cekirdek.js';
import { grafik, s } from './cizim.js';
import { eminMisiniz, pencere } from './pencere.js';
import { BORULAR, coz, egriOku, gereken, girdiler, hat, karsilastir, MALZEME, uyarilar, yeniPompaHesabi } from './pompahesap.js';
import { KAYNAKLAR, POMPALAR } from './pompaveri.js';

const dugme = (ic, onclick, sinif = '') => h('button', { type: 'button', class: `btn ${sinif}`, onclick }, ic);
const n = (v, b = 1) => (Number.isFinite(v) ? v.toLocaleString('tr-TR', { minimumFractionDigits: b, maximumFractionDigits: b }) : '–');
export const pompaKimligi = (p) => `${p.marka} ${p.model} ${p.hz}Hz`;
const POMPA = new Map(POMPALAR.map((p) => [pompaKimligi(p), p]));
const hesaplar = async () => (await depo.projeler()).filter((k) => k.uygulama === 'pompa');

/** Seçili pompa; elle yazılmışsa o. @returns { pompa } ya da { hata } */
function pompaBul(k) {
  if (k.pompa === 'ozel') {
    const { egri, hata } = egriOku(k.ozelEgri);
    return hata ? { hata } : { pompa: { marka: '', model: 'Kendi pompam', hz: 50, egri, guc: null, npsh: null, kW: null, tMax: null } };
  }
  const pompa = POMPA.get(k.pompa);
  return pompa ? { pompa } : { hata: k.pompa ? 'Seçili pompa listede yok, yeniden seçin.' : 'Pompa seçin.' };
}
/** @returns { g, pompa, sonuc, hatalar } */
function hesapla(k) {
  const { g, hatalar } = girdiler(k);
  const { pompa, hata } = pompaBul(k);
  return { g, pompa, girdiTamam: !hatalar.length, hatalar: [...(hata ? [hata] : []), ...hatalar], sonuc: !hatalar.length && pompa ? coz(g, pompa) : null };
}

/* ── Liste ── */

async function adPenceresi({ kayit, kopya } = {}) {
  const asil = kayit || kopya || {};
  const alan = (ad, yazi, ek) => h('label', { class: 'alan' }, h('span', {}, yazi), h('input', { class: 'girdi', name: ad, value: asil[ad] || '', required: true, maxLength: 80, autocomplete: 'off', ...ek }));
  const d = pencere(h('form', { class: 'pencere', onsubmit: guvenli(async (e) => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.target)].map(([a, x]) => [a, x.trim()]));
    if (!v.firma || !v.model) return;
    if (kayit) await depo.projeDegistir(kayit.id, (p) => alanYaz(p, v));
    else {
      const yeni = yeniPompaHesabi(v, kopya);
      await depo.projeEkle(yeni);
      location.hash = `#/pompa/${yeni.id}`;
    }
    d.close();
  }) }, h('h2', {}, kayit ? 'Hesap bilgileri' : kopya ? 'Kopyala' : 'Yeni pompa hesabı'), alan('firma', 'Firma ya da proje', { autofocus: !kayit }), alan('model', 'Makine, tank ya da hat', { placeholder: 'KBN 1B 1500, 1. tank' }),
  h('div', { class: 'pencere-alt' }, dugme('Vazgeç', () => d.close()), h('button', { class: 'btn ana' }, kayit ? 'Kaydet' : 'Hesabı aç'))));
}

let sorgu = '';
export function listeSayfasi(kok) {
  const izgara = h('div', { class: 'kartlar' });
  let hepsi = [];
  const kart = (k) => {
    const { pompa, sonuc } = hesapla(k);
    const tamam = sonuc && sonuc.durum === 'tamam';
    return h('a', { class: 'kart', href: `#/pompa/${k.id}` }, h('div', { class: 'kart-ust' }, h('div', {}, h('strong', {}, k.firma), h('span', {}, k.model))),
      h('div', { class: 'etiketler' }, h('span', {}, pompa ? `${pompa.marka} ${pompa.model}`.trim() : 'Pompa seçilmedi')),
      h('div', { class: 'kart-alt' }, tamam ? h('b', { class: 'kart-deger' }, `${n(sonuc.nozzleBasinc)} bar`) : h('span', { class: 'rozet' }, 'Sonuç yok'), tamam && h('span', {}, `${n(sonuc.q)} m³/h`), h('time', {}, kisaGun(k.olusturma))));
  };
  const suz = () => {
    const l = hepsi.filter((k) => sade(sorgu).split(/\s+/).every((x) => sade(`${k.firma} ${k.model} ${k.pompa}`).includes(x)));
    izgara.replaceChildren(...(l.length ? l.map(kart) : [h('p', { class: 'bos' }, hepsi.length ? 'Aramaya uyan hesap yok.' : ilkEsitleme() ? 'Hesaplar alınıyor…' : 'Henüz hesap yok. İlkini “Yeni hesap” ile açın.')]));
  };
  kok.replaceChildren(h('div', { class: 'sayfa-bas' }, h('div', {}, h('h1', {}, 'Pompa Hesabı'), h('p', {}, 'Hattı ve pompayı seçin, nozzle’daki basıncı görün')), yazabilir() && dugme([simge('arti'), 'Yeni hesap'], guvenli(() => adPenceresi()), 'ana')),
    h('div', { class: 'suz' }, h('label', { class: 'ara' }, simge('ara'), h('input', { class: 'girdi', type: 'search', placeholder: 'Firma, hat ya da pompa ara', 'aria-label': 'Ara', value: sorgu, oninput: (e) => { sorgu = e.target.value; suz(); } }))), izgara);
  return { baslik: 'Pompa Hesabı', async ciz() { hepsi = (await hesaplar()).sort((a, b) => b.olusturma.localeCompare(a.olusturma)); suz(); } };
}

/* ── Şema ── */

function sema(g, r) {
  const t = r && r.durum === 'tamam' ? r : null;
  const yazi = (x, y, ust, alt, hiza = 'middle') => [s('text', { x, y, 'text-anchor': hiza, class: 's-deger' }, ust), alt && s('text', { x, y: y + 15, 'text-anchor': hiza }, alt)];
  return s('svg', { viewBox: '0 0 560 232', class: 'sema', role: 'img', 'aria-label': t ? `Tanktan ${n(t.q)} metreküp saat su çekilir, nozzle basıncı ${n(t.nozzleBasinc, 2)} bar` : 'Hattın şeması' },
    s('rect', { class: 's-su', x: 15, y: 118, width: 96, height: 82 }), s('path', { class: 's-govde', d: 'M14 92V201H112V92' }),
    s('path', { class: 's-boru', d: 'M112 182H196' }), s('path', { class: 's-boru', d: 'M222 156V36H404' }), s('path', { class: 's-ok', d: 'M146 175l9 7-9 7M215 104l7-9 7 9M322 29l9 7-9 7' }),
    s('circle', { class: 's-pompa', cx: 222, cy: 182, r: 26 }), s('path', { class: 's-kanat', d: 'M210 168L240 182L210 196Z' }),
    s('rect', { class: 's-govde', x: 404, y: 14, width: 142, height: 187, rx: 8 }), s('path', { class: 's-boru', d: 'M404 36H530' }),
    [430, 474, 518].map((x) => [s('path', { class: 's-jet', d: `M${x} 50L${x - 14} 92H${x + 14}Z` }), s('path', { class: 's-nozzle', d: `M${x - 6} 38H${x + 6}L${x + 3} 51H${x - 3}Z` })]).flat(),
    yazi(63, 220, `${n(g.sicaklik, 0)} °C`), yazi(154, 146, t ? `${n(t.h.emis.v)} m/s` : '–', 'emiş'), yazi(258, 178, t ? `${n(t.manometre, 2)} bar` : '–', 'pompa çıkışı', 'start'), yazi(312, 62, t ? `${n(t.h.basma.v)} m/s` : '–', t ? `${n(t.q)} m³/h` : 'basma'),
    yazi(475, 126, t ? `${n(t.nozzleBasinc, 2)} bar` : '–', 'nozzle’da'), yazi(475, 168, t ? `${n(t.cikis, 0)} m/s` : '–', 'su çıkış hızı'));
}

/* ── Hesap sayfası ── */

export function kayitSayfasi(kok, id) {
  let kayit = null;
  let taslak = null; // ekranda yazılan, henüz kaydedilmemiş hâliyle
  let kurulu = false;
  let bekleyen = false;
  const sonucKutu = h('div', { class: 'sonuclar' });
  const canli = h('div', { class: 'canli', 'aria-live': 'polite' }); // hangi kutu yazılırsa yazılsın sonuç görünür
  const bilgi = { baslik: 'Pompa Hesabı', ciz, kapat, kapandi: false };
  const kilit = () => !yazabilir();
  const yaziliyor = () => { const a = document.activeElement; return kok.contains(a) && a.matches('input, textarea'); };
  const odakCikti = () => setTimeout(() => { if (bekleyen && !bilgi.kapandi && !yaziliyor()) guvenli(ciz)(); }, 0);
  kok.addEventListener('focusout', odakCikti);
  let kare = 0;
  const olcu = () => { cancelAnimationFrame(kare); kare = requestAnimationFrame(() => { if (kurulu && !bilgi.kapandi) sonucCiz(); }); };
  addEventListener('resize', olcu);
  function kapat() { bilgi.kapandi = true; kok.removeEventListener('focusout', odakCikti); removeEventListener('resize', olcu); }

  const yaz = guvenli((alanlar) => { Object.assign(taslak, alanlar); return depo.projeDegistir(id, (p) => alanYaz(p, alanlar)); });
  const etiketli = (yazi, ic, sinif = '') => h('label', { class: `alan ${sinif}` }, h('span', {}, yazi), ic);
  const sayi = (yazi, alan) => etiketli(yazi, h('input', { class: 'girdi', type: 'text', inputmode: 'decimal', autocomplete: 'off', maxLength: 10, value: String(taslak[alan] ?? '').replace('.', ','), disabled: kilit(), 'data-alan': alan,
    oninput: (e) => { taslak[alan] = e.target.value.trim().replace(',', '.'); olcu(); }, onchange: (e) => yaz({ [alan]: e.target.value.trim().replace(',', '.') }) }));
  const secim = (yazi, alan, liste, sinif, sonra) => { const e = h('select', { class: 'girdi', disabled: kilit(), 'data-alan': alan, onchange: () => { yaz({ [alan]: e.value }); if (sonra) sonra(); olcu(); } }, liste.map(([v, y]) => h('option', { value: v }, y))); e.value = taslak[alan]; return etiketli(yazi, e, sinif); };
  const malzeme = (alan) => secim('Boru malzemesi', alan, Object.entries(MALZEME).map(([v, [y]]) => [v, y]));
  /** Boru ölçüsü seçilir ya da iç çap elle yazılır */
  function cap(alan) {
    const girdi = sayi('İç çap (mm)', alan);
    const kutu = girdi.querySelector('input');
    const e = h('select', { class: 'girdi', disabled: kilit(), 'aria-label': 'Boru ölçüsü', onchange: () => { if (e.value) { kutu.value = e.value.replace('.', ','); yaz({ [alan]: e.value }); olcu(); } else kutu.focus(); } }, h('option', { value: '' }, 'Elle'), BORULAR.map(([ad, ic]) => h('option', { value: String(ic) }, ad)));
    const esle = () => { e.value = BORULAR.some(([, ic]) => String(ic) === taslak[alan]) ? taslak[alan] : ''; };
    kutu.addEventListener('input', esle);
    esle();
    return [etiketli('Boru ölçüsü', e), girdi];
  }
  const bolum = (ad, im, ...ic) => h('section', { class: 'bolum' }, h('h2', {}, simge(im), ad), ...ic);
  const alanlar = (...ic) => h('div', { class: 'alanlar' }, ...ic);

  function pompaSecici() {
    const gruplar = new Map();
    for (const p of POMPALAR) { const a = `${p.marka} ${p.seri} · ${p.hz} Hz`; gruplar.set(a, [...(gruplar.get(a) || []), p]); }
    const e = h('select', { class: 'girdi', disabled: kilit(), 'data-alan': 'pompa', onchange: () => { yaz({ pompa: e.value }); ozel.hidden = e.value !== 'ozel'; kunyeCiz(); olcu(); } }, h('option', { value: '' }, 'Pompa seçin…'), h('option', { value: 'ozel' }, 'Kendi pompam: eğrisini yazacağım'),
      [...gruplar].map(([ad, l]) => h('optgroup', { label: ad }, l.map((p) => h('option', { value: pompaKimligi(p) }, `${p.model} · ${n(p.kW, 2)} kW · ${n(p.egri.at(-1)[0], 0)} m³/h · ${n(p.egri[0][1], 0)} m`)))));
    e.value = POMPA.has(taslak.pompa) || taslak.pompa === 'ozel' ? taslak.pompa : '';
    const metin = h('textarea', { class: 'girdi', rows: 5, maxLength: 1000, disabled: kilit(), placeholder: '0 30\n10 27\n20 20', oninput: () => { taslak.ozelEgri = metin.value; olcu(); }, onchange: () => yaz({ ozelEgri: metin.value }) });
    metin.value = taslak.ozelEgri || '';
    const ozel = h('div', { hidden: taslak.pompa !== 'ozel' }, etiketli('50 Hz eğrisi: her satıra debi (m³/h) ve basma yüksekliği (m)', metin));
    const kunye = h('p', { class: 'karisim' });
    const kunyeCiz = () => {
      const p = POMPA.get(e.value);
      const k = p && KAYNAKLAR.find((x) => x.id === p.kaynak);
      kunye.hidden = !p;
      if (p) kunye.replaceChildren(`${p.tip}. ${p.devir} dev/dk, emiş ${p.emis || '–'}, basma ${p.basma || '–'}, en çok ${p.tMax} °C (contaya göre değişir).${p.kWtahmin ? ' Motor gücü katalogda yazmaz, eğriye göre seçildi.' : ''} Eğri: `, k ? h('a', { href: k.url, target: '_blank', rel: 'noopener' }, k.baslik) : '–', p.sayfa ? `, sayfa ${p.sayfa}` : '', p.yontem === 'egri' ? ' (grafikten okundu)' : '');
    };
    kunyeCiz();
    return bolum('Pompa', 'pompa', etiketli('Model', e), ozel, kunye, alanlar(sayi('Çalışma frekansı (Hz)', 'frekans'), sayi('Hedef nozzle basıncı (bar)', 'hedef')));
  }

  function nozzleBolumu() {
    const kutu = h('div', { class: 'alanlar' });
    const doldur = () => kutu.replaceChildren(sayi('Nozzle sayısı', 'nozzleSayi'), ...(taslak.nozzleTur === 'delik' ? [sayi('Delik çapı (mm)', 'nozzleDelik'), sayi('Cd', 'nozzleCd')] : [sayi('Bir nozzle (l/dk)', 'nozzleDebi'), sayi('şu basınçta (bar)', 'nozzleBasinc')]));
    const tur = secim('Nozzle bilgisi', 'nozzleTur', [['katalog', 'Katalogdan: debi ve basınç'], ['delik', 'Delik çapından']], '', () => doldur());
    doldur();
    return bolum('Nozzlelar', 'damla', tur, kutu);
  }

  function sonucCiz() {
    const { g, pompa, sonuc: r, hatalar, girdiTamam } = hesapla(taslak);
    const tamam = r && r.durum === 'tamam';
    const kutular = [];
    if (hatalar.length) kutular.push(h('div', { class: 'uyari-kutu' }, hatalar.map((x) => h('p', { class: 'not-satir' }, simge('yardim'), x))));
    if (r && !tamam) {
      const mesaj = { yetmez: 'Pompa bu hatta su basamaz: en yüksek basma yüksekliği nozzle’a çıkmaya yetmiyor.', tasar: `Pompa eğrisinin dışına taşıyor: hat ${n(r.qMax)} m³/h’ten fazlasını kolayca geçiriyor. Daha büyük debili pompa seçin ya da nozzle sayısını azaltın.`, az: `Hat çok dar: pompa kataloğundaki en düşük debinin (${n(r.qMin)} m³/h) altında kalıyor.` }[r.durum];
      kutular.push(h('div', { class: 'uyari-kutu' }, h('p', { class: 'not-satir hata' }, simge('yardim'), mesaj)));
    }
    const hedefte = tamam && (!g.hedef || r.nozzleBasinc >= g.hedef);
    const deger = (ad, v, b) => h('div', {}, h('span', {}, ad), h('b', {}, v), b && h('small', {}, b));
    const grafikKutu = h('div', {});
    if (tamam) {
      kutular.push(h('section', { class: 'bolum ozet-kutu' }, h('div', { class: 'ana-deger' }, h('span', {}, 'Nozzle’daki basınç'), h('strong', {}, n(r.nozzleBasinc, 2), h('small', {}, ' bar')), g.hedef && h('span', { class: `rozet ${hedefte ? 'uygun' : 'degil'}` }, hedefte ? `Hedef ${n(g.hedef)} bar tutuyor` : `Hedefe ${n(g.hedef - r.nozzleBasinc, 2)} bar eksik`)),
        h('div', { class: 'degerler' }, deger('Toplam debi', `${n(r.q)} m³/h`, `${n((r.q * 1000) / 60, 0)} l/dk`), deger('Bir nozzle', `${n(r.nozzleDebi)} l/dk`, `${n(r.cikis, 0)} m/s çıkış hızı`), deger('Pompa çıkış manometresi', `${n(r.manometre, 2)} bar`, `${n(r.basma)} m basma`),
          deger('Emiş payı (NPSH)', `${n(r.npshVar)} m`, r.npshGerek === null ? 'pompanınki bilinmiyor' : `pompa ${n(r.npshGerek)} m istiyor`), deger('Mil gücü', r.mil === null ? '–' : `${n(r.mil, 2)} kW`, pompa.kW ? `motor ${n(pompa.kW, 2)} kW` : null), deger('Pompa verimi', r.verim ? `%${n(r.verim * 100, 0)}` : '–', `${n(r.hidrolik, 2)} kW suya geçen`))));
      const u = uyarilar(g, pompa, r);
      if (u.length) kutular.push(h('div', { class: 'uyari-kutu' }, u.map((x) => h('p', { class: `not-satir ${x.ne === 'hata' ? 'hata' : ''}` }, simge('yardim'), x.yazi))));
    } else if (r && pompa) { const u = uyarilar(g, pompa, r); if (u.length) kutular.push(h('div', { class: 'uyari-kutu' }, u.map((x) => h('p', { class: `not-satir ${x.ne === 'hata' ? 'hata' : ''}` }, simge('yardim'), x.yazi)))); }
    if (girdiTamam) kutular.push(h('section', { class: 'bolum' }, sema(g, r)));
    if (r) kutular.push(h('section', { class: 'bolum' }, h('h2', {}, 'Pompa ve hat eğrisi'), grafikKutu));
    if (tamam) {
      const kayip = [['Yükseklik farkı', r.h.statik], ['Emiş hattı', r.h.hEmis], ['Basma borusu', r.h.basma.boru], ['Dirsek ve vanalar', r.h.basma.baglanti], ['Filtre', r.h.hFiltre], ['Kollektör', r.h.hKol], ['Nozzle’a kalan', r.h.hNozzle]];
      const enCok = Math.max(...kayip.map(([, v]) => Math.abs(v)));
      kutular.push(h('section', { class: 'bolum' }, h('h2', {}, 'Basınç nereye gidiyor'), h('table', { class: 'kayip' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, h('span', { class: 'gizli' }, 'Pay')), h('th', {}, 'm'), h('th', {}, 'bar'))),
        h('tbody', {}, kayip.map(([ad, v], i) => { const c = h('i', { class: i === 6 ? 'ana' : '' }); c.style.width = `${(Math.abs(v) / enCok) * 100}%`; return h('tr', {}, h('th', {}, ad), h('td', { class: 'cubuk-hucre' }, c), h('td', {}, n(v, 2)), h('td', {}, n(v / r.h.bar, 2))); }),
          h('tr', { class: 'toplam' }, h('th', {}, 'Pompanın bastığı'), h('td'), h('td', {}, n(r.basma, 2)), h('td', {}, n(r.basma / r.h.bar, 2)))))));
    }
    if (girdiTamam && POMPALAR.length) {
      const ger = gereken(g);
      const l = karsilastir(g, POMPALAR).slice(0, 8);
      kutular.push(h('section', { class: 'bolum' }, h('h2', {}, 'Bu hatta hangi pompa?'),
        ger && h('p', { class: 'karisim' }, `${n(g.hedef)} bar için pompadan `, h('b', {}, `${n(ger.q)} m³/h`), ' debide ', h('b', {}, `${n(ger.H)} m`), ' basma gerekir.'),
        l.length ? h('div', { class: 'tablo-kay' }, h('table', { class: 'secenekler' }, h('thead', {}, h('tr', {}, ['Pompa', 'kW', 'Nozzle', 'Debi', ''].map((x) => h('th', {}, x)))), h('tbody', {}, l.map(({ pompa: p, s: x, uygun, engel, not }) => h('tr', { class: pompaKimligi(p) === taslak.pompa ? 'secili' : '' },
          h('th', {}, `${p.marka} ${p.model}`, h('span', {}, engel ? not : `${uygun ? 'Hedefi tutuyor' : 'Hedefin altında'}${not ? `, ${not}` : ''}`)), h('td', {}, n(p.kW, 2)), h('td', {}, `${n(x.nozzleBasinc, 2)} bar`), h('td', {}, `${n(x.q)} m³/h`),
          h('td', {}, yazabilir() && pompaKimligi(p) !== taslak.pompa ? dugme('Seç', () => { const e = kok.querySelector('[data-alan=pompa]'); e.value = pompaKimligi(p); e.dispatchEvent(new Event('change')); }, 'sade') : pompaKimligi(p) === taslak.pompa ? 'Seçili' : '')))))) : h('p', { class: 'karisim' }, 'Listedeki hiçbir pompa bu hatta eğrisinin içinde çalışmıyor.')));
    }
    canli.replaceChildren(...(tamam ? [h('span', {}, 'Nozzle’da'), h('b', {}, `${n(r.nozzleBasinc, 2)} bar`), h('span', {}, `${n(r.q)} m³/h`)] : [h('span', {}, hatalar[0] || 'Bu pompa bu hatta çalışmıyor')]));
    sonucKutu.replaceChildren(...kutular);
    if (r) {
      const enQ = r.qMax * 1.05;
      const N = 60;
      const dizi = (fn, a, b) => Array.from({ length: N + 1 }, (_, i) => { const q = a + ((b - a) * i) / N; return [q, fn(q)]; });
      const H = (q) => r.H(Math.min(r.qMax, Math.max(r.qMin, q)));
      grafik(grafikKutu, {
        seriler: [{ ad: 'Pompanın bastığı', sinif: 'pompa', noktalar: dizi(H, r.qMin, r.qMax) }, { ad: 'Hattın istediği', sinif: 'hat', noktalar: dizi((q) => hat(g, q).toplam, 0, enQ) }],
        nokta: tamam ? { x: r.q, y: r.basma } : null, xAd: 'Debi (m³/h)', yAd: 'Basma yüksekliği (m)', enX: enQ, enY: Math.max(...r.f.egri.map((p) => p[1])) * 1.1,
        etiket: tamam ? `Pompa ve hat eğrisi ${n(r.q)} m³/h ve ${n(r.basma)} metrede kesişiyor` : 'Pompa ve hat eğrisi kesişmiyor',
        yaz: (q) => `${n(q)} m³/h: ${q >= r.qMin && q <= r.qMax ? `pompa ${n(H(q))} m, ` : ''}hat ${n(hat(g, q).toplam)} m`
      });
    }
  }

  async function ciz() {
    kayit = await depo.proje(id);
    if (bilgi.kapandi) return;
    if (!kayit) { kurulu = false; kok.replaceChildren(h('p', { class: 'bos' }, ilkEsitleme() ? 'Hesap alınıyor…' : 'Bu hesap bulunamadı ya da silinmiş. ', h('a', { href: '#/pompa' }, 'Hesaplara dön'))); return; }
    bilgi.baslik = `${kayit.firma} ${kayit.model}`;
    if (kurulu && yaziliyor()) { bekleyen = true; return; }
    bekleyen = false;
    taslak = structuredClone(kayit);
    kurulu = true;
    const sil = guvenli(async () => {
      if (!await eminMisiniz({ baslik: 'Hesap silinsin mi?', metin: `${kayit.firma} ${kayit.model}` })) return;
      const isle = (silindi) => depo.projeDegistir(id, (p) => alanYaz(p, { silindi }));
      location.hash = '#/pompa';
      await isle(true);
      bildir('Hesap silindi', { dugme: 'Geri al', tikla: guvenli(() => isle(false)), sure: 10000 });
    });
    kok.replaceChildren(h('a', { class: 'geri', href: '#/pompa' }, simge('geri'), 'Hesaplar'),
      h('div', { class: 'sayfa-bas' }, h('div', {}, h('h1', {}, kayit.firma), h('div', { class: 'etiketler' }, h('span', {}, kayit.model))), yazabilir() && h('div', { class: 'eylem' }, dugme([simge('kalem'), 'Bilgiler'], guvenli(() => adPenceresi({ kayit }))), dugme([simge('kopya'), 'Kopyala'], guvenli(() => adPenceresi({ kopya: taslak }))), h('button', { type: 'button', class: 'simge-btn', title: 'Hesabı sil', 'aria-label': 'Hesabı sil', onclick: sil }, simge('sil')))),
      h('div', { class: 'iki hesap' }, h('div', {}, pompaSecici(), nozzleBolumu(),
        bolum('Tank ve emiş', 'tank', alanlar(sayi('Su sıcaklığı (°C)', 'sicaklik'), sayi('Su seviyesi, pompadan (m)', 'seviye'), sayi('Rakım (m)', 'rakim')), h('p', { class: 'ipucu-yazi' }, 'Su, pompa ekseninin üstündeyse artı, altındaysa eksi yazın. Tank en az doluyken ölçün.'), alanlar(...cap('emisCap'), sayi('Uzunluk (m)', 'emisBoy'), malzeme('emisMalzeme'), sayi('90° dirsek', 'emisD90'), sayi('Vana', 'emisVana'), sayi('Emiş süzgeci kaybı (bar)', 'emisFiltre'))),
        bolum('Basma borusu', 'boru', alanlar(...cap('basmaCap'), sayi('Uzunluk (m)', 'basmaBoy'), malzeme('basmaMalzeme'), sayi('Nozzle yüksekliği, pompadan (m)', 'yukseklik'), sayi('90° dirsek', 'basmaD90'), sayi('90° uzun dirsek', 'basmaD90u'), sayi('45° dirsek', 'basmaD45'), sayi('T, yandan geçiş', 'basmaTe'), sayi('Küresel vana', 'basmaVana'), sayi('Kelebek vana', 'basmaKelebek'), sayi('Çekvalf', 'basmaCek'), sayi('Filtre kaybı (bar)', 'filtre'))),
        bolum('Hücre içi kollektör', 'boru', h('p', { class: 'ipucu-yazi' }, 'Nozzleların takılı olduğu borular. Uzunluk, bir kollektörün boyudur.'), alanlar(sayi('Kollektör sayısı', 'kolSayi'), ...cap('kolCap'), sayi('Uzunluk (m)', 'kolBoy')))),
      sonucKutu),
      h('p', { class: 'ipucu-yazi dipnot' }, 'Sonuç katalog eğrisi ve ders kitabı kayıp katsayılarıyla hesaplanır; kirli filtre, tıkalı nozzle ve aşınmış pompa daha düşük basar. Satın almadan önce pompayı üreticiyle doğrulayın.'), canli);
    sonucCiz();
  }
  return bilgi;
}
