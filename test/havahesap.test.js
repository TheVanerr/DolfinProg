/* Hava bıçağı hesabı: beklenen değerler elle, programdan bağımsız hesaplanmıştır; işlemler yanlarında yazılıdır */
import test from 'node:test';
import assert from 'node:assert/strict';
import { birlestir } from '../js/cekirdek.js';
import { agiz, akiskanlik, ALANLAR, egriKur, havaKopyasi, havaTablosu, hesapla, KATALOG, katalogAlanlari, oku, ornekDoldur, ortamBasinci, surtunme, yaziOku, yeniHava } from '../js/havahesap.js';
import { xlsxParcalari_ } from '../js/tablo.js';

const yakin = (a, b, oran, ne = '') => assert.ok(Math.abs(a - b) <= Math.abs(b) * oran, `${ne} beklenen ${b}, bulunan ${a}`);
/** Santrifüj, 80'lik boru; ağız 500 × 1 mm */
const temel = (ek) => ({ ...yeniHava({ firma: 'Örnek', model: 'Bıçak' }), blowerTipi: 'santrifuj', maxDebi: '600', maxBasinc: '100', boruCap: '80', boruBoy: '5', dirsek90: '2', agizBoy: '500', agizAcik: '1', mesafe: '50', ...ek });
const coz = (ek) => { const r = hesapla(temel(ek)); assert.equal(r.durum, 'tamam', JSON.stringify(r.ileti || r.eksik || r.hatali)); return r; };
const toplam = (r) => r.kayiplar.reduce((t, x) => t + x.mbar, 0);

test('ağız: düşük basınçta Bernoulli ile aynı', () => {
  // ρ = 101325/(287,05·293,15) = 1,2041; Δp = 1000 Pa → v = √(2·1000/1,2041) = 40,76 m/s
  // A = 500·1 mm² = 5e-4 m², Cd = 0,95 → m = 0,95·5e-4·1,2041·40,76 = 0,02331 kg/s
  const a = agiz(0.02331, 293.15, 101325, 5e-4, 0.95);
  yakin(a.p0 - 101325, 1000, 0.005, 'Δp');
  yakin(a.hiz, 0.98 * 40.76, 0.003, 'jet hızı'); // Cv = 0,98
});

test('ağız: 200 mbar sıkıştırılabilir akış', () => {
  // p0/p = 1,2; T0 = 330 K: M² = 5·(1,2^0,285714 − 1) = 5·0,053480 = 0,26740; M = 0,51711
  // T = 330/1,053480 = 313,25; c = √(1,4·287,05·313,25) = 354,81; V = 183,48; ρ = 100000/(287,05·313,25) = 1,11211
  // m/(Cd·A) = 1,11211·183,48 = 204,05 kg/s·m²
  const a = agiz(204.05 * 0.6 * 1e-3, 330, 100000, 1e-3, 0.6);
  yakin(a.p0, 120000, 0.0005);
  yakin(a.hiz, 0.98 * 183.48, 0.0005);
  yakin(a.cc, 0.6 / 0.98, 1e-9);
});

test('ağız: boğulma sınırı ve boğulmuş debi', () => {
  // M = 1: m/A = 0,04042·p0/√T0 (hava için bilinen sabit) = 0,04042·200000/√300 = 466,7
  const a = agiz(466.7 * 1e-4, 300, 100000, 1e-4, 1);
  assert.equal(a.bogulmus, true);
  yakin(a.p0, 200000, 0.001);
  yakin(a.hiz, Math.sqrt(1.4 * 287.05 * 250), 0.001); // T = 300/1,2 = 250 K → 317 m/s
  yakin(a.p, 200000 * 0.52828, 0.001);
  // Sınırın hemen altı ve üstü birbirine bağlanır: p0/p = 1,893
  const m = 0.04042 * 189293 / Math.sqrt(300) * 1e-4;
  yakin(agiz(m * 0.999, 300, 100000, 1e-4, 1).p0, agiz(m * 1.001, 300, 100000, 1e-4, 1).p0, 0.01);
});

