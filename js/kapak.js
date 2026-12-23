/* Kapak Pnömatik: yukarı açılan kapak ve silindirler girilir; regülatör basıncı ve kompresör debisi yazarken hesaplanır. Formüller js/kapakhesap.js */

import { h } from './arac.js';
import { grafik, s } from './cizim.js';
import { sayici } from './dil.js';
import { deger, dugme, hesapSayfasi, uyariKutusu } from './hesapsayfa.js';
import { BASLANGIC, girdiler, hesapla, karsilastir, SILINDIRLER, uyarilar } from './kapakhesap.js';
import { basincEgrisi, kapakRaporu } from './raporkapak.js';

const n = sayici('tr');
const debi = (v) => n(v, v < 0.1 ? 3 : 2);

/* ── Şema: kompresör → regülatör → iki silindir, ortada kapak ── */

function sema(g, r) {
  const yazi = (x, y, ust, alt, hiza = 'middle') => [s('text', { x, y, 'text-anchor': hiza, class: 's-deger' }, ust), alt && s('text', { x, y: y + 16, 'text-anchor': hiza }, alt)];
  const iter = g.yon === 'iter';
  const silindir = (x) => (iter
    ? [s('path', { class: 's-mil', d: `M${x} 152V66` }), s('rect', { class: 's-silindir', x: x - 11, y: 140, width: 22, height: 88, rx: 3 })]
    : [s('path', { class: 's-mil', d: `M${x} 92V150` }), s('rect', { class: 's-silindir', x: x - 11, y: 14, width: 22, height: 88, rx: 3 })]);
  const [sol, sag] = [306, 520];
  const giris = iter ? 222 : 96;
  return s('svg', { viewBox: '0 0 560 262', class: 'sema', role: 'img', 'aria-label': `Kompresör, ${n(r.p)} bar regülatör, ${g.sayi} silindir ve ${n(g.agirlik, 0)} kilogram kapak` },
    s('path', { class: 's-hava', d: `M92 214H258V${iter ? 246 : 124}H${sag}V${giris}M${sol} ${iter ? 246 : 124}V${giris}` }),
    s('rect', { class: 's-tank', x: 14, y: 186, width: 78, height: 44, rx: 20 }), s('path', { class: 's-ayak', d: 'M30 230v8M76 230v8' }), yazi(53, 160, `${n(g.kompresor)} bar`, 'kompresör'),
    s('circle', { class: 's-pompa', cx: 176, cy: 214, r: 22 }), s('path', { class: 's-ibre', d: 'M176 214L187 203' }), yazi(176, 160, `${n(r.p)} bar`, 'regülatör'),
    s('path', { class: 's-govde', d: `M${sol + 22} 10V238M${sag - 22} 10V238` }), s('rect', { class: 's-kapak', x: sol + 26, y: 62, width: sag - sol - 52, height: 88, rx: 5 }), s('path', { class: 's-kol', d: `M${sol} ${iter ? 66 : 146}H${sol + 28}M${sag - 28} ${iter ? 66 : 146}H${sag}` }),
    silindir(sol), silindir(sag), s('path', { class: 's-yukari', d: 'M413 50V20M402 31l11-12 11 12' }),
    yazi(413, 104, `${n(g.agirlik, 0)} kg`, `${n(g.sureAc)} s'de açılır`), yazi(413, 188, `${g.sayi} × Ø${n(g.cap, 1, true)}`, `strok ${n(g.strok, 0)} mm`));
}

/* ── Form ve sonuç ── */

