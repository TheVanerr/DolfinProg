/* Pompa hesabının motoru, bağımsız elle hesaplarla */
import test from 'node:test';
import assert from 'node:assert/strict';
import { alan, BASLANGIC, buharBasinci, coz, egriFonksiyonu, egriOku, frekansta, fT, G, gereken, girdiler, hat, havaBasinci, karsilastir, surtunme, uyarilar, viskozite, yeniPompaHesabi, yogunluk } from '../js/pompahesap.js';

const yakin = (a, b, oran = 0.01) => assert.ok(Math.abs(a - b) <= Math.abs(b) * oran + 1e-9, `${a} ≠ ${b}`);
const P = { hz: 50, kW: 3, tMax: 110, egri: [[0, 40], [6, 39], [12, 37], [18, 33], [24, 27], [30, 19]], guc: [[0, 1], [30, 2.8]], npsh: [[6, 1], [30, 4]] };
const G0 = (ek) => girdiler({ ...BASLANGIC, ...ek }).g;

test('su: buhar tablosundaki değerler', () => {
  yakin(yogunluk(20), 998.2, 0.0005); yakin(yogunluk(60), 983.2, 0.0005); yakin(yogunluk(80), 971.8, 0.0005);
  yakin(viskozite(20), 1.002e-3, 0.02); yakin(viskozite(60), 0.466e-3, 0.02);
  yakin(buharBasinci(60), 19940, 0.01); yakin(buharBasinci(80), 47390, 0.01);
  yakin(havaBasinci(1000), 89875, 0.002);
});

test('sürtünme katsayısı: Moody değerleri ve Crane fT çizelgesi', () => {
  yakin(surtunme(1000, 0.001), 0.064); // 64/Re
  yakin(surtunme(1e5, 0.0001), 0.0185, 0.01);
  yakin(surtunme(1e6, 0.001), 0.0199, 0.01);
  yakin(surtunme(1e5, 0), 0.018, 0.01); // pürüzsüz
  yakin(fT(52.5), 0.019, 0.03); yakin(fT(102.3), 0.0163, 0.04); // TP-410: 2" → 0,019, 4" → 0,017 (yuvarlanmış)
  let once = surtunme(2000, 0.001);
  for (let r = 2010; r < 5000; r += 10) { const f = surtunme(r, 0.001); assert.ok(Math.abs(f - once) < 0.001, `sıçrama ${r}`); once = f; }
});

test('hat kaybı elle hesapla aynı', () => {
  // 18 m³/h = 0,005 m³/s, iç çap 50 mm: A = 1,9635e-3 m², v = 2,5465 m/s, v²/2g = 0,33063 m
  // 20 °C: Re = 998,2·2,5465·0,05/1,0016e-3 ≈ 1,27e5, ε/D = 0,0009 → f ≈ 0,0214 (Colebrook)
  // Boru 10 m: 0,0214·200·0,3306 = 1,415 m · 4 dirsek + vana: (120+3)·fT(50) = 123·0,01923 = 2,365 → 0,782 m
  const s = hat(G0({ sicaklik: '20', basmaCap: '50', basmaBoy: '10', basmaMalzeme: 'celik', basmaD90: '4' }), 18);
  yakin(s.basma.v, 2.5465, 0.001); yakin(s.basma.boru, 1.415, 0.015); yakin(s.basma.baglanti, 0.782, 0.015);
  // Nozzle: 18 m³/h = 300 l/dk, 20 nozzle → 15 l/dk; 10 l/dk @ 3 bar → 3·1,5² = 6,75 bar (·0,9982)
  yakin(s.pNozzle, 6.738, 0.001);
  // Delik 2,5 mm, Cd 0,9: q = 0,9·4,9087e-6·√(2·3e5/998,2) = 1,0831e-4 m³/s = 6,499 l/dk → 20 nozzle 7,798 m³/h'te 3 bar
  yakin(hat(G0({ sicaklik: '20', nozzleTur: 'delik' }), 7.798).pNozzle, 3, 0.002);
  yakin(alan(50), 1.9635e-3, 0.0005);
});