test('sürtünme katsayısı Moody diyagramıyla aynı', () => {
  yakin(surtunme(1e5, 0.001), 0.0222, 0.01);
  yakin(surtunme(1e6, 0.0001), 0.0134, 0.01);
  yakin(surtunme(1e5, 0), 0.0180, 0.01);
  yakin(surtunme(1e8, 0.01), 0.0379, 0.01);
  assert.equal(surtunme(1000, 0.001), 0.064);
  yakin(surtunme(2300.001, 0.001), 64 / 2300, 0.001);
  yakin(surtunme(3999.999, 0.001), surtunme(4000, 0.001), 0.001);
});

test('hava özellikleri', () => {
  yakin(ortamBasinci(0), 101325, 1e-9);
  yakin(ortamBasinci(1000), 89875, 0.0005); // ISA çizelgesi
  yakin(akiskanlik(293.15), 1.813e-5, 0.005);
});

test('elle çözülen boru yolu: sürtünme, dirsek, bıçak girişi', () => {
  // Hedef 60 m/s, düşük basınç. Jet 60 = 0,98·V → V = 61,22; ρ ≈ 1,2 → ağız Δp ≈ 0,5·1,2·61,22² = 2249 Pa (≈ 22,5 mbar)
  // Ölçü olarak programın kütle debisi kullanılır, kayıplar ondan bağımsız hesaplanır: v = m/(ρA), A = 0,0050265 m²
  const r = coz({ kip: 'hedef', hedefHiz: '60' });
  yakin(r.bicakBasinc, 22.5, 0.03);
  const T = r.sicaklik + 273.15;
  const rho = (101325 + r.bicakBasinc * 100) / (287.05 * T);
  const v = r.kutle / (rho * 0.0050265);
  const q = 0.5 * rho * v * v;
  const k = Object.fromEntries(r.kayiplar.map((x) => [x.kimlik, x.mbar * 100]));
  yakin(k.dirsek, 2 * 0.25 * q, 0.01);
  yakin(k.giris, q, 0.01);
  const Re = rho * v * 0.08 / akiskanlik(T);
  // Swamee-Jain, programdaki Colebrook'tan bağımsız
  const f = 0.25 / Math.log10(0.015 / 80 / 3.7 + 5.74 / Re ** 0.9) ** 2;
  yakin(k.surtunme, f * 5 / 0.08 * q, 0.03);
  yakin(r.boruHiz, v, 0.01);
});

test('kayıpların toplamı blower basıncıdır; güç ve sıcaklık enerji dengesini tutar', () => {
  for (const ek of [{}, { filtre: '12', ekKayip: '7', ekK: '2' }, { bicakSayisi: '2', girisSayisi: '2', kolCap: '40', kolBoy: '1.5', kolDirsek: '1', kolMalzeme: 'hortum' }, { kolCap: '50' }, { kolCap: '120' }, { boruCap: '15', maxBasinc: '2500' }]) {
    const r = coz(ek);
    yakin(toplam(r), r.basinc, 1e-6, JSON.stringify(ek));
    yakin(r.guc * 1000, r.kutle * 1004.675 * (r.sicaklik - 20), 1e-6);
    // Çalışma noktası eğrinin üstünde: p = 100·(1 − (Q/600)²)·ρ/1,2
    const pg = 101325 - 100 * Number(ek.filtre || 0);
    yakin(r.basinc, Number(ek.maxBasinc || 100) * (1 - (r.debi / 600) ** 2) * (pg / (287.05 * 293.15)) / 1.2, 1e-4);
  }
});