function form(a) {
  const { bolum, alanlar, sayi, secim, taslak } = a;
  const hazir = h('select', { class: 'girdi', 'aria-label': 'Hazır silindir ölçüsü', onchange: () => { if (hazir.value) { const [cap, mil] = hazir.value.split('/'); a.yaz({ cap, mil }); a.yenile(); } } }, h('option', { value: '' }, 'Elle'), SILINDIRLER.map(([c, m]) => h('option', { value: `${c}/${m}` }, `Ø${c}, mil Ø${m}`)));
  const esle = () => { const v = `${taslak.cap}/${taslak.mil}`; hazir.value = SILINDIRLER.some(([c, m]) => `${c}/${m}` === v) ? v : ''; };
  esle();
  const olcu = (yazi, alan) => { const e = sayi(yazi, alan); e.addEventListener('input', esle); return e; };
  return [
    bolum('Kapak', 'kapak', alanlar(sayi('Kapak ağırlığı (kg)', 'agirlik'), sayi('Karşı ağırlık (kg)', 'karsi'), sayi('Sürtünme (ağırlığın %’si)', 'surtunme'), sayi('Açılma süresi (s)', 'sureAc'), sayi('Kapanma süresi (s)', 'sureKapat'), sayi('Saatte kaç kez açılıp kapanır', 'saatte'), sayi('Kapalıyken istenen baskı (N)', 'baski')),
      h('p', { class: 'ipucu-yazi' }, 'Yukarı kaldırılarak açılan kapak. Baskı yalnız contayı sıkmak için ek kuvvet gerekiyorsa yazılır.')),
    bolum('Silindirler', 'kapak', secim('Kapağı ne kaldırıyor?', 'yon', [['iter', 'Piston tarafı: mil dışarı çıkarken kaldırır'], ['ceker', 'Mil tarafı: mil içeri girerken kaldırır']]),
      alanlar(sayi('Silindir sayısı', 'sayi'), a.etiketli('Standart ölçü', hazir), olcu('Piston çapı (mm)', 'cap'), olcu('Mil çapı (mm)', 'mil'), sayi('Strok (mm)', 'strok'))),
    bolum('Hava hattı', 'hava', alanlar(sayi('Kompresörün en düşük basıncı (bar)', 'kompresor'), sayi('Hortum iç çapı (mm)', 'hortumCap'), sayi('Hortum boyu, valften silindire (m)', 'hortumBoy'), sayi('Kaçak payı (%)', 'kacak'), sayi('İzin verilen yük oranı (%)', 'yukOrani')),
      h('p', { class: 'ipucu-yazi' }, 'En düşük basınç, kompresörün yeniden devreye girdiği değerdir. Ø8 hortumun iç çapı genelde 5 ya da 6 mm’dir. Yük oranı, kapak ağırlığının silindir gücüne oranıdır; dikey kaldırmada en çok %50 önerilir.'))
  ];
}

