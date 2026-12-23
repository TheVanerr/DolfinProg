/* Isıtma hesabı: yayımlanmış tablolarla, elle hesapla ve sınır durumlarıyla */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BASLANGIC, denemeler, duvarKaybi, girdiler, hesapla, isinmaEgrisi, sureYaz, uyarilar, YALITIM, yuzeyKaybi } from '../js/isihesap.js';

const C = (f) => ((f - 32) * 5) / 9;
const BTU = 3.1525;
const yap = (ek = {}) => { const { g, hatalar } = girdiler({ ...BASLANGIC, ...ek }); assert.deepEqual(hatalar, []); return { g, r: hesapla(g) }; };
const yakin = (a, b, oran, ne) => assert.ok(Math.abs(a / b - 1) <= oran, `${ne}: ${a.toFixed(1)}, beklenen ${b.toFixed(1)}`);
const KAYIPSIZ = { kabin: '0', parca: '0', ekSu: '0', emis: '0', yedek: '0' };

test('açık yüzey ve duvar kaybı Engineering ToolBox tablosuna uyar (60 °F ortam)', () => {
  for (const [f, toplam, ciplak, bir, iki] of [[110, 330, 90, 19, 10], [130, 615, 135, 27, 14], [150, 1040, 180, 34, 18], [170, 1615, 235, 42, 23], [190, 2450, 290, 50, 27]]) {
    yakin(yuzeyKaybi(C(f), C(60)), toplam * BTU, 0.12, `yüzey ${f} °F`);
    yakin(duvarKaybi(C(f), C(60), 0, 1), ciplak * BTU, 0.12, `çıplak duvar ${f} °F`);
    yakin(duvarKaybi(C(f), C(60), 25.4, YALITIM.tas), bir * BTU, 0.15, `1 inç ${f} °F`);
    yakin(duvarKaybi(C(f), C(60), 50.8, YALITIM.tas), iki * BTU, 0.15, `2 inç ${f} °F`);
  }
});

test('buharlaşma ABD Enerji Bakanlığı Steam Tip Sheet 19 ile aynı büyüklükte', () => {
  // Tablo yalnız buharlaşmadır: ışıma ve taşınım (çıplak duvar) çıkarılır
  for (const [f, ortam, q] of [[110, 75, 222], [130, 75, 452], [150, 75, 856], [150, 95, 788], [170, 75, 1566]]) yakin(yuzeyKaybi(C(f), C(ortam)) - duvarKaybi(C(f), C(ortam), 0, 1), q * BTU, 0.2, `${f}/${ortam} °F`);
});

test('ısınma elle hesapla aynı: 450 L, 15 → 60 °C', () => {
  const { g, r } = yap({ ...KAYIPSIZ, ortam: '15', kalinlik: '300', yalitim: 'pu', guc1: '18' });
  const t = r.tanklar[0];
  const kayipsiz = (t.C * 45) / 3600; // 450·4,18·45/3600 = 23,5 kWh + sac
  assert.ok(kayipsiz > 23.5 && kayipsiz < 24.5);
  assert.ok(t.ilk > kayipsiz / 18 && t.ilk < (kayipsiz / 18) * 1.05);
  assert.equal(g.tanklar.length, 1);
});

test('gereken güç istenen sürede ısıtır', () => {
  for (const ek of [{}, { yuzey: 'acik' }, { sure: '0.5' }, { sure: '10', yuzey: 'acik' }, { hacim1: '3000', sicak1: '80' }]) {
    const { g, r } = yap({ ...ek, yedek: '0', guc1: '' });
    const t = r.tanklar[0];
    yakin(t.isinma(t.isinmaGucu), g.sure, 0.001, JSON.stringify(ek));
    assert.ok(t.yeter);
  }
});

