/* Hava Bıçağı: liste ve hesap sayfası. Sonuç yazarken değişir, kutudan çıkınca kaydedilir. Hesap js/havahesap.js'tedir. */

import { boyla, h, kisaGun, simge } from './arac.js';
import { bildir, depo, guvenli, ilkEsitleme, yazabilir } from './baglam.js';
import { alanYaz, sade } from './cekirdek.js';
import { AGIZ, alanAdi, ALANLAR, BLOWER_TIPI, DIRSEK, girilenler, havaKopyasi, havaTablosu, hesapla, KATALOG, KATALOG_ADRES, katalogAlanlari, MALZEME, NOKTA, ornekDoldur, uyar, yaziOku, yeniHava } from './havahesap.js';
import { eminMisiniz, pencere } from './pencere.js';
import { xlsxParcalari_ } from './tablo.js';
import { zipYaz } from './zip.js';

const yol = (k) => `#/hava/${k.id}`;
const dugme = (ic, onclick, sinif = '') => h('button', { type: 'button', class: `btn ${sinif}`, onclick }, ic);
const hesaplar = async () => (await depo.projeler()).filter((k) => k.uygulama === 'hava');
const sayi = (n, b = 0) => n.toLocaleString('tr-TR', { minimumFractionDigits: b, maximumFractionDigits: b });
/** Büyük sayı tam, küçük sayı ondalıklı okunur */
const oku3 = (n) => sayi(n, Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 1 ? 1 : 2);
const adlar = (liste) => Object.fromEntries(Object.entries(liste).map(([k, v]) => [k, v.ad]));