function sonuc(taslak, a) {
  const { g, hatalar } = girdiler(taslak);
  if (hatalar.length) return { kutular: [uyariKutusu(hatalar.map((yazi) => ({ ne: 'uyari', yazi })))], canli: [h('span', {}, hatalar[0])], neden: hatalar[0] };
  const r = hesapla(g);
  const u = uyarilar(g, r);
  const kutular = [];
  const grafikKutu = h('div', {});
  if (r.olur) {
    kutular.push(h('section', { class: 'bolum ozet-kutu' },
      h('div', { class: 'iki-ana' }, h('div', { class: 'ana-deger' }, h('span', {}, 'Regülatör ayarı'), h('strong', {}, n(r.p), h('small', {}, ' bar'))),
        h('div', { class: 'ana-deger' }, h('span', {}, 'Kompresör, hava tankı yoksa'), h('strong', {}, debi(r.tanksiz), h('small', {}, ' m³/dk')))),
      h('p', { class: 'karisim' }, 'Hava tankı varsa kompresörün ortalama ', h('b', {}, `${debi(r.ortalama)} m³/dk`), ' basması yeter', r.tank ? [': bu kapağa ayrılmış en az ', h('b', {}, `${n(Math.ceil(r.tank), 0)} litre`), ' tank gerekir.'] : '.'),
      h('div', { class: 'degerler' }, deger('Yük oranı', `%${n(r.yukOrani * 100, 0)}`, `yalnız dengede ${n(r.pDenge)} bar`), deger('Kapatmak için', r.pKapat ? `${n(r.pKapat)} bar` : 'Kendi iner', r.pKapat ? 'en az' : 'ağırlığı yeter'), deger('Kapanırken en çok', `${n(r.sikisma / 1000)} kN`, 'sıkıştırma kuvveti'),
        deger('Bir açılışta hava', `${n(r.havaAc)} NL`, `anlık ${n(r.anlikAc, 0)} NL/dk`), deger('Bir kapanışta hava', `${n(r.havaKapat)} NL`, `anlık ${n(r.anlikKapat, 0)} NL/dk`), deger('En yüksek hız', `${n(Math.max(r.hizAc, r.hizKapat), 2)} m/s`, `uçta ${n(r.enerji)} J / silindir`),
        deger('Hortumda kayıp', `${n(r.hortumKaybi, 2)} bar`, `havanın hızı ${n(r.hortumHiz, 0)} m/s`), deger('Mil burkulma emniyeti', r.burkulma === null ? '–' : n(r.burkulma), 'en az 5 istenir'))));
  }
  kutular.push(uyariKutusu(u));
  if (r.olur) {
    kutular.push(h('section', { class: 'bolum' }, sema(g, r)));
    kutular.push(h('section', { class: 'bolum' }, h('h2', {}, 'Kapak ağırlaşırsa'), grafikKutu));
  }
  kutular.push(h('section', { class: 'bolum' }, h('h2', {}, 'Hangi piston?'), h('div', { class: 'tablo-kay' }, h('table', { class: 'secenekler' }, h('thead', {}, h('tr', {}, ['Silindir', 'Regülatör', 'Tanksız', ''].map((x) => h('th', {}, x)))),
    h('tbody', {}, karsilastir(g).map((x) => { const secili = x.cap === g.cap && x.mil === g.mil; const neden = !x.r.olur ? (x.r.hortumDar ? 'Hortum dar kalır' : 'Basınç yetmez') : x.uygun ? 'Uygun' : x.r.p > g.kompresor - 1 ? x.r.sinir === 'ac' && x.r.hortumKaybi > 0.15 * x.r.p ? 'Hortum dar kalır' : 'Kompresör basıncı yetmez' : 'Mil burkulmaya zayıf';
      return h('tr', { class: secili ? 'secili' : '' }, h('th', {}, `Ø${x.cap}, mil Ø${x.mil}`, h('span', {}, neden)), h('td', {}, x.r.olur ? `${n(x.r.p)} bar` : '> 10 bar'), h('td', {}, x.r.olur ? `${debi(x.r.tanksiz)} m³/dk` : '–'), h('td', {}, secili ? 'Seçili' : dugme('Seç', () => { a.yaz({ cap: String(x.cap), mil: String(x.mil) }); a.yenile(); }, 'sade'))); }))))));
  return {
    kutular, neden: r.olur ? '' : u[0].yazi,
    canli: r.olur ? [h('span', {}, 'Regülatör'), h('b', {}, `${n(r.p)} bar`), h('span', {}, `${debi(r.tanksiz)} m³/dk`)] : [h('span', {}, 'Bu ölçülerle kapak çalışmaz')],
    sonra: r.olur && (() => {
      const e = basincEgrisi(g);
      grafik(grafikKutu, { seriler: [{ ad: 'Gereken basınç', sinif: 'pompa', noktalar: e.noktalar }, { ad: 'Sınır: kompresör − 1 bar', sinif: 'hat', noktalar: [[0, g.kompresor - 1], [e.en, g.kompresor - 1]] }], nokta: { x: g.agirlik, y: r.p, ad: 'Bu kapak' },
        xAd: 'Kapak ağırlığı (kg)', yAd: 'Regülatör basıncı (bar)', enX: e.en, enY: Math.max(g.kompresor, r.p * 1.2), etiket: `${n(g.agirlik, 0)} kilogram kapak için ${n(r.p)} bar`,
        yaz: (x) => { const y = hesapla({ ...g, agirlik: Math.max(1, x) }); return `${n(x, 0)} kg: ${y.olur ? `${n(y.p)} bar` : '10 barın üstünde'}`; } });
    })
  };
}

export const hesapSayfasiAc = (kok) => hesapSayfasi(kok, {
  ad: 'kapak', baslik: 'Kapak Pnömatik', aciklama: 'Kapağı ve pistonu girin; regülatör basıncını ve kompresör debisini görün', baslangic: BASLANGIC, form, sonuc,
  dipnot: 'Kompresör yalnız bu kapak için hesaplanır; aynı hattaki öbür hava tüketicilerini ekleyin. Kapağın gerçek sürtünmesi ve kısma valflerinin ayarı sonucu değiştirir, regülatörü makinede deneyerek kesinleştirin.',
  rapor: (taslak, dil) => { const { g } = girdiler(taslak); return kapakRaporu({ g, r: hesapla(g) }, dil); }
});