test('ısı dengesi: kalemlerin toplamı çalışma gücüdür, tanklar toplanır', () => {
  const { r } = yap({ tank: '3', yuzey: 'acik', emis: '300', parca: '800' });
  yakin(r.kayiplar.reduce((a, k) => a + k.kw, 0), r.calisma, 1e-9, 'toplam');
  yakin(r.tanklar.reduce((a, t) => a + t.calisma, 0), r.calisma, 1e-9, 'tanklar');
  assert.equal(r.tanklar[1].parcaKW, 0, '60 → 50 °C: parça ısı almaz');
  yakin(r.tanklar[0].parcaKW, (800 * 0.49 * 40) / 3600, 1e-9, 'parça');
  yakin(r.gunluk, r.sabahEnerji + r.calismaEnerji + r.digerEnerji, 1e-9, 'gün');
});

test('doymuş hava emişi: 300 m³/h, 40 °C', () => {
  // i-x çizelgesi: 40 °C doymuş 166 kJ/kg, 20 °C %50 nem 38,6 kJ/kg; 1,045 kg kuru hava/m³
  yakin(yap({ emis: '300' }).r.kayiplar.find((k) => k.kimlik === 'emis').kw, (300 / 3600) * 1.045 * (166.4 - 38.6), 0.03, 'emiş');
});

test('yönler doğru: yalıtım ve kapak azaltır, 24 saat çalışmada sabah ısınması yok', () => {
  const taban = yap({ yuzey: 'acik' }).r;
  assert.ok(yap({ yuzey: 'kapali' }).r.gunluk < taban.gunluk);
  assert.ok(yap({ yuzey: 'acik', kalinlik: '50' }).r.gunluk < taban.gunluk);
  assert.ok(taban.sabah[0] > 15 && taban.sabah[0] < 60);
  assert.equal(yap({ saat: '24' }).r.sabahEnerji, 0);
  for (const d of denemeler(yap({ yuzey: 'acik', emis: '200' }).g)) assert.ok(d.fark < 0, d.ad);
});

test('yetmeyen rezistans söylenir', () => {
  const { g, r } = yap({ yuzey: 'acik', guc1: '1' });
  assert.equal(r.ilk, null);
  assert.equal(r.gunluk, null);
  assert.equal(uyarilar(g, r)[0].ne, 'hata');
  const b = yap({ guc1: '8', emis: '800' });
  assert.ok(b.r.isinir && !b.r.yeter && uyarilar(b.g, b.r)[0].ne === 'hata');
  assert.ok(uyarilar(...Object.values(yap({ guc1: '10' }))).some((u) => u.ne === 'uyari' && /sürede ısınmaz/.test(u.yazi)));
});

test('maliyet, eksik ve hatalı girdi', () => {
  const { r } = yap({ fiyat: '4,5' });
  yakin(r.maliyet, r.gunluk * 4.5, 1e-9, 'maliyet');
  assert.equal(yap().r.maliyet, null);
  assert.match(girdiler({ ...BASLANGIC, hacim1: '' }).hatalar[0], /Tank 1 hacmi yazılmamış/);
  assert.match(girdiler({ ...BASLANGIC, sicak1: '20', soguk: '25' }).hatalar[0], /yüksek olmalı/);
  assert.match(girdiler({ ...BASLANGIC, emis: '100', emisSicak: '70' }).hatalar[0], /en sıcak tank/);
  assert.equal(girdiler({ ...BASLANGIC, hacim2: '' }).hatalar.length, 0, 'kullanılmayan tank sorulmaz');
});

test('ısınma eğrisi hedefte biter', () => {
  const { g, r } = yap({ tank: '2', guc2: '6' });
  const e = isinmaEgrisi(g, r);
  assert.equal(e.sira, 1);
  assert.equal(e.noktalar.at(-1)[1], 50);
  yakin(e.noktalar.find(([, T]) => T >= 50)[0], r.tanklar[1].ilk, 0.04, 'süre');
  assert.equal(sureYaz(1.53), '1 sa 32 dk');
  assert.equal(sureYaz(2, 'en'), '2 h');
});