const NS = 'http://www.w3.org/2000/svg';
function s(etiket, ozellik = {}, ...cocuk) {
  const e = document.createElementNS(NS, etiket);
  for (const [ad, deger] of Object.entries(ozellik)) if (deger !== null && deger !== undefined) e.setAttribute(ad, deger);
  e.append(...cocuk.flat(2).filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}

function excel(kayitlar, ad) {
  const veri = zipYaz(xlsxParcalari_(havaTablosu(kayitlar)));
  const a = h('a', { href: URL.createObjectURL(new Blob([veri], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), download: `${ad}.xlsx`.replace(/[\\/:*?"<>|]+/g, ' ') });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function bilgiPenceresi({ kayit, kopya } = {}) {
  const asil = kayit || kopya || {};
  const firmalar = [...new Set((await depo.projeler()).map((k) => k.firma).filter(Boolean))];
  const metin = (ad, etiket, ek) => h('label', { class: 'alan' }, h('span', {}, etiket), h('input', { class: 'girdi', name: ad, value: asil[ad] || '', required: true, maxLength: 80, autocomplete: 'off', ...ek }));
  const d = pencere(h('form', { class: 'pencere', onsubmit: guvenli(async (e) => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.target)].map(([a, x]) => [a, x.trim()]));
    if (!v.firma || !v.model) return;
    if (kayit) await depo.projeDegistir(kayit.id, (k) => alanYaz(k, v));
    else {
      const yeni = kopya ? havaKopyasi(kopya, v) : yeniHava(v);
      await depo.projeEkle(yeni);
      location.hash = yol(yeni);
    }
    d.close();
  }) }, h('h2', {}, kayit ? 'Hesap bilgileri' : kopya ? 'Yeni hesap olarak kopyala' : 'Yeni hesap'),
  metin('firma', 'Firma', { autofocus: !kayit, list: 'hv-firmalar' }), h('datalist', { id: 'hv-firmalar' }, firmalar.map((f) => h('option', { value: f }))),
  metin('model', 'Proje ya da makine', { placeholder: 'KBN 1B kurutma, üst bıçak…' }),
  h('div', { class: 'pencere-alt' }, dugme('Vazgeç', () => d.close()), h('button', { class: 'btn ana' }, kayit ? 'Kaydet' : 'Hesabı aç'))));
}

/* ── Liste ── */

const suzgec = { sorgu: '' };

export function listeSayfasi(kok) {
  const izgara = h('div', { class: 'kartlar' });
  const adet = h('p');
  let hepsi = [];
  const kart = ({ k, r }) => h('a', { class: 'kart', href: yol(k) },
    h('div', { class: 'kart-ust' }, h('div', {}, h('strong', {}, k.firma), h('span', {}, k.model)),
      r.durum === 'tamam' && h('div', { class: 'hv-kart-hiz' }, h('b', {}, sayi(r.hiz)), h('span', {}, 'm/s'))),
    h('div', { class: 'etiketler' }, h('span', {}, k.kip === 'hedef' ? 'Hız isteniyor' : k.blowerAdi || 'Blower belli'), k.agizBoy && k.agizAcik && h('span', {}, `Ağız ${k.agizBoy.replace('.', ',')} × ${k.agizAcik.replace('.', ',')} mm`)),
    h('div', { class: 'kart-alt' }, r.durum === 'tamam' ? h('span', {}, `Parçada ${sayi(r.parcaHiz)} m/s · ${sayi(r.debi)} m³/h`) : h('span', { class: `rozet${r.durum === 'yok' ? ' degil' : ''}` }, r.durum === 'yok' ? 'Çalışma noktası yok' : 'Bilgi eksik'), h('time', {}, kisaGun(k.olusturma))));
  const suz = () => {
    const l = hepsi.filter(({ k }) => uyar(k, suzgec.sorgu, sade));
    adet.textContent = hepsi.length ? `${hepsi.length} hesap` : '';
    izgara.replaceChildren(...(l.length ? l.map(kart) : [h('p', { class: 'bos' }, hepsi.length ? 'Aramaya uyan hesap yok.' : ilkEsitleme() ? 'Hesaplar alınıyor…' : 'Henüz hesap yok. İlk hesabı “Yeni hesap” ile açın.')]));
  };
  kok.replaceChildren(
    h('div', { class: 'sayfa-bas' }, h('div', {}, h('h1', {}, 'Hava Bıçağı'), adet),
      h('div', { class: 'eylem' }, dugme([simge('tablo'), 'Excel'], guvenli(() => excel(hepsi.map((x) => x.k), 'Hava bıçağı hesapları'))), yazabilir() && dugme([simge('arti'), 'Yeni hesap'], guvenli(() => bilgiPenceresi()), 'ana'))),
    h('div', { class: 'suz' }, h('label', { class: 'ara' }, simge('ara'), h('input', { class: 'girdi', type: 'search', placeholder: 'Firma, proje, blower ya da not ara', 'aria-label': 'Ara', value: suzgec.sorgu, oninput: (e) => { suzgec.sorgu = e.target.value; suz(); } }))),
    izgara);
  return {
    baslik: 'Hava Bıçağı',
    async ciz() { hepsi = (await hesaplar()).sort((a, b) => b.olusturma.localeCompare(a.olusturma)).map((k) => ({ k, r: hesapla(k) })); suz(); }
  };
}

/* ── Hesap sayfası ── */

export function kayitSayfasi(kok, id) {
  let kayit = null;
  let form = {}; // ekrandaki değerler: yazılıp henüz kaydedilmemiş olanlar dahil
  let bilinen = null; // ekranın dayandığı kayıt
  let yazilan = 0;
  let bekleyenCizim = false;
  let istek = 0;
  const acik = { yontem: false, tablo: false };
  const formKutu = h('div');
  const sonucKutu = h('div');
  const serit = h('button', { type: 'button', class: 'hv-serit', onclick: () => sonucKutu.scrollIntoView({ behavior: 'smooth', block: 'start' }) });
  const p = { baslik: 'Hava Bıçağı', ciz, kapandi: false };

  const yaziliyor = () => { const a = document.activeElement; return kok.contains(a) && a.matches('input:not([type=radio]), textarea'); };
  const odakCikti = () => setTimeout(() => { if (bekleyenCizim && !p.kapandi && !yaziliyor()) ciz(); }, 150); // tıklanan düğme altından kaymasın
  kok.addEventListener('focusout', odakCikti);
  const izle = new ResizeObserver(() => cizimler.forEach((f) => f()));
  let cizimler = [];
  p.kapat = () => { p.kapandi = true; kok.removeEventListener('focusout', odakCikti); izle.disconnect(); cancelAnimationFrame(istek); };

  const ozu = (k) => JSON.stringify([k.firma, k.model, yazabilir(), Object.entries(girilenler(k)).filter(([, v]) => v !== '' && v !== null && v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))]);

  const yaz = guvenli(async (yama) => {
    Object.assign(form, yama);
    sonucIste();
    yazilan += 1;
    try { await depo.projeDegistir(id, (k) => alanYaz(k, yama)); } finally { yazilan -= 1; if (!yazilan && !p.kapandi) await ciz(); }
  });
  /** Hangi alanların görüneceğini değiştiren seçim */
  const yapiYaz = (yama) => { Object.assign(form, yama); formCiz(); return yaz(yama); };

  const sonucIste = () => { cancelAnimationFrame(istek); istek = requestAnimationFrame(sonucCiz); };

  /* Form parçaları */
  const kilit = () => !yazabilir();
  const bolum = (ad, im, ...ic) => h('section', { class: 'bolum' }, h('h2', {}, simge(im), ad), ...ic);
  const etiketli = (yazi, girdi, sinif = '') => h('label', { class: `alan ${sinif}` }, h('span', {}, yazi), girdi);
  const goster = (v) => String(v ?? '').replace('.', ',');
  function girdi(ad, yazi, ek = {}) {
    const [, , , , vars] = ALANLAR[ad];
    return h('input', { class: 'girdi', type: 'text', inputmode: 'decimal', autocomplete: 'off', maxLength: 12, 'data-alan': ad, value: goster(form[ad]), placeholder: vars === null ? '' : goster(vars), disabled: kilit(), 'aria-label': yazi,
      oninput: (e) => {
        const v = yaziOku(e.target.value);
        e.target.setAttribute('aria-invalid', String(v === null));
        form[ad] = v === null ? e.target.value : v;
        sonucIste();
      },
      onchange: (e) => {
        const v = yaziOku(e.target.value);
        e.target.setAttribute('aria-invalid', 'false');
        if (v === null) { bildir('Buraya sayı yazın.', { hata: true }); form[ad] = kayit[ad] ?? ''; e.target.value = goster(form[ad]); sonucIste(); return; }
        e.target.value = goster(v);
        const nokta = /^[qp]\d$/.test(ad) && form.katalog;
        yaz({ [ad]: v, ...(nokta && { katalog: '' }) });
        if (nokta) formKutu.querySelector('[data-alan=katalog]').value = '';
      }, ...ek });
  }
  const alan = (ad, yazi, ek) => { const y = yazi || (ALANLAR[ad][1] && ALANLAR[ad][1] !== 'adet' ? `${ALANLAR[ad][0]} (${ALANLAR[ad][1]})` : ALANLAR[ad][0]); return etiketli(y, girdi(ad, y, ek)); };
  const secim = (ad, liste, degisti = (v) => yaz({ [ad]: v }), deger = form[ad]) => {
    const e = h('select', { class: 'girdi', 'data-alan': ad, disabled: kilit(), onchange: () => degisti(e.value) }, Object.entries(liste).map(([v, y]) => h('option', { value: v }, y)));
    e.value = deger ?? Object.keys(liste)[0];
    return e;
  };
  const dugmeler = (ad, liste, yazi, deger) => h('div', { class: 'secim', role: 'radiogroup', 'aria-label': yazi }, Object.entries(liste).map(([v, y]) => h('label', {}, h('input', { type: 'radio', name: `hv-${ad}`, 'data-alan': `${ad}-${v}`, checked: v === deger, disabled: kilit(), onchange: () => yapiYaz({ [ad]: v }) }), h('span', {}, y))));

  const katalogSec = guvenli(async (v) => {
    if (!v) { yaz({ katalog: '' }); return; }
    if (!form.katalog && [form.maxDebi, form.maxBasinc, form.q1, form.p1].some(Boolean) && !await eminMisiniz({ baslik: 'Blower bilgileri değişsin mi?', metin: 'Yazdığınız eğri noktalarının yerine katalogdakiler gelir.', sil: 'Değiştir', im: 'tablo' })) { formCiz(); return; }
    await yapiYaz(katalogAlanlari(v));
  });

  function blowerBolumu() {
    const hedef = form.kip === 'hedef';
    const tip = Object.hasOwn(BLOWER_TIPI, form.blowerTipi || '') ? form.blowerTipi : 'yankanal';
    const verim = alan('verim', null, { placeholder: String(BLOWER_TIPI[tip].verim) });
    const katalog = KATALOG[form.katalog];
    return bolum('Blower', 'hava',
      dugmeler('kip', { blower: 'Blowerım belli', hedef: 'Hız istiyorum' }, 'Hesap yönü', hedef ? 'hedef' : 'blower'),
      hedef ? h('div', { class: 'alanlar' }, alan('hedefHiz'), etiketli('Hız nerede?', secim('hedefYer', { agiz: 'Ağızdan çıkışta', parca: 'Parçada' })), etiketli('Blower tipi', secim('blowerTipi', adlar(BLOWER_TIPI), (v) => yapiYaz({ blowerTipi: v }))), verim)
        : [h('div', { class: 'alanlar hv-iki' },
          etiketli('Katalogdan seç', secim('katalog', { '': 'Elle gireceğim', ...adlar(KATALOG) }, katalogSec)),
          etiketli('Blower modeli', h('input', { class: 'girdi', 'data-alan': 'blowerAdi', value: form.blowerAdi || '', maxLength: 80, autocomplete: 'off', disabled: kilit(), onchange: (e) => yaz({ blowerAdi: e.target.value.trim() }) })),
          etiketli('Blower tipi', secim('blowerTipi', adlar(BLOWER_TIPI), (v) => yapiYaz({ blowerTipi: v }))),
          etiketli('Debi birimi', secim('debiEsas', { emis: 'm³/h, emiş koşulunda', normal: 'Nm³/h (0 °C, 1013 mbar)' }))),
        katalog && h('p', { class: 'karisim' }, `50 Hz, ${sayi(katalog.kw, 1)} kW motor, tolerans ±%10. `, h('a', { href: `${KATALOG_ADRES}#page=${katalog.sayfa}`, target: '_blank', rel: 'noopener' }, `Elektror kataloğu, s. ${katalog.sayfa}`)),
        dugmeler('egriTipi', { basit: 'En büyük debi ve basınç', nokta: 'Eğriden noktalar' }, 'Blower eğrisi', form.egriTipi === 'nokta' ? 'nokta' : 'basit'),
        form.egriTipi === 'nokta'
          ? h('div', { class: 'hv-noktalar' }, h('span', {}), h('span', {}, 'Debi (m³/h)'), h('span', {}, 'Basınç (mbar)'), Array.from({ length: NOKTA }).flatMap((_, i) => [h('span', { class: 'no' }, i + 1), girdi(`q${i + 1}`, `${i + 1}. nokta debisi`), girdi(`p${i + 1}`, `${i + 1}. nokta basıncı`)]))
          : h('div', { class: 'alanlar' }, alan('maxDebi'), alan('maxBasinc')),
        h('div', { class: 'alanlar' }, alan('hz'), alan('hzKatalog'), verim, alan('motorGucu'))]);
  }

  function formCiz() {
    const odak = formKutu.contains(document.activeElement) ? document.activeElement.dataset.alan : null;
    const notlar = h('textarea', { class: 'girdi', rows: 2, maxLength: 5000, 'data-alan': 'notlar', disabled: kilit(), placeholder: 'Ölçülen hız, denenen ayar, parça…', oninput: (e) => boyla(e.target), onchange: (e) => yaz({ notlar: e.target.value.trim() }) });
    notlar.value = form.notlar || '';
    formKutu.replaceChildren(
      blowerBolumu(),
      bolum('Boru', 'ileri',
        h('div', { class: 'alanlar' }, alan('boruCap'), alan('boruBoy'), alan('dirsek90'), etiketli('Boru cinsi', secim('malzeme', adlar(MALZEME)), 'hv-uzun'), alan('dirsek45'), etiketli('Dirsek tipi', secim('dirsekTipi', adlar(DIRSEK)), 'hv-uzun'), alan('ekK', 'Vana, ek parça (K)'), alan('filtre', 'Emiş filtresi (mbar)'), alan('ekKayip')),
        h('p', { class: 'karisim' }, 'K: küresel vana 0,05 · sürgülü vana 0,15 · çekvalf 2. Diğer kayba susturucu ve çıkış filtresini mbar olarak yazın.')),
      bolum('Hava bıçağı', 'damla',
        h('div', { class: 'alanlar' }, alan('agizBoy'), alan('agizAcik'), alan('mesafe'), etiketli('Ağız biçimi', secim('agizTipi', adlar(AGIZ), (v) => yapiYaz({ agizTipi: v })), 'hv-uzun'), alan('bicakSayisi'), form.agizTipi === 'ozel' && alan('cd')),
        h('p', { class: 'karisim' }, 'Ağız genişliği tek bıçağındır. Cd, ağzın geçirdiği havanın ideale oranıdır; imalatçının verdiği değer varsa “Kendi katsayım”ı seçin.'),
        h('h3', { class: 'hv-alt' }, 'Bıçağa giden kollar'),
        h('div', { class: 'alanlar' }, alan('girisSayisi'), alan('kolCap', null, { placeholder: 'boru çapı' }), alan('kolBoy', 'Her kolun boyu (m)'), alan('kolDirsek'), etiketli('Kol cinsi', secim('kolMalzeme', { '': 'Boruyla aynı', ...adlar(MALZEME) }), 'hv-uzun'))),
      bolum('Ortam ve notlar', 'not',
        h('div', { class: 'alanlar' }, alan('sicaklikOrtam', 'Emiş havası (°C)'), alan('rakim'), alan('girisK')),
        etiketli('Notlar', notlar)));
    if (odak) { const e = formKutu.querySelector(`[data-alan="${odak}"]`); if (e) e.focus({ preventScroll: true }); }
    requestAnimationFrame(() => boyla(notlar));
  }

  /* Sonuç */
  function sonucCiz() {
    if (p.kapandi || !kayit) return;
    const r = hesapla(form);
    const cizim = [];
    const yer = (sinif, ciz_) => { const e = h('div', { class: sinif }); let en = 0; cizim.push(() => { const w = Math.floor(e.clientWidth); if (w > 60 && w !== en) { en = w; e.replaceChildren(ciz_(w)); } }); return e; };
    const ic = [];
    if (r.durum === 'eksik') {
      ic.push(h('section', { class: 'bolum hv-bos' }, h('h2', {}, simge('hava'), 'Sonuç için gerekenler'),
        h('ul', { class: 'hv-eksik' }, r.hatali.map((x) => h('li', {}, h('span', { class: 'rozet degil' }, 'Düzeltin'), x)), r.eksik.map((a) => h('li', {}, h('span', { class: 'rozet kismen' }, 'Eksik'), alanAdi(a)))),
        yazabilir() && r.eksik.length > 0 && h('div', { class: 'eylem' }, dugme('Boşları örnek değerlerle doldur', guvenli(async () => { const yama = {}; const k = { ...form }; ornekDoldur(k); for (const [a, v] of Object.entries(k)) if (a !== 'an' && v !== form[a]) yama[a] = v; await yapiYaz(yama); })))));
      serit.replaceChildren(h('span', {}, r.hatali.length ? r.hatali[0] : `Eksik: ${r.eksik.map(alanAdi).join(', ')}`));
    } else if (r.durum === 'yok') {
      ic.push(h('section', { class: 'bolum' }, h('h2', {}, simge('hava'), 'Sonuç yok'), h('div', { class: 'hv-uyari', role: 'status' }, h('span', { class: 'rozet degil' }, 'Hata'), h('p', {}, r.ileti))));
      if (r.grafik && r.grafik.blower) ic.push(grafikBolumu(r, yer));
      serit.replaceChildren(h('span', {}, 'Çalışma noktası yok. Nedenini görün'));
    } else {
      const hedef = r.g.kip === 'hedef';
      const kutu = (ad, deger, birim) => h('div', {}, h('dt', {}, ad), h('dd', {}, deger, h('small', {}, ` ${birim}`)));
      ic.push(h('section', { class: 'hv-ana', 'aria-live': 'polite' },
        hedef ? h('div', { class: 'hv-buyuk' }, h('span', {}, 'Gereken blower'), h('p', {}, h('b', {}, oku3(r.basinc)), ' mbar'), h('span', {}, `${sayi(r.debi)} m³/h emiş debisinde, yaklaşık ${sayi(r.guc, 1)} kW mil gücü`))
          : h('div', { class: 'hv-buyuk' }, h('span', {}, 'Ağızdan çıkan havanın hızı'), h('p', {}, h('b', {}, oku3(r.hiz)), ' m/s'), h('span', {}, `${sayi(r.hiz * 3.6)} km/h`)),
        h('div', { class: 'hv-yan' }, hedef && h('div', {}, h('span', {}, 'Ağızdan çıkışta'), h('b', {}, `${oku3(r.hiz)} m/s`)), h('div', {}, h('span', {}, `Parçada (${sayi(r.g.mesafe)} mm)`), h('b', {}, `${oku3(r.parcaHiz)} m/s`)), !hedef && h('div', {}, h('span', {}, 'Parçaya itme kuvveti'), h('b', {}, `${oku3(r.kuvvet)} N`)))));
      ic.push(h('section', { class: 'bolum' }, yer('hv-cizim', (w) => sema(r, w)),
        h('dl', { class: 'hv-kutular' },
          kutu('Debi, emişte', sayi(r.debi), 'm³/h'), kutu('Debi, normal', sayi(r.debiNormal), 'Nm³/h'), kutu('Blower basıncı', oku3(r.basinc), 'mbar'), kutu('Bıçak içi basınç', oku3(r.bicakBasinc), 'mbar'),
          kutu('Boruda hız', oku3(r.boruHiz), 'm/s'), r.g.bicakSayisi * r.g.girisSayisi > 1 || r.g.kolCap ? kutu('Kolda hız', oku3(r.kolHiz), 'm/s') : null, kutu('Mil gücü', oku3(r.guc), 'kW'), kutu('Blower çıkış havası', sayi(r.sicaklik), '°C'), kutu('Ağız kesiti ortalaması', oku3(r.ortalamaHiz), 'm/s'), hedef ? kutu('İtme kuvveti', oku3(r.kuvvet), 'N') : null, kutu('Metre başına kuvvet', oku3(r.kuvvetMetre), 'N/m'))));
      ic.push(h('section', { class: 'bolum' }, h('h2', {}, simge('karar'), 'Denetim'), h('div', { class: 'hv-uyarilar' }, r.uyarilar.map((u) => h('div', { class: 'hv-uyari' }, h('span', { class: `rozet${{ hata: ' degil', uyari: ' kismen', bilgi: '' }[u.tur]}` }, { hata: 'Hata', uyari: 'Uyarı', bilgi: 'Bilgi' }[u.tur]), h('p', {}, u.metin))))));
      if (r.grafik) ic.push(grafikBolumu(r, yer));
      ic.push(kayipBolumu(r), oneriBolumu(r, hedef));
      serit.replaceChildren(...(hedef ? [h('span', {}, 'Gereken ', h('b', {}, `${oku3(r.basinc)} mbar`)), h('span', {}, h('b', {}, `${sayi(r.debi)} m³/h`))] : [h('span', {}, 'Çıkış ', h('b', {}, `${oku3(r.hiz)} m/s`)), h('span', {}, 'Parçada ', h('b', {}, `${oku3(r.parcaHiz)} m/s`))]));
    }
    ic.push(yontemBolumu());
    sonucKutu.replaceChildren(...ic);
    cizimler = cizim;
    cizimler.forEach((f) => f());
  }

  function kayipBolumu(r) {
    const enB = Math.max(...r.kayiplar.map((x) => x.mbar));
    return h('section', { class: 'bolum' }, h('h2', {}, simge('liste'), 'Basınç nereye gidiyor?'),
      h('div', { class: 'hv-kayiplar' }, r.kayiplar.map((x) => {
        const cubuk = h('i', { class: x.kimlik === 'agiz' ? 'yarar' : '' });
        cubuk.style.width = `${Math.max(1, x.mbar / enB * 100)}%`;
        return h('div', {}, h('span', {}, x.ad), h('b', {}, `${oku3(x.mbar)} mbar`), h('small', {}, `%${sayi(x.mbar / r.basinc * 100, 1)}`), h('div', { class: 'hv-cubuk' }, cubuk));
      })), h('p', { class: 'karisim' }, 'Toplam ', h('b', {}, `${oku3(r.basinc)} mbar`), ', blowerın bastığı basınca eşittir.'));
  }

  function oneriBolumu(r, hedef) {
    const fark = (yeni, eski, birim) => [`${oku3(yeni)} ${birim}`, h('small', {}, (() => { const y = (yeni / eski - 1) * 100; return Math.abs(y) < 0.5 ? 'aynı' : `${y > 0 ? '+' : '−'}%${sayi(Math.abs(y))}`; })())];
    return h('section', { class: 'bolum' }, h('h2', {}, simge('deney'), 'Tek bir şey değişse?'),
      h('table', { class: 'hv-tablo' }, h('thead', {}, h('tr', {}, h('th', {}, 'Değişiklik'), h('th', {}, hedef ? 'Basınç' : 'Çıkışta'), h('th', {}, hedef ? 'Mil gücü' : 'Parçada'))),
        h('tbody', {}, r.oneriler.map((o) => h('tr', {}, h('td', {}, o.ad), h('td', {}, hedef ? fark(o.basinc, r.basinc, 'mbar') : fark(o.hiz, r.hiz, 'm/s')), h('td', {}, hedef ? fark(o.guc, r.guc, 'kW') : fark(o.parcaHiz, r.parcaHiz, 'm/s')))))));
  }

  function yontemBolumu() {
    return h('details', { class: 'bolum hv-yontem', open: acik.yontem, ontoggle: (e) => { acik.yontem = e.target.open; } }, h('summary', {}, 'Hesap nasıl yapılıyor?'),
      h('ul', {}, ['Blower eğrisi ile sistemin istediği basınç nerede kesişiyorsa hava orada akar. Kütle debisi blowerdan ağza kadar aynıdır.',
        'Boru sürtünmesi Colebrook-White, dirsek ve vana K katsayıları Engineering ToolBox çizelgelerinden.',
        'Ağızda sıkıştırılabilir (izentropik) akış ve ses hızı sınırı hesaba katılır. Çıkış hızı ideal hızın %98’idir.',
        'Parçadaki hız, düz jetin yavaşlama yasasından: Gutmark ve Wygnanski, 1976. Ağızdan yaklaşık 5 ağız açıklığı kadar uzağa dek hız düşmez.',
        'Blower havayı ısıtır, sıcaklık verimden bulunur. Boruda soğuma yok sayılır.',
        'Verim boş bırakılırsa yan kanallıda %40, santrifüjde %65 alınır. Güç ve sıcaklık bu yüzden yaklaşıktır.',
        'Katalog eğrileri ±%10 toleranslıdır. Kesin karar için ağızda pitot tüpüyle ölçün, sonucu nota yazın.'].map((x) => h('li', {}, x))));
  }

  /* Şema: blower → boru → bıçak → jet → parça */
  function sema(r, W) {
    const { g } = r;
    const y = (x, yy, metin, ek = {}) => s('text', { x, y: yy, ...ek }, metin);
    const xa = Math.max(126, W * 0.3);
    const xb = W - 10;
    const orta = (xa + xb) / 2;
    const n = Math.min(4, g.girisSayisi);
    const kalin = Math.max(8, Math.min(18, g.boruCap / 8));
    const inisler = Array.from({ length: n }, (_, i) => xa + (xb - xa) * (i + 0.5) / n);
    const boru = `M58 64H${inisler.at(-1)}${inisler.map((x) => `M${x} 64V112`).join('')}`;
    const yolKaybi = r.basinc - r.bicakBasinc;
    const oklar = Math.max(5, Math.round((xb - xa) / 34));
    return s('svg', { class: 'hv-sema', width: W, height: 262, viewBox: `0 0 ${W} 262`, role: 'img', 'aria-label': `Blower ${sayi(r.debi)} m³/h ve ${oku3(r.basinc)} mbar basıyor. Boruda ${oku3(r.boruHiz)} m/s. Bıçak içi ${oku3(r.bicakBasinc)} mbar. Ağızdan ${oku3(r.hiz)} m/s, parçada ${oku3(r.parcaHiz)} m/s.` },
      s('path', { d: boru, class: 'hv-boru', 'stroke-width': kalin }), s('path', { d: boru, class: 'hv-akis' }),
      s('circle', { cx: 36, cy: 64, r: 25, class: 'hv-govde' }), s('path', { d: 'M36 64c-2-9 3-15 9-16M36 64c8-4 15-1 18 5M36 64c7 6 7 13 3 18M36 64c0 9-6 13-12 13M36 64c-8 3-14-1-16-7', class: 'hv-kanat' }), s('circle', { cx: 36, cy: 64, r: 4, class: 'hv-gobek' }),
      y(12, 110, 'Blower', { class: 'kalin' }), y(12, 127, `${sayi(r.debi)} m³/h`), y(12, 144, `${oku3(r.basinc)} mbar`), y(12, 161, `${oku3(r.guc)} kW`),
      y(72, 24, `Boru Ø${sayi(g.boruCap)}, ${oku3(r.boruHiz)} m/s`, { class: 'kalin' }), y(72, 41, `yolda ${oku3(yolKaybi)} mbar kayıp`),
      s('path', { d: `M${xa} 140L${xa - 3} 226H${xb + 3}L${xb} 140z`, class: 'hv-jet' }),
      Array.from({ length: oklar }, (_, i) => { const x = xa + (xb - xa) * (i + 0.5) / oklar; return s('path', { d: `M${x} 144V218m-4-6l4 6 4-6`, class: 'hv-ok' }); }),
      s('path', { d: `M${xa + 5} 110H${xb - 5}q5 0 5 5v10L${xb - 6} 139H${xa + 6}L${xa} 125v-10q0-5 5-5z`, class: 'hv-govde' }),
      y(orta, 129, `${g.bicakSayisi > 1 ? `${g.bicakSayisi} bıçak, ` : ''}${oku3(r.bicakBasinc)} mbar`, { class: 'beyaz', 'text-anchor': 'middle' }),
      y(orta, 170, `${oku3(r.hiz)} m/s`, { class: 'iri', 'text-anchor': 'middle' }), y(orta, 211, `parçada ${oku3(r.parcaHiz)} m/s`, { class: 'kalin hale', 'text-anchor': 'middle' }),
      s('path', { d: `M${xa - 14} 140V226m-4-80l4-6 4 6m-8 74l4 6 4-6`, class: 'hv-olcu' }), y(xa - 24, 188, `${sayi(g.mesafe)} mm`, { 'text-anchor': 'end' }),
      s('rect', { x: xa - 6, y: 227, width: xb - xa + 12, height: 9, rx: 2, class: 'hv-parca' }), y(orta, 254, `Parça · ağız ${sayi(g.agizBoy)} × ${sayi(g.agizAcik, g.agizAcik % 1 ? 2 : 0)} mm`, { 'text-anchor': 'middle' }));
  }

  /* Grafik */
  function grafikBolumu(r, yer) {
    const v = r.grafik;
    const bicim = h('p', { class: 'hv-okuma' });
    const bas = v.cal ? `Çalışma noktası: ${sayi(v.cal.q)} m³/h, ${oku3(v.cal.p)} mbar` : 'Eğriler kesişmiyor';
    bicim.textContent = bas;
    const deger = (l, q) => { if (!l || q < l[0][0] || q > l.at(-1)[0]) return null; const i = Math.max(1, l.findIndex((n) => n[0] >= q)); const [a, b] = [l[i - 1], l[i]]; return a[1] + (b[1] - a[1]) * (q - a[0]) / (b[0] - a[0] || 1); };
    const satir = (q) => { const [b, t] = [deger(v.blower, q), deger(v.sistem, q)]; return [q, b, t]; };
    const son = v.sistem.at(-1)[0];
    const anahtar = (sinif, yazi) => h('span', {}, s('svg', { width: 26, height: 12, class: 'hv-anahtar', 'aria-hidden': 'true' }, sinif === 'nokta' ? s('circle', { cx: 13, cy: 6, r: 5, class: 'hv-nokta' }) : s('path', { d: 'M1 6H25', class: sinif })), yazi);
    return h('section', { class: 'bolum' }, h('h2', {}, simge('tablo'), v.blower ? 'Blower ve sistem eğrisi' : 'Sistem eğrisi'),
      h('div', { class: 'hv-anahtarlar' }, v.blower && anahtar('hv-e-blower', 'Blowerın verdiği'), anahtar('hv-e-sistem', 'Sistemin istediği'), v.cal && anahtar('nokta', 'Çalışma noktası')),
      yer('hv-cizim', (W) => grafik(v, W, (q) => { if (q === null) { bicim.textContent = bas; return; } const [, b, t] = satir(q); bicim.textContent = `${sayi(q)} m³/h: ${b === null ? '' : `blower ${oku3(b)} mbar, `}sistem ${oku3(t)} mbar`; })), bicim,
      h('details', { open: acik.tablo, ontoggle: (e) => { acik.tablo = e.target.open; } }, h('summary', {}, 'Tablo olarak'), h('table', { class: 'hv-tablo' }, h('thead', {}, h('tr', {}, h('th', {}, 'Debi (m³/h)'), v.blower && h('th', {}, 'Blower (mbar)'), h('th', {}, 'Sistem (mbar)'))),
        h('tbody', {}, Array.from({ length: 9 }, (_, i) => satir(son * i / 8)).map(([q, b, t]) => h('tr', {}, h('td', {}, sayi(q)), v.blower && h('td', {}, b === null ? '–' : oku3(b)), h('td', {}, oku3(t))))))));
  }
  function grafik(v, W, oku_) {
    const H = 270;
    const [sol, sag, ust, alt] = [50, 14, 12, 46];
    const guzel = (en, n) => { const kaba = en / n; const u = 10 ** Math.floor(Math.log10(kaba)); const a = [1, 2, 2.5, 5, 10].map((x) => x * u).find((x) => x >= kaba); return { a, son: Math.ceil(en / a - 1e-9) * a }; };
    const qx = guzel(v.sistem.at(-1)[0], W < 420 ? 4 : 6);
    const enP = Math.max(v.blower ? Math.max(...v.blower.map((n) => n[1])) : 0, v.cal ? v.cal.p * 1.25 : 0) || Math.max(...v.sistem.map((n) => n[1]));
    const py = guzel(enP, 5);
    const X = (q) => sol + (W - sol - sag) * q / qx.son;
    const Y = (p_) => H - alt - (H - ust - alt) * p_ / py.son;
    const cizgi = (l) => { // grafiğin üstüne taşan yerde kesilir
      const c = [];
      for (let i = 0; i < l.length; i += 1) {
        if (l[i][1] <= py.son) { c.push(l[i]); continue; }
        if (i) { const [a, b] = [l[i - 1], l[i]]; c.push([a[0] + (b[0] - a[0]) * (py.son - a[1]) / (b[1] - a[1]), py.son]); }
        break;
      }
      return c.map(([q, p_], i) => `${i ? 'L' : 'M'}${X(q).toFixed(1)} ${Y(p_).toFixed(1)}`).join('');
    };
    const basamak = (o) => Array.from({ length: Math.round(o.son / o.a) + 1 }, (_, i) => i * o.a);
    const ond = (o) => (o.a >= 1 ? (o.a % 1 ? 1 : 0) : Math.min(4, Math.ceil(-Math.log10(o.a)) + 1));
    const imlec = s('path', { class: 'hv-imlec', d: '' });
    const svg = s('svg', { class: 'hv-grafik', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Debiye göre basınç grafiği. ${v.cal ? `Çalışma noktası ${sayi(v.cal.q)} m³/h, ${oku3(v.cal.p)} mbar.` : 'Eğriler kesişmiyor.'}` },
      basamak(py).map((p_) => [s('path', { class: 'hv-izgara', d: `M${sol} ${Y(p_)}H${W - sag}` }), s('text', { x: sol - 7, y: Y(p_) + 4, 'text-anchor': 'end' }, sayi(p_, ond(py)))]),
      basamak(qx).map((q, i, l) => s('text', { x: X(q), y: H - alt + 18, 'text-anchor': i === l.length - 1 ? 'end' : 'middle' }, sayi(q, ond(qx)))),
      s('text', { x: sol + (W - sol - sag) / 2, y: H - 6, 'text-anchor': 'middle', class: 'eksen' }, 'Emiş debisi (m³/h)'),
      s('text', { transform: `translate(12 ${ust + (H - ust - alt) / 2}) rotate(-90)`, 'text-anchor': 'middle', class: 'eksen' }, 'Basınç (mbar)'),
      imlec, s('path', { class: 'hv-e-sistem', d: cizgi(v.sistem) }), v.blower && s('path', { class: 'hv-e-blower', d: cizgi(v.blower) }),
      v.noktalar.map(([q, p_]) => s('circle', { cx: X(q), cy: Y(p_), r: 3, class: 'hv-katalog' })),
      v.cal && s('circle', { cx: X(v.cal.q), cy: Y(v.cal.p), r: 6.5, class: 'hv-nokta' }));
    const izleyici = (e) => { const q = Math.max(0, Math.min(v.sistem.at(-1)[0], (e.clientX - svg.getBoundingClientRect().left - sol) / (W - sol - sag) * qx.son)); imlec.setAttribute('d', `M${X(q)} ${ust}V${H - alt}`); oku_(q); };
    svg.addEventListener('pointermove', izleyici);
    svg.addEventListener('pointerdown', izleyici);
    svg.addEventListener('pointerleave', () => { imlec.setAttribute('d', ''); oku_(null); });
    return svg;
  }

  /* Sayfa */
  async function ciz() {
    const yeni = await depo.proje(id);
    if (p.kapandi) return;
    if (!yeni) {
      kayit = null;
      bilinen = null;
      kok.replaceChildren(h('p', { class: 'bos' }, ilkEsitleme() ? 'Hesap alınıyor…' : 'Bu hesap bulunamadı ya da silinmiş. ', h('a', { href: '#/hava' }, 'Hesaplara dön')));
      return;
    }
    if (yazilan) return; // yazma bitince yeniden çağrılır
    p.baslik = `${yeni.firma} ${yeni.model}`;
    if (bilinen !== null && ozu(yeni) === bilinen) { kayit = yeni; return; }
    // Kendi yazdığımız kayıt ekrandakiyle aynıysa form olduğu gibi kalır
    if (bilinen !== null && ozu(yeni) === ozu({ ...yeni, firma: kayit.firma, model: kayit.model, ...form })) { kayit = yeni; bilinen = ozu(yeni); return; }
    if (bilinen !== null && yaziliyor()) { bekleyenCizim = true; return; }
    bekleyenCizim = false;
    const ilk = bilinen === null;
    kayit = yeni;
    bilinen = ozu(yeni);
    form = girilenler(yeni);
    const sil = guvenli(async () => {
      if (!await eminMisiniz({ baslik: 'Hesap silinsin mi?', metin: `${kayit.firma} ${kayit.model}` })) return;
      const isle = (silindi) => depo.projeDegistir(id, (k) => alanYaz(k, { silindi }));
      location.hash = '#/hava';
      await isle(true);
      bildir('Hesap silindi', { dugme: 'Geri al', tikla: guvenli(() => isle(false)), sure: 10000 });
    });
    kok.replaceChildren(
      h('a', { class: 'geri', href: '#/hava' }, simge('geri'), 'Hesaplar'),
      h('div', { class: 'sayfa-bas' }, h('div', {}, h('h1', {}, kayit.firma), h('div', { class: 'etiketler' }, h('span', {}, kayit.model), h('span', {}, 'Hava bıçağı'))),
        h('div', { class: 'eylem' },
          yazabilir() && dugme([simge('kalem'), 'Bilgiler'], guvenli(() => bilgiPenceresi({ kayit }))),
          yazabilir() && dugme([simge('kopya'), 'Kopyala'], guvenli(() => bilgiPenceresi({ kopya: { ...kayit, ...form } }))),
          dugme([simge('tablo'), 'Excel'], guvenli(() => excel([{ ...kayit, ...form }], `Hava bıçağı ${kayit.firma} ${kayit.model}`))),
          yazabilir() && h('button', { type: 'button', class: 'simge-btn', title: 'Hesabı sil', 'aria-label': 'Hesabı sil', onclick: sil }, simge('sil')))),
      h('div', { class: 'iki hv-sayfa' }, formKutu, sonucKutu), serit);
    formCiz();
    sonucCiz();
    if (ilk) izle.observe(sonucKutu);
  }
  return p;
}