test('blower sıcaklık artışı ve mil gücü', () => {
  // Elle: Δp = 200 mbar, T1 = 293,15, verim 0,5: (1,013+0,2)/1,013: (1,19739)^0,285714 = 1,052821; ΔT = 293,15·0,052821/0,5 = 30,97 K
  const r = coz({ kip: 'hedef', hedefHiz: '100', verim: '50' });
  const oran = 1 + r.basinc * 100 / 101325;
  yakin(r.sicaklik - 20, 293.15 * (Math.exp(Math.log(oran) / 3.5) - 1) / 0.5, 1e-6);
  yakin(293.15 * (1.19739 ** (1 / 3.5) - 1) / 0.5, 30.97, 0.001);
});

test('yön doğru: her değişiklik hızı beklenen yana iter', () => {
  const v = (ek) => coz(ek).hiz;
  assert.ok(v({ boruBoy: '10' }) < v({}) && v({ boruBoy: '40' }) < v({ boruBoy: '10' }));
  assert.ok(v({ boruCap: '50' }) < v({}) && v({}) < v({ boruCap: '100' }));
  assert.ok(v({ dirsek90: '8' }) < v({}));
  assert.ok(v({ dirsekTipi: 'keskin' }) < v({}));
  assert.ok(v({ malzeme: 'hortum' }) < v({}));
  assert.ok(v({ filtre: '20' }) < v({}));
  assert.ok(v({ agizAcik: '2' }) < v({}) && v({ agizAcik: '0.5' }) > v({}));
  assert.ok(v({ agizBoy: '1000' }) < v({}));
  assert.ok(v({ maxBasinc: '150' }) > v({}));
  assert.ok(v({ hz: '60' }) > v({}) && v({ hz: '40' }) < v({}));
  assert.ok(coz({ mesafe: '100' }).parcaHiz < coz({}).parcaHiz);
  assert.ok(coz({ agizAcik: '2' }).debi > coz({}).debi);
  assert.ok(coz({ rakim: '1000' }).basinc < coz({}).basinc);
});

test('iki kip birbirini tutar', () => {
  for (const ek of [{}, { agizAcik: '0.4' }, { bicakSayisi: '2', kolCap: '50', kolBoy: '2' }, { filtre: '15', rakim: '900', sicaklikOrtam: '35' }, { ...katalogAlanlari('e810') }]) {
    const a = coz(ek);
    const b = coz({ ...ek, kip: 'hedef', hedefHiz: String(a.hiz) });
    for (const alan of ['debi', 'basinc', 'guc', 'parcaHiz', 'sicaklik']) yakin(b[alan], a[alan], 1e-4, alan);
    const c = coz({ ...ek, kip: 'hedef', hedefYer: 'parca', hedefHiz: String(a.parcaHiz) });
    yakin(c.hiz, a.hiz, 1e-4);
  }
});

test('serbest jet: çekirdek içinde hız düşmez, dışında √x ile düşer', () => {
  const a = coz({ mesafe: '2' });
  yakin(a.parcaHiz, a.hiz, 1e-12);
  // V/V0 = √(5,32·h'/x); 4 kat uzaklık → yarı hız
  yakin(coz({ mesafe: '40' }).parcaHiz / coz({ mesafe: '160' }).parcaHiz, 2, 1e-6);
  const r = coz({ mesafe: '50' });
  // Cc = 0,95/0,98 = 0,96939; ρjet/ρortam = 293,15/T
  yakin(r.parcaHiz / r.hiz, Math.sqrt(5.32 * 0.96939 * (293.15 / (r.agizSicaklik + 273.15)) / 50), 1e-4);
});

test('kuvvet = debi × hız', () => { const r = coz({}); yakin(r.kuvvet, r.kutle * r.hiz, 1e-9); yakin(r.kuvvetMetre, r.kuvvet / 0.5, 1e-9); });