test('çalışma noktası iki eğrinin üstünde, enerji dengesi kapalı', () => {
  const g = G0();
  const s = coz(g, P);
  assert.equal(s.durum, 'tamam');
  yakin(s.H(s.q), hat(g, s.q).toplam, 1e-6);
  const h = s.h;
  yakin(h.statik + h.hEmis + h.hBasma + h.hKol + h.hFiltre + h.hNozzle, s.basma, 1e-9);
  // Manometreden nozzle'a Bernoulli: p1 + ρv²/2 = nozzle + ρg(yükseklik + kayıplar)
  yakin(s.manometre * 1e5 + (h.su.ro * h.basma.v ** 2) / 2, s.nozzleBasinc * 1e5 + h.su.ro * G * (g.yukseklik + h.hBasma + h.hKol + h.hFiltre), 1e-9);
  // 60 °C, deniz seviyesi: (101325 − 19940)/(983,2·9,807) + 0,5 = 8,94 m, emiş kaybı düşülür
  yakin(s.npshVar + h.hEmis, 8.94, 0.005);
  assert.ok(s.verim > 0.2 && s.verim < 0.9);
});

test('yönler doğru: kayıp artınca basınç düşer, pompa hızlanınca artar', () => {
  const p = (ek) => coz(G0(ek), P).nozzleBasinc;
  const taban = p();
  for (const ek of [{ basmaBoy: '30' }, { basmaD90: '15' }, { basmaCap: '29.7' }, { yukseklik: '5' }, { filtre: '0.5' }, { nozzleSayi: '30' }, { kolSayi: '1' }, { emisFiltre: '0.2' }, { seviye: '-1' }, { basmaMalzeme: 'galvaniz' }, { frekans: '40' }]) assert.ok(p(ek) < taban, JSON.stringify(ek));
  assert.ok(p({ frekans: '55' }) > taban && p({ basmaCap: '56.3' }) > taban);
});

test('benzerlik yasaları', () => {
  const f = frekansta(P, 25);
  assert.deepEqual(f.egri.at(-1), [15, 4.75]);
  assert.deepEqual(f.guc.at(-1), [15, 0.35]);
});

test('eğri noktalardan geçer, arada tepe uydurmaz, dışarı çıkmaz', () => {
  const H = egriFonksiyonu(P.egri);
  for (const [q, h] of P.egri) yakin(H(q), h, 1e-9);
  let once = Infinity;
  for (let q = 0; q <= 30; q += 0.1) { assert.ok(H(q) <= once + 1e-9); once = H(q); }
  assert.equal(H(30.1), null);
  // Sola doğru düşen eğride sağdaki (kararlı) kesişim seçilir
  const kambur = { hz: 50, egri: [[0, 20], [10, 24], [20, 22], [30, 12]] };
  const s = coz(G0({ yukseklik: '21.9', nozzleSayi: '400' }), kambur);
  assert.equal(s.durum, 'tamam'); assert.ok(s.q > 10, String(s.q));
});

test('kesişim yoksa uydurulmaz', () => {
  assert.equal(coz(G0({ yukseklik: '45' }), P).durum, 'yetmez');
  assert.equal(coz(G0({ nozzleSayi: '2000', kolSayi: '50', basmaCap: '300', emisCap: '300', basmaD90: '0' }), P).durum, 'tasar');
  assert.equal(coz(G0({ nozzleSayi: '1' }), { ...P, egri: P.egri.slice(1) }).durum, 'az');
});

test('hedef: gereken noktadan geçen pompa hedef basıncı verir', () => {
  const g = G0({ hedef: '2.5' });
  const { q, H } = gereken(g);
  yakin(coz(g, { hz: 50, egri: [[0, H + 5], [q, H], [q * 2, H - 10]] }).nozzleBasinc, 2.5, 0.001);
  const l = karsilastir(g, [{ ...P, kW: 9 }, P, { ...P, tMax: 40, kW: 1 }]);
  assert.deepEqual(l.map((x) => [x.uygun, x.pompa.kW]), [[true, 3], [true, 9], [false, 1]]);
});

