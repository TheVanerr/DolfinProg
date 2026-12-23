/* Kapak hesabı, elle bulunan değerlerle */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BASLANGIC, girdiler, hesapla, karsilastir, uyarilar } from '../js/kapakhesap.js';

const yakin = (a, b, oran = 0.01) => assert.ok(Math.abs(a - b) <= Math.abs(b) * oran + 1e-9, `${a} ≠ ${b}`);
const G = (ek) => girdiler({ ...BASLANGIC, ...ek }).g;

test('100 kg kapak, 2 × Ø50/20: elle hesap', () => {
  // W = 980,7 N; A = 1963,5 mm² → denge 980,7/(2·1963,5e-6) = 2,497 bar; %50 yük oranı → 4,99 → 5,0 bar
  const r = hesapla(G());
  yakin(r.W, 980.7, 0.001); yakin(r.pDenge, 2.497, 0.002); assert.equal(r.p, 5); assert.equal(r.sinir, 'yuk');
  // Açma: 2·1963,5e-6·1,05 = 4,123 L → ·(5+1,013)/1,013 = 24,48 L; hortum 2·19,63e-6·3 = 0,1178 L ·5/1,013 = 0,581 → 25,06 L
  yakin(r.havaAc, 25.06, 0.002);
  // Kapatma alanı 1649,3 mm²: 3,464 L → 20,56 + 0,58 = 21,14 L
  yakin(r.havaKapat, 21.14, 0.002);
  yakin(r.tanksiz, (25.06 / 3) * 60 * 1.1 / 1000, 0.002); // 0,551 m³/dk
  yakin(r.ortalama, 46.2 * 10 / 60 * 1.1 / 1000, 0.002);
  yakin(r.tank, 46.2 * 1.013 / 1.5, 0.002);
  yakin(r.sikisma, 2 * 824.7 + 980.7, 0.001); // 2,6 kN
  // Euler: π²·2,1e11·7,854e-9/(2,1)² = 3691 N; yük (980,7 + 98,1 + 100·0,729)/2 = 575,9 N
  yakin(r.burkulma, 3691 / 575.9, 0.005);
});
test('yönler doğru', () => {
  const p = (ek) => hesapla(G(ek)).p;
  assert.ok(p({ agirlik: '200' }) > p({})); assert.ok(p({ cap: '63' }) < p({})); assert.ok(p({ sayi: '1' }) > p({})); assert.ok(p({ yon: 'ceker' }) > p({})); assert.ok(p({ karsi: '50' }) < p({}));
  assert.ok(p({ sureAc: '0.8' }) > p({})); // hızlanma ve hortum kaybı öne geçer
  assert.ok(hesapla(G({ sureAc: '6' })).tanksiz < hesapla(G()).tanksiz);
  yakin(hesapla(G({ saatte: '20' })).ortalama, 2 * hesapla(G()).ortalama);
  assert.equal(hesapla(G({ agirlik: '5' })).sinir, 'enaz');
  assert.equal(hesapla(G({ baski: '4000' })).sinir, 'kapat');
  assert.ok(hesapla(G({ karsi: '180' })).pKapat > 0); // karşı ağırlık ağırsa kapağı piston indirir
});
test('bulunan basınç kapağı gerçekten kaldırır ve kapatır', () => {
  for (const ek of [{}, { agirlik: '300' }, { sureAc: '1.6' }, { karsi: '150' }, { baski: '3000' }, { yon: 'ceker', cap: '80', mil: '25' }]) {
    const g = G(ek); const r = hesapla(g);
    assert.ok(g.sayi * r.alanAc * (r.p - r.hortumKaybi) * 1e5 * 0.85 >= r.kuvvetAc * 0.995, JSON.stringify(ek));
    assert.ok(g.sayi * r.alanKapat * r.p * 1e5 * 0.85 >= r.kuvvetKapat * 0.995, JSON.stringify(ek));
  }
});
test('girdi denetimi ve uyarılar', () => {
  assert.ok(girdiler({ ...BASLANGIC, agirlik: '' }).hatalar[0].includes('yazılmamış')); assert.ok(girdiler({ ...BASLANGIC, mil: '50' }).hatalar.length); assert.ok(girdiler({ ...BASLANGIC, cap: 'abc' }).hatalar.length);
  const g = G({ agirlik: '400' }); assert.ok(uyarilar(g, hesapla(g)).some((u) => u.ne === 'hata'));
  for (const dil of ['tr', 'en', 'de']) assert.ok(uyarilar(G(), hesapla(G()), dil).every((u) => u.yazi && !/undefined|NaN/.test(u.yazi)));
  const dar = G({ sureAc: '0.8' }); assert.ok(hesapla(dar).hortumDar && uyarilar(dar, hesapla(dar))[0].yazi.includes('hortum'));
  const l = karsilastir(G()); assert.ok(!l[0].uygun && l.find((x) => x.cap === 50).uygun); for (let i = 1; i < 4; i += 1) assert.ok(l[i].r.p <= l[i - 1].r.p);
});