test('blower eğrisi: noktalardan geçer, taşmaz; devir ve m³/h esası', () => {
  const n = [[0, 100], [100, 90], [200, 60], [300, 0]];
  const g = { egriTipi: 'nokta', noktalar: n, hz: 50, hzKatalog: 50, debiEsas: 'emis', blowerTipi: 'santrifuj' };
  const e = egriKur(g, 1.2);
  for (const [q, p] of n) yakin(e.p(q) + 1, p + 1, 1e-9);
  for (let q = 1; q <= 300; q += 1) assert.ok(e.p(q) <= e.p(q - 1) + 1e-9 && e.p(q) >= -1e-9);
  const hizli = egriKur({ ...g, hz: 60 }, 1.2); // n oranı 1,2: debi 1,2 kat, basınç 1,44 kat
  yakin(hizli.qSon, 360, 1e-9);
  yakin(hizli.p(240), 60 * 1.44, 1e-9);
  yakin(egriKur({ ...g, hz: 60, blowerTipi: 'yankanal' }, 1.2).p(240), 60 * 1.2, 1e-9);
  yakin(egriKur({ ...g, debiEsas: 'normal' }, 1.2).qSon, 300 * 1.2923 / 1.2, 1e-3); // Nm³/h → 1,2 kg/m³'lük emiş havası
  yakin(egriKur(g, 1.08).p(200), 54, 1e-9); // seyrek hava: basınç %10 düşük
});

test('katalog blowerları girilebilir ve çözülür', () => {
  for (const k of Object.keys(KATALOG)) {
    const kayit = { ...temel(), ...katalogAlanlari(k), maxDebi: '', maxBasinc: '' };
    assert.deepEqual(oku(kayit).eksik, []);
    const n = KATALOG[k].n;
    assert.ok(n.every(([q, p], i) => !i || (q > n[i - 1][0] && p < n[i - 1][1])));
  }
  // 1SD 810, 80'lik boru, 600 × 1 mm ağız: sonuç eğrinin üstünde kalır
  const r = coz({ ...katalogAlanlari('e810'), agizBoy: '600' });
  assert.ok(r.debi > 165 && r.debi < 531 && r.basinc < 420);
});

test('çalışma noktası yoksa neden söylenir', () => {
  const sag = hesapla(temel({ egriTipi: 'nokta', q1: '10', p1: '300', q2: '50', p2: '250' }));
  assert.equal(sag.durum, 'yok'); assert.equal(sag.neden, 'sagda');
  const sol = hesapla(temel({ egriTipi: 'nokta', q1: '400', p1: '30', q2: '500', p2: '0' }));
  assert.equal(sol.neden, 'solda');
  assert.equal(hesapla(temel({ ekKayip: '200' })).neden, 'solda');
  assert.equal(hesapla(temel({ kip: 'hedef', hedefHiz: '390' })).neden, 'ses');
  assert.equal(hesapla(temel({ kip: 'hedef', hedefHiz: '200', boruCap: '10', agizAcik: '5' })).neden, 'boru');
});

test('eksik ve hatalı giriş', () => {
  assert.deepEqual(hesapla(yeniHava({ firma: 'a', model: 'b' })).eksik, ['maxDebi', 'maxBasinc', 'boruCap', 'boruBoy', 'agizBoy', 'agizAcik']);
  assert.deepEqual(hesapla({ ...temel(), egriTipi: 'nokta' }).eksik, ['noktalar']);
  assert.match(hesapla(temel({ boruCap: '0' })).hatali[0], /Boru iç çapı 8 ile 1.000 mm arasında/);
  assert.match(hesapla(temel({ dirsek90: '1.5' })).hatali[0], /tam sayı/);
  assert.match(hesapla(temel({ egriTipi: 'nokta', q1: '5' })).hatali[0], /birlikte/);
  assert.equal(hesapla(temel({ boruCap: '80,5' })).durum, 'tamam');
  assert.equal(hesapla(temel({ boruCap: 'abc' })).durum, 'eksik');
  assert.equal(hesapla(temel({ malzeme: '__proto__', dirsekTipi: 'constructor' })).durum, 'tamam');
  for (const [a, b] of [['1,5', '1.5'], ['1.5', '1.5'], ['1.200', '1200'], ['1.200,5', '1200.5'], ['0.125', '0.125'], ['', ''], [' 12 ', '12'], ['1e5', null], ['abc', null], ['1,2,3', null], ['-5', '-5'], ['.5', '0.5'], ['5,', '5']]) assert.equal(yaziOku(a), b, a);
});

