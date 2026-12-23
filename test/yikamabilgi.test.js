/* Yıkama testinin kuralları */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ornekKayitlar } from '../js/ornek.js';
import { tablolar_ } from '../js/tablo.js';
import { ayarAl, benzerler, degisenler, karsilastir, kimyasalAdi, kimyasallar, makineTahmini, onerilenSonuc, oneriler, oranUyari, secimDegistir, sureHesap } from '../js/yikamabilgi.js';
import { surumEkle, uyar, yeniTest } from '../js/yikamaveri.js';

const yeni = (ek = {}, makineTipi = 'Tambur', model = 'VDL 50') => { const t = yeniTest({ firma: 'A', model, makineTipi, testTipi: 'Yıkama Kalitesi', tankSayisi: 2 }); Object.assign(t.surumler[0], ek); return t; };

test('çoklu seçim: "kusur yok" ötekilerle birlikte durmaz', () => {
  assert.equal(secimDegistir('', 'yag', 'yok'), 'yag');
  assert.equal(secimDegistir('yag', 'capak', 'yok'), 'yag,capak');
  assert.equal(secimDegistir('yag,capak', 'yok', 'yok'), 'yok');
  assert.equal(secimDegistir('yok', 'yag', 'yok'), 'yag');
  assert.equal(secimDegistir('yag,capak', 'yag', 'yok'), 'capak');
});

test('sonuç önerisi göz kontrolü ve mürekkep testinden', () => {
  const o = (s) => (onerilenSonuc(s) || {}).sonuc;
  assert.equal(o({}), undefined);
  assert.equal(o({ kusur: 'yok' }), 'uygun');
  assert.equal(o({ kusur: 'suLekesi' }), 'kismen');
  assert.equal(o({ kusur: 'suLekesi,yag' }), 'degil');
  assert.equal(o({ kusur: 'yok', sinirMurekkep: '38' }), undefined, 'mürekkep istenmiş ama ölçülmemiş');
  assert.equal(o({ kusur: 'yok', sinirMurekkep: '38', murekkep: '36' }), 'degil');
  assert.equal(o({ kusur: 'yok', sinirMurekkep: '38', murekkep: '38' }), 'uygun');
  assert.equal(o({ kusur: 'suLekesi', sinirMurekkep: '38', murekkep: '40' }), 'kismen');
  assert.equal(o({ murekkep: '40' }), undefined, 'sınır yoksa ölçüm tek başına karar değildir');
});

test('kimyasal: farklı yazılışlar birleşir, şüpheli oran söylenir', () => {
  const t = [yeni({ tanklar: [{ kimyasal: 'HAKUPUR 405' }, { kimyasal: 'HAKUPUR 405' }] }), yeni({ tanklar: [{ kimyasal: 'Hakupur  405' }, { kimyasal: '0' }, { kimyasal: 'BEKU MP-14' }] })];
  assert.deepEqual(kimyasallar(t), ['HAKUPUR 405', 'BEKU MP-14']);
  assert.equal(kimyasalAdi(' hakupur 405 ', kimyasallar(t)), 'HAKUPUR 405');
  assert.equal(kimyasalAdi('Yeni  ürün', kimyasallar(t)), 'Yeni ürün');
  assert.match(oranUyari('0.005'), /düşük/);
  assert.match(oranUyari('50'), /yüksek/);
  for (const v of ['', '0', '0.5', '5.71']) assert.equal(oranUyari(v), '');
});

test('makine tipi ve bant süresi', () => {
  assert.deepEqual(['KNV 90 12000', 'vdl 50', 'LYM 650', 'kbn 1B', 'XYZ', ''].map(makineTahmini), ['Konveyör', 'Tambur', 'Kabin', 'Kabin', '', '']);
  assert.equal(sureHesap({ bolge: '2' }, { bantHiz: '0,8' }), 2.5);
  assert.equal(sureHesap({ bolge: '2' }, {}), null);
  assert.equal(sureHesap({ bolge: '2' }, { bantHiz: '0' }), null);
});

