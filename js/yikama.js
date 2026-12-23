/* Yıkama Testi: liste ve test sayfası. Yazılan her alan kutudan çıkınca kendiliğinden kaydedilir. */

import { boyla, h, kisaGun, simge } from './arac.js';
import { bildir, depo, guvenli, ilkEsitleme, yazabilir } from './baglam.js';
import { alanYaz, kayitKimligi, simdi } from './cekirdek.js';
import { bakiciKur, EN_BUYUK, fotoTuru, KABUL, kucukResim } from './foto.js';
import { raporPenceresi } from './hesapsayfa.js';
import { eminMisiniz, pencere } from './pencere.js';
import { yikamaRaporu } from './raporyikama.js';
import { karisim_ as karisim, tablolar_, xlsxParcalari_ } from './tablo.js';
import { ayarAl, benzerler, degisenler, dolu, karsilastir, KIR, kimyasalAdi, kimyasallar, KUSUR, makineTahmini, MALZEME, MUREKKEP, onerilenSonuc, oneriler, oranUyari, secili, secimDegistir, sureHesap } from './yikamabilgi.js';
import { dosyalar, MAKINE, sonSurum, sonTarih, surumEkle, surumler, TANK_EN, tankSayisiYaz, tankYaz, TEST_TIPI, testKopyasi, uyar, yeniTest } from './yikamaveri.js';
import { zipYaz } from './zip.js';

const SONUC = { uygun: 'Uygun', kismen: 'Kısmen uygun', degil: 'Uygun değil' };
const yol = (t, s, f) => `#/yikama/${t.id}${s ? `/${s.id}` : ''}${f ? `/f/${f.id}` : ''}`;
const dugme = (ic, onclick, sinif = '') => h('button', { type: 'button', class: `btn ${sinif}`, onclick }, ic);
const rozet = (sonuc) => (SONUC[sonuc] ? h('span', { class: `rozet ${sonuc}` }, SONUC[sonuc]) : h('span', { class: 'rozet' }, 'Sonuç girilmedi'));
const gun = (t) => (t ? kisaGun(t) : '');
const testler = async () => (await depo.projeler()).filter((k) => k.uygulama === 'yikama');

/* ── Küçük resimler: adresleri sayfa boyunca saklanır ── */

const adresler = new Map();
async function kucukAdres(testId, f) {
  if (adresler.has(f.id)) return adresler.get(f.id);
  if (!f.kucuk) return null;
  const veri = await depo.kucuk(testId, f);
  if (!veri) return null;
  if (!adresler.has(f.id)) adresler.set(f.id, URL.createObjectURL(new Blob([veri], { type: 'image/jpeg' })));
  return adresler.get(f.id);
}
function kucukCiz(testId, f) {
  const kutu = h('span', { class: 'kucuk' }, simge(f.kucuk ? 'resim' : 'dosya'), !f.kucuk && h('b', {}, f.uzanti.toUpperCase()));
  kucukAdres(testId, f).then((a) => { if (a) kutu.replaceChildren(h('img', { src: a, alt: f.ad || 'Fotoğraf', loading: 'lazy' })); }).catch(() => {});
  return kutu;
}

/* ── Excel ── */