test('sınırlar içindeki hiçbir giriş NaN ya da sonsuz üretmez', () => {
  let t = 12345;
  const rasgele = () => (t = (t * 1103515245 + 12345) % 2147483648) / 2147483648; // her koşuda aynı sayılar
  const say = { tamam: 0, yok: 0 };
  const sec = (l) => l[Math.floor(rasgele() * l.length)];
  for (let i = 0; i < 250; i += 1) {
    const k = temel({ kip: sec(['blower', 'hedef']), blowerTipi: sec(['yankanal', 'santrifuj']), malzeme: sec(['pvc', 'hortum']), dirsekTipi: sec(['genis', 'disli']), agizTipi: sec(['yuvarlak', 'keskin', 'ozel']), hedefYer: sec(['agiz', 'parca']) });
    for (const [ad, [, , alt, ust]] of Object.entries(ALANLAR)) {
      if (/^[qp]\d$/.test(ad)) continue;
      const u = rasgele();
      let n = u < 0.1 ? alt : u > 0.9 ? ust : alt + (ust - alt) * rasgele() ** 4;
      if (['dirsek90', 'dirsek45', 'bicakSayisi', 'girisSayisi', 'kolDirsek'].includes(ad)) n = Math.round(n);
      k[ad] = String(n);
    }
    const r = hesapla(k);
    say[r.durum] += 1;
    JSON.stringify(r, (ad, v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${ad} ${JSON.stringify(k)}`); return v; });
    if (r.durum === 'tamam') { yakin(toplam(r), r.basinc, 1e-6); assert.ok(r.hiz > 0 && r.parcaHiz <= r.hiz && r.guc > 0); }
  }
  assert.ok(say.tamam > 50 && say.yok > 10, JSON.stringify(say));
});

test('Excel: her satır başlık sayısı kadar; sonuçlar hesapla aynı', () => {
  const l = [temel(), yeniHava({ firma: 'Boş', model: 'x' }), temel({ kip: 'hedef', hedefHiz: '390' })];
  const [t] = havaTablosu(l);
  assert.ok(t.satirlar.every((x) => x.length === t.basliklar.length));
  assert.equal(t.satirlar[0][t.basliklar.findIndex(([a]) => a.startsWith('Çıkış hızı'))], Math.round(coz({}).hiz * 10) / 10);
  assert.deepEqual(t.satirlar.map((x) => x.at(-2)), ['Hesaplandı', 'Eksik bilgi', 'Çalışma noktası yok']);
  assert.ok(xlsxParcalari_([t]).some((p) => p.metin.includes('Hava bıçağı')));
});

test('kayıt eşitlemeye uygun; kopya ve örnek', () => {
  const k = yeniHava({ firma: 'Örnek A.Ş.', model: 'KBN 1' });
  assert.match(k.id, /^ornek-a-s-kbn-1-/);
  assert.deepEqual([k.uygulama, k.surumler, k.fotograflar], ['hava', [], []]);
  k.boruCap = '65'; k.notlar = 'not';
  ornekDoldur(k);
  assert.equal(k.boruCap, '65');
  assert.equal(hesapla(k).durum, 'tamam');
  assert.ok(Object.keys(k).every((a) => /^[A-Za-z][A-Za-z0-9]{0,30}$/.test(a)));
  assert.equal(birlestir(k, structuredClone(k)).q1, k.q1);
  const y = havaKopyasi(k, { firma: 'B', model: 'C' });
  assert.notEqual(y.id, k.id);
  assert.deepEqual([y.boruCap, y.notlar, y.firma, y.an], ['65', '', 'B', undefined]);
});