test('sürüm farkı: birlikte değişen Hz ve devir tek ayardır', () => {
  const t = yeni({ tamburHz: '30', tamburDevir: '3', tanklar: [{ oran: '1.5' }, { oran: '0.5' }] });
  const a = t.surumler[0];
  const b = surumEkle(t, a);
  assert.deepEqual(degisenler(a, b), { ayar: [], sayi: 0, parca: false });
  Object.assign(b, { tamburHz: '20', tamburDevir: '2' });
  assert.equal(degisenler(a, b).sayi, 1);
  b.tanklar[0].oran = '3';
  const f = degisenler(a, b);
  assert.equal(f.sayi, 2);
  assert.deepEqual(f.ayar[0], { ad: 'Tank 1 oran', once: '%1,5', sonra: '%3' });
  a.parcaAd = 'Klips';
  b.parcaAd = 'Zincir';
  assert.ok(degisenler(a, b).parca);
  const k = karsilastir([a, b]);
  assert.deepEqual(k.find((x) => x.ad === 'Tank 1 oran').farkli, [false, true]);
  assert.ok(!k.some((x) => x.ad === 'Püskürtme basıncı'), 'boş satır yok');
});

test('yeni sürüm parçayı ve makine ayarını taşır, sonucu taşımaz', () => {
  const t = yeni({ parcaAd: 'Klips', kir: 'yag', vibrasyon: '3', sinirMurekkep: '38', kusur: 'yag', murekkep: '34' });
  const b = surumEkle(t, t.surumler[0]);
  assert.deepEqual([b.parcaAd, b.kir, b.vibrasyon, b.sinirMurekkep, b.kusur, b.murekkep], ['Klips', 'yag', '3', '38', undefined, undefined]);
  assert.ok(uyar(t, 'klips yağ'));
});

test('benzer test: yakın olan başta, uygun olmayan ve kendisi yok, eski kayıt notundan bulunur', () => {
  const ben = yeni({ parcaAd: 'Tuz kaplı klips', parcaMalzeme: 'celik', kir: 'yag,tuz', parcaGram: '30' });
  const yakin = yeni({ parcaAd: 'Klips', parcaMalzeme: 'celik', kir: 'yag', parcaGram: '28', sonuc: 'uygun' });
  const uzak = yeni({ parcaMalzeme: 'celik', sonuc: 'uygun' });
  const kotu = yeni({ parcaAd: 'Klips', parcaMalzeme: 'celik', kir: 'yag,tuz', sonuc: 'degil' });
  const eski = yeni({ notlar: '28 gramlık klips yıkandı.' });
  const ilgisiz = yeni({ parcaAd: 'Mil', parcaMalzeme: 'pirinc', sonuc: 'uygun' });
  const l = benzerler([ben, uzak, kotu, eski, ilgisiz, yakin], ben, ben.surumler[0]);
  assert.equal(l[0].test.id, yakin.id);
  assert.deepEqual(new Set(l.map((x) => x.test.id)), new Set([yakin.id, uzak.id, eski.id]));
  assert.deepEqual(benzerler([yakin], ben, {}), [], 'parça bilgisi yoksa aranmaz');
});

test('başka testin ayarı: parça ve sonuç durur, tanklar kopyadır', () => {
  const a = { parcaAd: 'A', sonuc: 'kismen', vibrasyon: '9', kurutmaTipi: 'normal', tanklar: [] };
  const k = { parcaAd: 'B', sonuc: 'uygun', tamburHz: '20', kurutmaTipi: 'hava', tanklar: [{ oran: '2' }] };
  ayarAl(a, k);
  assert.deepEqual([a.parcaAd, a.sonuc, a.vibrasyon, a.tamburHz, a.kurutmaTipi], ['A', 'kismen', '9', '20', 'hava']);
  assert.deepEqual(a.tanklar, k.tanklar);
  assert.notEqual(a.tanklar, k.tanklar);
  assert.ok(a.an.tanklar);
});

test('sonraki deneme yalnız anlamlı kuralı söyler', () => {
  const t = yeni();
  assert.deepEqual(oneriler(t, { kusur: 'yok', tanklar: [{}] }), []);
  assert.equal(oneriler(t, { kusur: 'suLekesi', tanklar: [{ su: 'sebeke' }] }).length, 1);
  assert.deepEqual(oneriler(t, { kusur: 'suLekesi', tanklar: [{ su: 'aritilmis' }] }), []);
  assert.match(oneriler(t, { kusur: 'capak', tanklar: [{}] })[0], /yavaşlatın/);
  assert.ok(!oneriler(yeni({}, 'Kabin'), { kusur: 'capak', tanklar: [{}] }).some((x) => /Tambur/.test(x)));
});

test('Excel yeni alanları yazar, satırlar başlıkla aynı uzunlukta', () => {
  const l = tablolar_(ornekKayitlar());
  for (const t of l) for (const s of t.satirlar) assert.equal(s.length, t.basliklar.length, t.ad);
  const i = l[0].basliklar.findIndex(([a]) => a === 'Kir');
  assert.ok(l[0].satirlar.some((s) => s[i] === 'Yağ; Talaş, çapak'));
});
