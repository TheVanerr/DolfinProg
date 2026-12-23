/* Pompa Hesabı: emiş, boru, dirsek, nozzle ve pompa seçilir; nozzle'daki basınç yazarken hesaplanır. Formüller js/pompahesap.js */

import { h } from './arac.js';
import { grafik, s } from './cizim.js';
import { deger, dugme, hesapSayfasi, uyariKutusu } from './hesapsayfa.js';
import { BASLANGIC, BORULAR, coz, egriOku, gereken, girdiler, hat, karsilastir, MALZEME, uyarilar } from './pompahesap.js';
import { KAYNAKLAR, POMPALAR } from './pompaveri.js';
import { pompaRaporu } from './raporpompa.js';

const n = (v, b = 1) => (Number.isFinite(v) ? v.toLocaleString('tr-TR', { minimumFractionDigits: b, maximumFractionDigits: b }) : '–');
export const pompaKimligi = (p) => `${p.marka} ${p.model} ${p.hz}Hz`;
const POMPA = new Map(POMPALAR.map((p) => [pompaKimligi(p), p]));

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

const malzeme = (a, alan) => a.secim('Boru malzemesi', alan, Object.entries(MALZEME).map(([v, [y]]) => [v, y]));
/** Boru ölçüsü seçilir ya da iç çap elle yazılır */
function cap(a, alan) {
  const girdi = a.sayi('İç çap (mm)', alan);
  const kutu = girdi.querySelector('input');
  const e = h('select', { class: 'girdi', 'aria-label': 'Boru ölçüsü', onchange: () => { if (e.value) { kutu.value = e.value.replace('.', ','); a.yaz({ [alan]: e.value }); } else kutu.focus(); } }, h('option', { value: '' }, 'Elle'), BORULAR.map(([ad, ic]) => h('option', { value: String(ic) }, ad)));
  const esle = () => { e.value = BORULAR.some(([, ic]) => String(ic) === a.taslak[alan]) ? a.taslak[alan] : ''; };
  kutu.addEventListener('input', esle);
  esle();
  return [a.etiketli('Boru ölçüsü', e), girdi];
}