test('eksik ve bozuk girdi söylenir; sıcak su ve düşük tank emişi bozar', () => {
  assert.equal(girdiler({ ...BASLANGIC, basmaCap: '', nozzleSayi: 'abc', sicaklik: '150' }).hatalar.length, 3);
  assert.deepEqual(girdiler(BASLANGIC).hatalar, []);
  assert.equal(G0({ basmaBoy: '7,5' }).basmaBoy, 7.5);
  const g = G0({ sicaklik: '95', seviye: '-2' });
  assert.ok(uyarilar(g, P, coz(g, P)).some((u) => u.ne === 'hata' && /kaynar|Kavitasyon/.test(u.yazi)));
  assert.ok(egriOku('0 30\n10 25,5\n20 10').egri[1][1] === 25.5);
  for (const m of ['', '0 30\n10', '0 30\n10 31\n20 32', '0 a\n1 2\n3 1', '0 30\n0 20\n5 1']) assert.ok(egriOku(m).hata);
});

test('kopya girdileri taşır, kimliği taşımaz', () => {
  const a = yeniPompaHesabi({ firma: 'A', model: 'B' });
  const b = yeniPompaHesabi({ firma: 'C', model: 'D' }, { ...a, basmaBoy: '9', silindi: true });
  assert.equal(b.basmaBoy, '9'); assert.notEqual(a.id, b.id); assert.equal(b.silindi, undefined); assert.equal(b.firma, 'C');
});

test('katalog: her pompa tutarlı ve hesaba girer', async () => {
  const { KAYNAKLAR, POMPALAR } = await import('../js/pompaveri.js');
  const kimlik = new Set(POMPALAR.map((p) => `${p.marka} ${p.model} ${p.hz}Hz`));
  assert.equal(kimlik.size, POMPALAR.length);
  assert.ok(POMPALAR.length > 90);
  for (const p of POMPALAR) {
    const ad = p.model;
    assert.ok(KAYNAKLAR.some((k) => k.id === p.kaynak && k.url.startsWith('https://')) && p.sayfa, ad);
    assert.ok(p.kW > 0 && p.tMax > 0 && p.egri.length >= 5 && p.egri[0][0] === 0, ad);
    for (const l of [p.egri, p.guc, p.npsh].filter(Boolean)) assert.ok(l.every(([q, v], i) => v > 0 && (!i || q > l[i - 1][0])), ad);
    assert.ok(p.egri.at(-1)[1] < p.egri[0][1], ad);
    if (p.guc) { // hidrolik güç mil gücünü geçemez
      const H = egriFonksiyonu(p.egri);
      for (const [q, kw] of p.guc) { const v = H(Math.min(q, p.egri.at(-1)[0])); const verim = (998.2 * G * (q / 3600) * v) / 1000 / kw; assert.ok(verim > 0.1 && verim < 0.88, `${ad} ${q} ${verim}`); }
    }
  }
  // Basılı tablodan üç nokta: NSCE 40-160/75, 8,4 l/s → 40,9 m · ESHE 50-125/40, 15,5 l/s → 18,6 m · CO 500/30, 36 m³/h → 14,3 m
  const oku = (model, q) => egriFonksiyonu(POMPALAR.find((p) => p.model === model).egri)(q);
  yakin(oku('NSCE 40-160/75', 30.24), 40.9); yakin(oku('ESHE 50-125/40', 55.8), 18.6); yakin(oku('CO 500/30', 36), 14.3);
});

test('katalog: olağan kabin hattında seçenek çıkar, her sonuç enerji dengesini tutar', async () => {
  const { POMPALAR } = await import('../js/pompaveri.js');
  for (const ek of [{}, { nozzleSayi: '60', basmaCap: '72.1', kolSayi: '4', kolCap: '44.3', emisCap: '84.9' }, { frekans: '40' }, { nozzleTur: 'delik' }]) {
    const g = G0(ek);
    const l = karsilastir(g, POMPALAR);
    assert.ok(l.length, JSON.stringify(ek));
    for (const { pompa, s } of l) { yakin(s.H(s.q), s.h.toplam, 0.001); assert.ok(s.nozzleBasinc >= 0 && Number.isFinite(s.manometre), pompa.model); }
  }
  const l = karsilastir(G0({}), POMPALAR);
  assert.ok(l[0].uygun && !l[0].not);
  const buyuk = l.find((x) => x.pompa.model === 'ESHE 40-160/40'); // 21 m³/h altı kesikli bölge
  assert.ok(buyuk.not && uyarilar(G0({}), buyuk.pompa, buyuk.s).some((u) => u.yazi.includes('büyük')));
});