function indir(veri, ad, tip) {
  const a = h('a', { href: URL.createObjectURL(new Blob([veri], { type: tip })), download: ad.replace(/[\\/:*?"<>|]+/g, ' ') });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const excel = (kayitlar, ad) => indir(zipYaz(xlsxParcalari_(tablolar_(kayitlar))), `${ad}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

/* ── PDF rapor ── */

const RAPOR_KENAR = 1400;
/** Rapora girecek JPEG: orijinalden, açılamıyorsa (HEIC, bağlantı yok) küçük resimden. EXIF ve konum bilgisi geçmez */
async function raporFotosu(testId, f) {
  const cevir = async (veri, tip) => {
    const adres = URL.createObjectURL(new Blob([veri], { type: tip }));
    try {
      const i = new Image();
      i.src = adres;
      await i.decode();
      const oran = Math.min(1, RAPOR_KENAR / Math.max(i.naturalWidth, i.naturalHeight));
      const t = h('canvas', { width: Math.max(1, Math.round(i.naturalWidth * oran)), height: Math.max(1, Math.round(i.naturalHeight * oran)) });
      const c = t.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, t.width, t.height);
      c.drawImage(i, 0, 0, t.width, t.height);
      const b = await new Promise((r) => { t.toBlob(r, 'image/jpeg', 0.85); });
      return { veri: new Uint8Array(await b.arrayBuffer()), en: t.width, boy: t.height };
    } finally { URL.revokeObjectURL(adres); }
  };
  const etiket = (x) => ({ ...x, asama: f.asama });
  try { const v = await depo.orijinal(testId, f); if (v) return etiket(await cevir(v, f.tip)); } catch { /* küçük resme düşülür */ }
  try { const k = await depo.kucuk(testId, f); return k ? etiket(await cevir(k, 'image/jpeg')) : null; } catch { return null; }
}

function testRaporu(test, surum) {
  const resimler = dosyalar(test, surum.id).filter((f) => f.kucuk);
  const not = h('textarea', { class: 'girdi', name: 'not', rows: 3, maxLength: 5000, placeholder: 'Müşterinin göreceği not. Çevrilmez, yazdığınız dilde çıkar.' });
  raporPenceresi((dil, v) => yikamaRaporu({ test, surum, ...v }, dil), {
    proje: `${test.firma} ${test.model}`,
    ek: [h('p', {}, `V${surum.no} · ${gun(surum.tarih)}`),
      h('label', { class: 'alan' }, h('span', {}, 'Rapora yazılacak not (isteğe bağlı)'), not), surum.notlar && dugme('Testin notunu kopyala', () => { not.value = surum.notlar; }, 'sade'),
      surumler(test).length > 1 && h('label', { class: 'onay' }, h('input', { type: 'checkbox', name: 'hepsi' }), 'Öteki sürümlerin sonuçları da görünsün'),
      resimler.length > 0 && h('div', { class: 'alan' }, h('span', {}, 'Fotoğraflar'), h('div', { class: 'rapor-foto' }, resimler.map((f) => h('label', {}, h('input', { type: 'checkbox', name: 'foto', value: f.id, checked: true, 'aria-label': f.ad || 'Fotoğraf' }), kucukCiz(test.id, f)))))],
    async hazirla(form) {
      const secili = resimler.filter((f) => form.getAll('foto').includes(f.id));
      const fotolar = [];
      for (const [i, f] of secili.entries()) { bildir(`Fotoğraf hazırlanıyor… ${i + 1}/${secili.length}`, { sure: 0 }); const x = await raporFotosu(test.id, f); if (x) fotolar.push(x); }
      if (fotolar.length < secili.length) throw new Error(`${secili.length - fotolar.length} fotoğraf açılamadı. Bağlantıyı denetleyin ya da o fotoğrafların işaretini kaldırın.`);
      return { not: form.get('not'), hepsi: form.has('hepsi'), fotolar };
    }
  });
}

/* ── Test bilgileri penceresi ── */

/** Yalnız seçeneklerden biri: görünen düğmeler */
function secenekler(ad, liste, secili) {
  return h('div', { class: 'secim', role: 'radiogroup' }, liste.map((s) => h('label', {}, h('input', { type: 'radio', name: ad, value: String(s), checked: String(s) === String(secili), required: true }), h('span', {}, String(s)))));
}
const grup = (yazi, ic) => h('div', { class: 'alan' }, h('span', {}, yazi), ic);

async function testPenceresi({ test, kopya } = {}) {
  const asil = test || (kopya && kopya.test) || {};
  const firmalar = [...new Set((await testler()).map((t) => t.firma))];
  const metin = (ad, etiket, ek) => h('label', { class: 'alan' }, h('span', {}, etiket), h('input', { class: 'girdi', name: ad, value: asil[ad] || '', required: true, maxLength: 80, autocomplete: 'off', ...ek }));
  const d = pencere(h('form', { class: 'pencere', onsubmit: guvenli(async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    v.firma = v.firma.trim();
    v.model = v.model.trim();
    if (!v.firma || !v.model) return;
    if (test) await depo.projeDegistir(test.id, (t) => alanYaz(t, { firma: v.firma, model: v.model, makineTipi: v.makineTipi, testTipi: v.testTipi }));
    else {
      const yeni = kopya ? testKopyasi(kopya.test, kopya.surum, v) : yeniTest({ ...v, tankSayisi: Number(v.tank) });
      await depo.projeEkle(yeni);
      location.hash = yol(yeni);
    }
    d.close();
  }) }, h('h2', {}, test ? 'Test bilgileri' : kopya ? 'Yeni test olarak kopyala' : 'Yeni test'),
  metin('firma', 'Firma', { autofocus: !test, list: 'firmalar' }), h('datalist', { id: 'firmalar' }, firmalar.map((f) => h('option', { value: f }))),
  metin('model', 'Makine modeli', { placeholder: 'KBN 1B 1500, VDL 50…', oninput: (e) => { const m = makineTahmini(e.target.value); const g = m && !test && e.target.form.querySelector(`[name=makineTipi][value="${m}"]`); if (g) g.checked = true; } }),
  grup('Makine tipi', secenekler('makineTipi', MAKINE, asil.makineTipi)), grup('Test tipi', secenekler('testTipi', TEST_TIPI, asil.testTipi)),
  !test && !kopya && grup('Tank sayısı', secenekler('tank', Array.from({ length: TANK_EN }, (_, i) => i + 1), 2)),
  h('div', { class: 'pencere-alt' }, dugme('Vazgeç', () => d.close()), h('button', { class: 'btn ana' }, test ? 'Kaydet' : 'Testi aç'))));
}

/* ── Liste ── */

const suzgec = { sorgu: '', tip: '' };

export function listeSayfasi(kok) {
  const izgara = h('div', { class: 'kartlar' });
  const sayi = h('p');
  let hepsi = [];
  const kart = (t) => {
    const l = surumler(t);
    const son = l.at(-1);
    const f = dosyalar(t);
    return h('a', { class: 'kart', href: yol(t) },
      h('div', { class: 'kart-ust' }, h('div', {}, h('strong', {}, t.firma), h('span', {}, t.model)), f.some((x) => x.kucuk) && kucukCiz(t.id, f.filter((x) => x.kucuk).at(-1))),
      h('div', { class: 'etiketler' }, h('span', {}, t.makineTipi), h('span', {}, t.testTipi), son && son.parcaAd && h('span', {}, son.parcaAd), son && h('span', {}, `${(son.tanklar || []).length} tank`)),
      h('div', { class: 'kart-alt' }, rozet(son && son.sonuc), h('span', {}, `${l.length} sürüm`), f.length > 0 && h('span', { class: 'ile' }, simge('resim'), f.length), h('time', {}, gun(sonTarih(t)))));
  };
  const suz = () => {
    const l = hepsi.filter((t) => (!suzgec.tip || t.makineTipi === suzgec.tip) && uyar(t, suzgec.sorgu));
    sayi.textContent = hepsi.length ? `${hepsi.length} test, ${hepsi.reduce((n, t) => n + surumler(t).length, 0)} sürüm` : '';
    izgara.replaceChildren(...(l.length ? l.map(kart) : [h('p', { class: 'bos' }, hepsi.length ? 'Aramaya uyan test yok.' : ilkEsitleme() ? 'Testler alınıyor…' : 'Henüz test yok. İlk testi “Yeni test” ile açın.')]));
  };
  const tipler = h('div', { class: 'secim' }, ['', ...MAKINE].map((v) => h('label', {}, h('input', { type: 'radio', name: 'tip', checked: suzgec.tip === v, onchange: () => { suzgec.tip = v; suz(); } }), h('span', {}, v || 'Tümü'))));
  kok.replaceChildren(
    h('div', { class: 'sayfa-bas' }, h('div', {}, h('h1', {}, 'Yıkama Testi'), sayi),
      h('div', { class: 'eylem' }, dugme([simge('tablo'), 'Excel'], guvenli(() => excel(hepsi, 'Yıkama testleri'))), yazabilir() && dugme([simge('arti'), 'Yeni test'], guvenli(() => testPenceresi()), 'ana'))),
    h('div', { class: 'suz' }, h('label', { class: 'ara' }, simge('ara'), h('input', { class: 'girdi', type: 'search', placeholder: 'Firma, model, kimyasal ya da not ara', 'aria-label': 'Ara', value: suzgec.sorgu, oninput: (e) => { suzgec.sorgu = e.target.value; suz(); } })), tipler),
    izgara);
  return {
    baslik: 'Yıkama Testi',
    async ciz() { hepsi = (await testler()).sort((a, b) => sonTarih(b).localeCompare(sonTarih(a)) || b.olusturma.localeCompare(a.olusturma)); suz(); }
  };
}

/* ── Sürüm karşılaştırma ── */

function karsilastirmaPenceresi(test, acik) {
  const l = surumler(test);
  const satirlar = karsilastir(l);
  const govde = h('tbody', {});
  const ciz = (hepsi) => govde.replaceChildren(...[['parca', 'Parça'], ['ayar', 'Ayarlar'], ['sonuc', 'Sonuç']].flatMap(([tur, yazi]) => {
    const x = satirlar.filter((r) => r.tur === tur && (hepsi || tur === 'sonuc' || r.farkli.some(Boolean)));
    return x.length || tur === 'sonuc' ? [h('tr', { class: 'ara-baslik' }, h('th', { colSpan: l.length + 1 }, yazi)), tur === 'sonuc' && h('tr', {}, h('th', {}, 'Karar'), l.map((s) => h('td', {}, rozet(s.sonuc)))), ...x.map((r) => h('tr', {}, h('th', {}, r.ad), r.degerler.map((v, i) => h('td', { class: r.farkli[i] && tur !== 'sonuc' ? 'degisti' : '' }, v))))].filter(Boolean) : [];
  }));
  ciz(false);
  const d = pencere(h('div', { class: 'pencere' }, h('h2', {}, 'Sürümleri karşılaştır'), h('p', {}, 'Kırmızı kutu, bir önceki sürüme göre değişen ayardır.'),
    h('div', { class: 'tablo-kay' }, h('table', { class: 'karsilastir' }, h('thead', {}, h('tr', {}, h('th', {}, ''), l.map((s) => h('th', { class: s.id === acik.id ? 'acik' : '' }, `V${s.no}`, h('span', {}, gun(s.tarih)))))), govde)),
    h('label', { class: 'onay' }, h('input', { type: 'checkbox', onchange: (e) => ciz(e.target.checked) }), 'Değişmeyen ayarlar da görünsün'),
    h('div', { class: 'pencere-alt' }, dugme('Kapat', () => d.close()))));
  d.classList.add('genis');
}

/* ── Test sayfası ── */

let olcumAcik = false; // yeniden çizimde açık kalsın

let bakici = null;
let bakilan = null; // { test, surum }

export function kayitSayfasi(kok, id) {
  let test = null;
  let surum = null;
  let bekleyenCizim = false;
  let hepsi = []; // bütün testler: benzerleri ve kimyasal listesi için
  let bilinen = [];
  const s = { baslik: 'Yıkama Testi', altYol, ciz, birak: (l) => ekle(l), yapistir: (l) => ekle(l), kapandi: false };
  const surumYaz = guvenli((fn) => { const sid = surum.id; return depo.projeDegistir(id, (t) => fn(t.surumler.find((x) => x.id === sid))); });
  const isaretle = (liste, kid, silindi) => depo.projeDegistir(id, (t) => alanYaz(t[liste].find((x) => x.id === kid), { silindi }));
  const geriAlinir = async (mesaj, liste, kid) => {
    await isaretle(liste, kid, true);
    bildir(mesaj, { dugme: 'Geri al', tikla: guvenli(() => isaretle(liste, kid, false)), sure: 10000 });
  };

  // Yazılan kutu yeniden çizilip odağını yitirmesin: çizim, formdan çıkılınca yapılır
  const yaziliyor = () => { const a = document.activeElement; return kok.contains(a) && a.matches('input:not([type=radio]):not([type=file]), textarea'); };
  const odakCikti = () => setTimeout(() => { if (bekleyenCizim && !s.kapandi && !yaziliyor()) ciz(); }, 0);
  kok.addEventListener('focusout', odakCikti);

  /* Alanlar */
  const kilit = () => !yazabilir();
  const etiketli = (yazi, girdi) => h('label', { class: 'alan' }, h('span', {}, yazi), girdi);
  const sayiGirdi = (deger, yaz, ad, placeholder) => h('input', { placeholder, class: 'girdi', type: 'text', inputmode: 'decimal', autocomplete: 'off', maxLength: 12, value: deger ?? '', disabled: kilit(), 'aria-label': ad, onchange: (e) => {
    const v = e.target.value.trim().replace(',', '.');
    if (v && Number.isNaN(Number(v))) { bildir('Buraya sayı yazın.', { hata: true }); e.target.value = deger ?? ''; return; }
    e.target.value = v;
    yaz(v);
  } });
  const sayi = (yazi, alan) => etiketli(yazi, sayiGirdi(surum[alan], (v) => surumYaz((x) => alanYaz(x, { [alan]: v })), yazi));
  const secim = (deger, liste, yaz) => { const e = h('select', { class: 'girdi', disabled: kilit(), onchange: () => yaz(e.value) }, Object.entries(liste).map(([v, y]) => h('option', { value: v }, y))); e.value = deger; return e; };
  const bolum = (ad, im, ...ic) => h('section', { class: 'bolum' }, h('h2', {}, simge(im), ad), ...ic);

  /** Parmakla seçilen düğmeler. tek: yalnız biri · yok: ötekilerle birlikte olamayan seçenek */
  const cipler = (yazi, alan, liste, { tek, yok } = {}) => h('div', { class: 'alan genis', role: 'group', 'aria-label': yazi }, h('span', {}, yazi), h('div', { class: 'cipler' }, Object.entries(liste).map(([v, y]) => h('button', { type: 'button', class: `cip ${v === yok ? 'iyi' : ''}`, disabled: kilit(), 'data-cip': `${alan}-${v}`, 'aria-pressed': String(secili(surum[alan]).includes(v)),
    onclick: () => surumYaz((x) => alanYaz(x, { [alan]: tek ? (x[alan] === v ? '' : v) : secimDegistir(x[alan], v, yok) })) }, Array.isArray(y) ? y[0] : y))));
  const yaziGirdi = (yazi, alan, ek) => etiketli(yazi, h('input', { class: 'girdi', value: surum[alan] || '', maxLength: 80, autocomplete: 'off', disabled: kilit(), onchange: (e) => surumYaz((x) => alanYaz(x, { [alan]: e.target.value.trim() })), ...ek }));

  function parcaCiz() {
    return bolum('Parça ve kir', 'pano', h('div', { class: 'alanlar' },
      h('div', { class: 'genis' }, yaziGirdi('Parça', 'parcaAd', { placeholder: 'M8 cıvata, braket, klips…' })), cipler('Malzeme', 'parcaMalzeme', MALZEME, { tek: true }), cipler('Üzerindeki kir', 'kir', KIR),
      sayi('Ağırlık (g)', 'parcaGram'), yaziGirdi('Ölçü (mm)', 'parcaOlcu', { placeholder: '120 × 80 × 40' }), sayi('İstenen mürekkep, en az (mN/m)', 'sinirMurekkep'), cipler('Biçim', 'parcaDelik', { evet: 'Kör delik ya da dar iç kısım var' }, { tek: true })));
  }

  function benzerCiz() {
    const l = benzerler(hepsi, test, surum);
    if (!l.length) return null;
    const al = guvenli(async (x) => {
      const doluMu = (surum.tanklar || []).some((t) => t.kimyasal || t.sicaklik || t.oran);
      if (doluMu && !await eminMisiniz({ baslik: 'Ayarlar değiştirilsin mi?', metin: `V${surum.no} sürümünün tank, makine ve kurutma ayarlarının yerine ${x.test.model} V${x.surum.no} ayarları gelir. Parça bilgisi ve sonuç değişmez.`, sil: 'Ayarları al', im: 'kopya' })) return;
      await surumYaz((s2) => ayarAl(s2, x.surum));
      bildir('Ayarlar alındı');
    });
    return bolum('Benzer testler', 'ara', h('div', { class: 'benzerler' }, l.map((x) => h('div', { class: 'benzer' },
      h('div', {}, h('a', { href: yol(x.test, x.surum) }, `${x.test.firma} ${x.test.model} V${x.surum.no}`), rozet(x.surum.sonuc), h('p', {}, `Ortak: ${x.nedenler.join(', ')}`),
        h('p', {}, (x.surum.tanklar || []).map((t, i) => `Tank ${i + 1}: ${[t.kimyasal, dolu(t.oran) && `%${String(t.oran).replace('.', ',')}`, dolu(t.sicaklik) && `${t.sicaklik} °C`, dolu(t.sure) && `${t.sure} dk`].filter(Boolean).join(' · ')}`).join('\n'))),
      yazabilir() && dugme([simge('kopya'), 'Ayarlarını al'], () => al(x))))));
  }

  function tankCiz(t, i) {
    const oran = h('p', { class: 'karisim' });
    const guncel = { ...t };
    const uyari = h('p', { class: 'alan-uyari', role: 'status' });
    const konveyor = test.makineTipi === 'Konveyör';
    const hesapla = () => { const k = karisim(guncel); oran.replaceChildren(...(k ? ['Kimyasal ', h('b', {}, `${k.kimyasal.toLocaleString('tr-TR')} L`), ' · Su ', h('b', {}, `${k.su.toLocaleString('tr-TR')} L`)] : ['Hacim ve oran yazılınca karışım hesaplanır'])); uyari.textContent = oranUyari(guncel.oran); uyari.hidden = !uyari.textContent; };
    const yaz = (alan) => (v) => { guncel[alan] = v; hesapla(); surumYaz((x) => tankYaz(x, i, alan, v)); };
    const alan = (yazi, ad) => etiketli(yazi, sayiGirdi(t[ad], yaz(ad), `Tank ${i + 1} ${yazi}`));
    hesapla();
    return h('div', { class: 'tank' }, h('div', { class: 'tank-bas' }, h('span', { class: 'no' }, i + 1), h('h3', {}, `Tank ${i + 1}`), oran),
      h('div', { class: 'alanlar' },
        h('label', { class: 'alan genis' }, h('span', {}, 'Kimyasal'), h('input', { class: 'girdi', value: t.kimyasal || '', maxLength: 80, autocomplete: 'off', list: 'kimyasallar', disabled: kilit(), onchange: (e) => { e.target.value = kimyasalAdi(e.target.value, bilinen); yaz('kimyasal')(e.target.value); } })),
        alan('Sıcaklık (°C)', 'sicaklik'), alan('Hacim (L)', 'hacim'), alan('Oran (%)', 'oran'), konveyor && alan('Bölge boyu (m)', 'bolge'), alan('Süre (dk)', 'sure'),
        etiketli('Su tipi', secim(t.su || 'sebeke', { sebeke: 'Şebeke suyu', aritilmis: 'Arıtılmış su' }, yaz('su')))),
      uyari, konveyor && !dolu(t.sure) && sureHesap(t, surum) && h('p', { class: 'karisim' }, 'Bant hızına göre banyoda ', h('b', {}, `${sureHesap(t, surum).toLocaleString('tr-TR')} dk`), ' kalır.'));
  }

  function sonucCiz() {
    const notlar = h('textarea', { class: 'girdi', rows: 3, maxLength: 5000, disabled: kilit(), placeholder: 'Yıkamada ne gözlemlediniz? Müşteri memnun mu?', oninput: (e) => boyla(e.target), onchange: (e) => surumYaz((x) => alanYaz(x, { notlar: e.target.value.trim() })) });
    notlar.value = surum.notlar || '';
    requestAnimationFrame(() => boyla(notlar));
    const oneri = onerilenSonuc(surum);
    const rakam = Number(String(surum.murekkep || '').replace(',', '.'));
    const olcum = h('details', { class: 'olcumler', open: olcumAcik || dolu(surum.kirlilik) || dolu(surum.partikul), ontoggle: (e) => { olcumAcik = e.target.open; } }, h('summary', {}, 'Laboratuvar ölçümleri'), h('div', { class: 'alanlar' }, sayi('Kalan kir (mg)', 'kirlilik'), sayi('En büyük partikül (µm)', 'partikul')));
    return bolum('Sonuç', 'karar',
      cipler('Gözle kontrol', 'kusur', KUSUR, { yok: 'yok' }),
      h('div', { class: 'alan', role: 'group', 'aria-label': 'Mürekkep testi' }, h('span', {}, `Mürekkep testinde geçen en yüksek değer (mN/m)${dolu(surum.sinirMurekkep) ? `, istenen en az ${surum.sinirMurekkep}` : ''}`), h('div', { class: 'cipler murekkep' }, MUREKKEP.map((v) => h('button', { type: 'button', class: 'cip', disabled: kilit(), 'data-cip': `murekkep-${v}`, 'aria-pressed': String(rakam === v), onclick: () => surumYaz((x) => alanYaz(x, { murekkep: Number(x.murekkep) === v ? '' : String(v) })) }, v)), sayiGirdi(MUREKKEP.includes(rakam) ? '' : surum.murekkep, (v) => surumYaz((x) => alanYaz(x, { murekkep: v })), 'Başka mürekkep değeri', 'başka'))),
      oneri && oneri.sonuc !== surum.sonuc && h('div', { class: 'oneri' }, h('p', {}, 'Öneri: ', h('b', {}, SONUC[oneri.sonuc]), ` (${oneri.neden})`), yazabilir() && dugme('Kabul et', () => surumYaz((x) => alanYaz(x, { sonuc: oneri.sonuc })))),
      h('div', { class: 'sonuc-sec', role: 'group', 'aria-label': 'Sonuç' }, Object.entries(SONUC).map(([v, y]) => h('button', { type: 'button', class: v, disabled: kilit(), 'aria-pressed': String(surum.sonuc === v), onclick: () => surumYaz((x) => alanYaz(x, { sonuc: x.sonuc === v ? null : v })) }, y))),
      test.testTipi === 'Kapasitif' && h('div', { class: 'alanlar' }, sayi('Hedef parça', 'hedef'), sayi('Yıkanan parça', 'yikanan')),
      test.testTipi === 'Kapasitif' && Number(surum.hedef) > 0 && surum.yikanan && h('p', { class: 'karisim' }, 'Hedefin ', h('b', {}, `%${Math.round((Number(surum.yikanan) / Number(surum.hedef)) * 100)}`), '’i yıkandı'),
      etiketli('Notlar', notlar), olcum);
  }

  function sonrakiCiz(yeniSurum) {
    const l = surum.sonuc === 'uygun' ? [] : oneriler(test, surum);
    if (!l.length) return null;
    return bolum('Sonraki denemede', 'yildiz', h('ul', { class: 'oneriler' }, l.map((x) => h('li', {}, x))), h('p', { class: 'karisim' }, 'Her denemede tek ayar değiştirin ki neyin işe yaradığı belli olsun.'),
      yazabilir() && surum.id === sonSurum(test).id && h('div', { class: 'eylem' }, dugme([simge('arti'), `V${surum.no + 1} aç`], yeniSurum)));
  }

  /** Önceki sürüme göre ne değişti */
  function farkCiz(l) {
    const once = l[l.findIndex((x) => x.id === surum.id) - 1];
    if (!once) return null;
    const f = degisenler(once, surum);
    const yazi = f.ayar.slice(0, 4).map((x) => `${x.ad} ${x.once} → ${x.sonra}`).join(' · ') + (f.ayar.length > 4 ? ` · ve ${f.ayar.length - 4} ayar daha` : '');
    return h('div', { class: `fark ${f.sayi > 1 && !f.parca ? 'cok' : ''}` }, h('p', {}, h('b', {}, `V${once.no} sürümünden farkı: `), f.parca && `parça değişti${yazi && ' · '}`, yazi || (!f.parca && 'ayarlar aynı')),
      f.sayi > 1 && !f.parca && h('p', {}, `${f.sayi} ayar birden değişmiş; sonuç farkının hangisinden geldiği belli olmaz.`));
  }

  function dosyaCiz() {
    const l = dosyalar(test, surum.id);
    const girdi = (ek) => h('input', { type: 'file', hidden: true, onchange: (e) => { ekle([...e.target.files]); e.target.value = ''; }, ...ek });
    const sec = girdi({ multiple: true, accept: KABUL });
    let asama = '';
    const cek = h('input', { type: 'file', hidden: true, accept: 'image/*', capture: 'environment', 'data-cek': '', onchange: (e) => { ekle([...e.target.files], asama); e.target.value = ''; } });
    const cekDugmesi = (yazi, a) => dugme([simge('kamera'), yazi], () => { asama = a; cek.click(); }, 'cek');
    const SIRA = { '': 'once', once: 'sonra', sonra: '' };
    return bolum('Fotoğraf ve dosyalar', 'kamera',
      yazabilir() && h('div', { class: 'eylem' }, sec, cek, cekDugmesi('Yıkamadan önce', 'once'), cekDugmesi('Yıkamadan sonra', 'sonra'), dugme([simge('arti'), 'Fotoğraf ya da dosya ekle'], () => sec.click()), h('span', { class: 'ipucu' }, 'Sürükleyip bırakabilir ya da yapıştırabilirsiniz')),
      l.length > 0 && h('div', { class: 'fotolar' }, l.map((f) => h('div', { class: 'foto' }, h('a', { href: yol(test, surum, f), title: f.ad || '' }, kucukCiz(id, f), !f.drive && h('i', { title: 'Drive’a gönderilmeyi bekliyor' }, simge('saat'))),
        f.kucuk && h('button', { type: 'button', class: `asama ${f.asama || ''}`, disabled: kilit(), title: 'Önce / sonra etiketini değiştir', onclick: guvenli(() => depo.projeDegistir(id, (t) => { const k = t.fotograflar.find((x) => x.id === f.id); alanYaz(k, { asama: SIRA[k.asama || ''] }); })) }, { once: 'Önce', sonra: 'Sonra' }[f.asama] || 'Etiket')))));
  }

  /* Dosya ekleme */
  async function ekle(liste, asama) {
    if (!surum || !yazabilir() || !liste.length) return;
    const sid = surum.id;
    let eklenen = 0;
    try {
      for (const d of liste) {
        const tur = fotoTuru(d);
        if (!tur) { bildir(`${d.name}: bu dosya türü eklenemez. Fotoğraf, PDF ya da video seçin.`, { hata: true }); continue; }
        if (!d.size || d.size > EN_BUYUK) { bildir(`${d.name}: dosya en çok 100 MB olabilir.`, { hata: true }); continue; }
        bildir(`Ekleniyor… ${eklenen + 1}/${liste.length}`, { sure: 0 });
        const k = tur.tip.startsWith('image/') ? await kucukResim(d) : null;
        const an = simdi();
        await depo.fotoEkle(id, { id: kayitKimligi(an), surumId: sid, ad: d.name, ...tur, boyut: d.size, ...(k && { en: k.en, boy: k.boy, kucuk: true, ...(asama && { asama }) }), olusturma: an }, await d.arrayBuffer(), k && k.veri);
        eklenen += 1;
      }
      if (eklenen) bildir(eklenen === 1 ? 'Dosya eklendi' : `${eklenen} dosya eklendi`);
    } catch (e) { guvenli(() => { throw e; })(); }
  }

  /* Sayfa */
  async function ciz() {
    [test, hepsi] = await Promise.all([depo.proje(id), testler()]);
    bilinen = kimyasallar(hepsi);
    if (s.kapandi) return;
    if (!test) {
      kok.replaceChildren(h('p', { class: 'bos' }, ilkEsitleme() ? 'Test alınıyor…' : 'Bu test bulunamadı ya da silinmiş. ', h('a', { href: '#/yikama' }, 'Testlere dön')));
      return;
    }
    s.baslik = `${test.firma} ${test.model}`;
    const l = surumler(test);
    const istenen = (location.hash.split('/')[3] || '');
    surum = l.find((x) => x.id === istenen) || (surum && l.find((x) => x.id === surum.id)) || sonSurum(test);
    if (yaziliyor()) { bekleyenCizim = true; return; }
    bekleyenCizim = false;
    if (!surum) { // bütün sürümleri silinmiş
      kok.replaceChildren(h('p', { class: 'bos' }, 'Bu testin sürümü kalmadı. ', h('a', { href: '#/yikama' }, 'Testlere dön')));
      return;
    }
    const tip = test.makineTipi;
    const tahmin = makineTahmini(test.model);
    const testiSil = guvenli(async () => {
      if (!await eminMisiniz({ baslik: 'Test silinsin mi?', metin: `${test.firma} ${test.model}, ${l.length} sürümü ve dosyalarıyla silinir.` })) return;
      const isle = (silindi) => depo.projeDegistir(id, (t) => alanYaz(t, { silindi }));
      location.hash = '#/yikama';
      await isle(true);
      bildir('Test silindi', { dugme: 'Geri al', tikla: guvenli(() => isle(false)), sure: 10000 });
    });
    const surumSil = guvenli(async () => {
      const { id: sid, no } = surum;
      if (!await eminMisiniz({ baslik: `V${no} silinsin mi?`, metin: 'Testin öteki sürümleri durur.' })) return;
      location.replace(yol(test));
      surum = null;
      await geriAlinir(`V${no} silindi`, 'surumler', sid);
    });
    const yeniSurum = guvenli(async () => {
      let yeni;
      await depo.projeDegistir(id, (t) => { yeni = surumEkle(t, t.surumler.find((x) => x.id === surum.id)); });
      location.hash = yol(test, yeni);
      bildir(`V${yeni.no} açıldı, ayarlar V${surum.no} sürümünden kopyalandı`);
    });
    const tank = surum.tanklar || [];
    kok.replaceChildren(...[
      h('a', { class: 'geri', href: '#/yikama' }, simge('geri'), 'Testler'),
      h('div', { class: 'sayfa-bas' }, h('div', {}, h('h1', {}, test.firma), h('div', { class: 'etiketler' }, h('span', {}, test.model), h('span', {}, test.makineTipi), h('span', {}, test.testTipi))),
        h('div', { class: 'eylem' },
          yazabilir() && dugme([simge('kalem'), 'Bilgiler'], guvenli(() => testPenceresi({ test }))),
          yazabilir() && dugme([simge('kopya'), 'Kopyala'], guvenli(() => testPenceresi({ kopya: { test, surum } }))),
          dugme([simge('yazdir'), 'PDF rapor'], () => testRaporu(test, surum), 'ana'),
          dugme([simge('tablo'), 'Excel'], guvenli(() => excel([test], `${test.firma} ${test.model}`))),
          yazabilir() && h('button', { type: 'button', class: 'simge-btn', title: 'Testi sil', 'aria-label': 'Testi sil', onclick: testiSil }, simge('sil')))),
      h('nav', { class: 'surumler', 'aria-label': 'Sürümler' }, l.map((x) => h('a', { href: yol(test, x), 'aria-current': x.id === surum.id ? 'page' : 'false', class: x.sonuc || '' }, h('b', {}, `V${x.no}`), h('span', {}, gun(x.tarih)))),
        yazabilir() && dugme([simge('arti'), 'Yeni sürüm'], yeniSurum, 'sade'), l.length > 1 && dugme([simge('tablo'), 'Karşılaştır'], () => karsilastirmaPenceresi(test, surum), 'sade')),
      farkCiz(l), tahmin === 'Konveyör' && tip !== tahmin && yazabilir() && h('div', { class: 'oneri' }, h('p', {}, `${test.model} konveyörlü bir makine, kayıtta makine tipi “${tip}”.`), dugme('Konveyör yap', guvenli(() => depo.projeDegistir(id, (t) => alanYaz(t, { makineTipi: 'Konveyör' }))))),
      h('datalist', { id: 'kimyasallar' }, bilinen.map((k) => h('option', { value: k }))),
      h('div', { class: 'surum-bas' },
        etiketli('Test zamanı', h('input', { class: 'girdi', type: 'datetime-local', value: surum.tarih || '', disabled: kilit(), onchange: (e) => { if (e.target.value) surumYaz((x) => alanYaz(x, { tarih: e.target.value })); } })),
        etiketli('Tank sayısı', secim(String(tank.length), Object.fromEntries(Array.from({ length: Math.max(TANK_EN, tank.length) + 1 }, (_, i) => [i, String(i)]).slice(1)), guvenli(async (v) => {
          const dolu = tank.slice(Number(v)).some((t) => t.kimyasal || t.sicaklik || t.hacim || t.oran || t.sure);
          if (dolu && !await eminMisiniz({ baslik: 'Tanklar silinsin mi?', metin: `Tank ${Number(v) + 1} ve sonrasındaki bilgiler silinir.` })) { ciz(); return; }
          await surumYaz((x) => tankSayisiYaz(x, Number(v)));
        }))),
        yazabilir() && l.length > 1 && dugme([simge('sil'), `V${surum.no} sürümünü sil`], surumSil, 'sade tehlike sagda')),
      h('div', { class: 'iki' },
        h('div', {}, parcaCiz(), benzerCiz(), bolum('Tanklar', 'damla', ...tank.map(tankCiz)),
          bolum('Makine ve kurutma', 'saat', h('div', { class: 'alanlar' },
            ...(tip === 'Kabin' ? [sayi('Sepet frekansı (Hz)', 'sepetHz'), sayi('Sepet devri (dev/dk)', 'sepetDevir'), sayi('Püskürtme (bar)', 'basinc')]
              : tip === 'Konveyör' ? [sayi('Bant frekansı (Hz)', 'tamburHz'), sayi('Bant hızı (m/dk)', 'bantHiz'), dolu(surum.tamburDevir) && sayi('Devir (dev/dk)', 'tamburDevir'), sayi('Yükleme (kg/saat)', 'kgSaat')]
                : [sayi('İnvertör frekansı (Hz)', 'tamburHz'), sayi('Tambur devri (dev/dk)', 'tamburDevir'), sayi('Vibrasyon (s)', 'vibrasyon'), sayi('Yükleme (kg/saat)', 'kgSaat')]),
            sayi('Kurutma (°C)', 'kurutmaSicaklik'), sayi('Kurutma süresi (dk)', 'kurutmaSure'),
            etiketli('Kurutma tipi', secim(surum.kurutmaTipi || 'normal', { normal: 'Normal', vakum: 'Vakum', hava: 'Hava üflemeli' }, (v) => surumYaz((x) => alanYaz(x, { kurutmaTipi: v }))))))),
        h('div', {}, sonucCiz(), sonrakiCiz(yeniSurum), dosyaCiz())),
      h('nav', { class: 'atla', 'aria-label': 'Bölümler' }, [['Parça', 'pano'], ['Tanklar', 'damla'], ['Sonuç', 'karar'], ['Fotoğraf', 'kamera']].map(([y, im]) => h('button', { type: 'button', onclick: () => [...kok.querySelectorAll('.bolum h2')].find((x) => x.textContent.startsWith(y)).closest('.bolum').scrollIntoView({ behavior: 'smooth' }) }, simge(im), y)))].filter(Boolean));
    await altYol();
  }

  /** Adresin sonu: sürüm ve açık fotoğraf */
  async function altYol() {
    if (!test) return;
    const [, , , sid, f, fid] = location.hash.split('/');
    if (sid && (!surum || surum.id !== sid) && surumler(test).some((x) => x.id === sid)) { if (document.activeElement) document.activeElement.blur(); await ciz(); return; }
    const l = surum ? dosyalar(test, surum.id) : [];
    const foto = f === 'f' && l.find((x) => x.id === fid);
    if (!foto) { if (bakici) bakici.gizle(); return; }
    bakilan = { test, surum, geriAlinir };
    bakici ||= bakiciKur(document.getElementById('bakici'), {
      kucukAdres: (x) => kucukAdres(bakilan.test.id, x), orijinal: (x, ilerleme) => depo.orijinal(bakilan.test.id, x, ilerleme),
      kapat: () => location.replace(yol(bakilan.test, bakilan.surum)), git: (x) => location.replace(yol(bakilan.test, bakilan.surum, x)), yazabilir,
      indir: guvenli(async (x) => { const v = await depo.orijinal(bakilan.test.id, x); if (v) indir(v, x.ad || `${x.id}.${x.uzanti}`, x.tip); else bildir('Dosya, eklendiği cihazdan henüz gönderilmedi.'); }),
      sil: guvenli(async (x) => {
        if (!await eminMisiniz({ baslik: 'Dosya silinsin mi?', metin: 'Orijinali Google Drive’da durur.' })) return;
        location.replace(yol(bakilan.test, bakilan.surum));
        await bakilan.geriAlinir('Dosya silindi', 'fotograflar', x.id);
      })
    });
    bakici.goster(foto, l);
  }
  s.kapat = () => { s.kapandi = true; kok.removeEventListener('focusout', odakCikti); if (bakici) bakici.gizle(); };
  return s;
}