function pompaSecici({ taslak, yaz, etiketli, bolum, alanlar, sayi }) {
  const gruplar = new Map();
  for (const p of POMPALAR) { const a = `${p.marka} ${p.seri} · ${p.hz} Hz`; gruplar.set(a, [...(gruplar.get(a) || []), p]); }
  const e = h('select', { class: 'girdi', 'data-alan': 'pompa', onchange: () => { yaz({ pompa: e.value }); ozel.hidden = e.value !== 'ozel'; kunyeCiz(); } }, h('option', { value: '' }, 'Pompa seçin…'), h('option', { value: 'ozel' }, 'Kendi pompam: eğrisini yazacağım'),
    [...gruplar].map(([ad, l]) => h('optgroup', { label: ad }, l.map((p) => h('option', { value: pompaKimligi(p) }, `${p.model} · ${n(p.kW, 2)} kW · ${n(p.egri.at(-1)[0], 0)} m³/h · ${n(p.egri[0][1], 0)} m`)))));
  e.value = POMPA.has(taslak.pompa) || taslak.pompa === 'ozel' ? taslak.pompa : '';
  const metin = h('textarea', { class: 'girdi', rows: 5, maxLength: 1000, placeholder: '0 30\n10 27\n20 20', oninput: () => yaz({ ozelEgri: metin.value }) });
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

function nozzleBolumu({ taslak, bolum, sayi, secim }) {
  const kutu = h('div', { class: 'alanlar' });
  const doldur = () => kutu.replaceChildren(sayi('Nozzle sayısı', 'nozzleSayi'), ...(taslak.nozzleTur === 'delik' ? [sayi('Delik çapı (mm)', 'nozzleDelik'), sayi('Cd', 'nozzleCd')] : [sayi('Bir nozzle (l/dk)', 'nozzleDebi'), sayi('şu basınçta (bar)', 'nozzleBasinc')]));
  const tur = secim('Nozzle bilgisi', 'nozzleTur', [['katalog', 'Katalogdan: debi ve basınç'], ['delik', 'Delik çapından']], () => doldur());
  doldur();
  return bolum('Nozzlelar', 'damla', tur, kutu);
}

function form(a) {
  const { bolum, alanlar, sayi } = a;
  return [pompaSecici(a), nozzleBolumu(a),
    bolum('Tank ve emiş', 'tank', alanlar(sayi('Su sıcaklığı (°C)', 'sicaklik'), sayi('Su seviyesi, pompadan (m)', 'seviye'), sayi('Rakım (m)', 'rakim')), h('p', { class: 'ipucu-yazi' }, 'Su, pompa ekseninin üstündeyse artı, altındaysa eksi yazın. Tank en az doluyken ölçün.'), alanlar(...cap(a, 'emisCap'), sayi('Uzunluk (m)', 'emisBoy'), malzeme(a, 'emisMalzeme'), sayi('90° dirsek', 'emisD90'), sayi('Vana', 'emisVana'), sayi('Emiş süzgeci kaybı (bar)', 'emisFiltre'))),
    bolum('Basma borusu', 'boru', alanlar(...cap(a, 'basmaCap'), sayi('Uzunluk (m)', 'basmaBoy'), malzeme(a, 'basmaMalzeme'), sayi('Nozzle yüksekliği, pompadan (m)', 'yukseklik'), sayi('90° dirsek', 'basmaD90'), sayi('90° uzun dirsek', 'basmaD90u'), sayi('45° dirsek', 'basmaD45'), sayi('T, yandan geçiş', 'basmaTe'), sayi('Küresel vana', 'basmaVana'), sayi('Kelebek vana', 'basmaKelebek'), sayi('Çekvalf', 'basmaCek'), sayi('Filtre kaybı (bar)', 'filtre'))),
    bolum('Hücre içi kollektör', 'boru', h('p', { class: 'ipucu-yazi' }, 'Nozzleların takılı olduğu borular. Uzunluk, bir kollektörün boyudur.'), alanlar(sayi('Kollektör sayısı', 'kolSayi'), ...cap(a, 'kolCap'), sayi('Uzunluk (m)', 'kolBoy')))];
}

function sonuc(taslak, a) {
  const { g, pompa, sonuc: r, hatalar, girdiTamam } = hesapla(taslak);
  const tamam = r && r.durum === 'tamam';
  const kutular = [];
  if (hatalar.length) kutular.push(uyariKutusu(hatalar.map((yazi) => ({ ne: 'uyari', yazi }))));
  if (r && !tamam) {
    const mesaj = { yetmez: 'Pompa bu hatta su basamaz: en yüksek basma yüksekliği nozzle’a çıkmaya yetmiyor.', tasar: `Pompa eğrisinin dışına taşıyor: hat ${n(r.qMax)} m³/h’ten fazlasını kolayca geçiriyor. Daha büyük debili pompa seçin ya da nozzle sayısını azaltın.`, az: `Hat çok dar: pompa kataloğundaki en düşük debinin (${n(r.qMin)} m³/h) altında kalıyor.` }[r.durum];
    kutular.push(uyariKutusu([{ ne: 'hata', yazi: mesaj }]));
  }
  const hedefte = tamam && (!g.hedef || r.nozzleBasinc >= g.hedef);
  const grafikKutu = h('div', {});
  if (tamam) {
    kutular.push(h('section', { class: 'bolum ozet-kutu' }, h('div', { class: 'ana-deger' }, h('span', {}, 'Nozzle’daki basınç'), h('strong', {}, n(r.nozzleBasinc, 2), h('small', {}, ' bar')), g.hedef && h('span', { class: `rozet ${hedefte ? 'uygun' : 'degil'}` }, hedefte ? `Hedef ${n(g.hedef)} bar tutuyor` : `Hedefe ${n(g.hedef - r.nozzleBasinc, 2)} bar eksik`)),
      h('div', { class: 'degerler' }, deger('Toplam debi', `${n(r.q)} m³/h`, `${n((r.q * 1000) / 60, 0)} l/dk`), deger('Bir nozzle', `${n(r.nozzleDebi)} l/dk`, `${n(r.cikis, 0)} m/s çıkış hızı`), deger('Pompa çıkış manometresi', `${n(r.manometre, 2)} bar`, `${n(r.basma)} m basma`),
        deger('Emiş payı (NPSH)', `${n(r.npshVar)} m`, r.npshGerek === null ? 'pompanınki bilinmiyor' : `pompa ${n(r.npshGerek)} m istiyor`), deger('Mil gücü', r.mil === null ? '–' : `${n(r.mil, 2)} kW`, pompa.kW ? `motor ${n(pompa.kW, 2)} kW` : null), deger('Pompa verimi', r.verim ? `%${n(r.verim * 100, 0)}` : '–', `${n(r.hidrolik, 2)} kW suya geçen`))));
  }
  if (r) kutular.push(uyariKutusu(uyarilar(g, pompa, r)));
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
        h('td', {}, pompaKimligi(p) !== taslak.pompa ? dugme('Seç', () => { a.yaz({ pompa: pompaKimligi(p) }); a.yenile(); }, 'sade') : 'Seçili')))))) : h('p', { class: 'karisim' }, 'Listedeki hiçbir pompa bu hatta eğrisinin içinde çalışmıyor.')));
  }
  const canli = tamam ? [h('span', {}, 'Nozzle’da'), h('b', {}, `${n(r.nozzleBasinc, 2)} bar`), h('span', {}, `${n(r.q)} m³/h`)] : [h('span', {}, hatalar[0] || 'Bu pompa bu hatta çalışmıyor')];
  const ciz = () => {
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
  };
  return { kutular, canli, sonra: r && ciz, neden: tamam ? '' : hatalar[0] || 'Seçili pompa bu hatta çalışmıyor.' };
}

export const hesapSayfasiAc = (kok) => hesapSayfasi(kok, {
  ad: 'pompa', baslik: 'Pompa Hesabı', aciklama: 'Hattı ve pompayı seçin, nozzle’daki basıncı görün', baslangic: BASLANGIC, form, sonuc,
  dipnot: 'Sonuç katalog eğrisi ve ders kitabı kayıp katsayılarıyla hesaplanır; kirli filtre, tıkalı nozzle ve aşınmış pompa daha düşük basar. Satın almadan önce pompayı üreticiyle doğrulayın.',
  rapor: (taslak, dil) => { const { g, pompa, sonuc: r } = hesapla(taslak); return pompaRaporu({ g, pompa, r, k: taslak, kaynak: KAYNAKLAR.find((x) => x.id === pompa.kaynak) }, dil); }
});
