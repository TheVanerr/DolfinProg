/* Kapı (kapi/Kod.gs) taklit Google üzerinde; uygulamanın eşitlemesi de bu kapıyla denenir */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { sahteGithub, sahteKapi } from './sahte-google.js';
import { alanYaz, birlestir, metneCevir } from '../js/cekirdek.js';
import { depoKur } from '../js/depo.js';
import { gitKimligi, kapiKur } from '../js/kapi.js';
import { klasorAdi } from '../js/uygulamalar.js';
import { bellekYerel } from '../js/yerel.js';
import { ornekKayitlar } from '../js/ornek.js';
import { dosyalar, sonSurum, surumEkle, surumler, tankSayisiYaz, tankYaz, testKopyasi, uyar, yeniTest } from '../js/yikamaveri.js';

const SAHIP = 'sahip@example.com';
const olmadi = (y, kod) => { assert.equal(y.tamam, false); assert.equal(y.kod, kod, y.mesaj); };
const kayit = () => yeniTest({ firma: 'Örnek A', model: 'KBN 1', makineTipi: 'Kabin', testTipi: 'Kapasitif', tankSayisi: 2 });

/** Aynı kapıya bağlı bir cihaz */
function cihaz(k, oturum) {
  return depoKur({ yerel: bellekYerel(), cagir: kapiKur({ adres: 'x', anahtar: () => oturum, yenile() {}, getir: k.getir }), klasorAdi, gecikmeMs: 1e6 });
}

test('Kod.gs ve Tablo.gs Apps Script\'in tanımayabileceği yazımları kullanmaz', () => {
  for (const d of ['../kapi/Kod.gs', '../js/tablo.js']) {
    const kod = readFileSync(new URL(d, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '');
    assert.doesNotMatch(kod, /\?\.[a-zA-Z[(]|\?\?|\.at\(|replaceAll|Object\.hasOwn\(|structuredClone|TextEncoder/);
  }
});

test('kuran kişi koduyla girer; tanımsız adrese kod gitmez; oturumsuz ve yetkisiz istek geçmez', () => {
  const k = sahteKapi();
  assert.match(k.doGet(), /DolfinProg kapısı çalışıyor \(sürüm 1\).*GitHub anahtarı henüz girilmedi/);
  const y = k.kur();
  olmadi(k.cagir('kodIste', { eposta: 'baskasi@example.com' }), 'TANIMSIZ');
  olmadi(k.cagir('esitle', {}), 'OTURUM');
  olmadi(k.cagir('aktar', { oturum: `${y}x` }), 'OTURUM');
  k.cagir('kisiYaz', { oturum: y, eposta: 'okur@example.com', ad: 'Okur', yetki: 'okur' });
  const okur = k.gir('okur@example.com');
  olmadi(k.cagir('esitle', { oturum: okur, degisen: [kayit()] }), 'YETKI');
  olmadi(k.cagir('aktar', { oturum: okur }), 'YETKI');
});

test('herkese açık veri deposu kabul edilmez', () => {
  const k = sahteKapi({ github: sahteGithub({ gizli: false }) });
  assert.throws(() => k.kur(), /herkese açık/);
});

test('iki cihaz aynı testi değiştirir, ikisi de kalır; fotoğraf Drive\'a gider ve öbür cihazda açılır', async () => {
  const k = sahteKapi();
  const o = k.kur();
  const a = cihaz(k, o);
  const b = cihaz(k, o);
  const t = kayit();
  await a.projeEkle(t);
  assert.equal((await a.esitle()).durum, 'tamam');
  await b.esitle();
  assert.equal((await b.projeler()).length, 1);
  await a.projeDegistir(t.id, (x) => alanYaz(sonSurum(x), { notlar: 'Temiz' }));
  await b.projeDegistir(t.id, (x) => { alanYaz(sonSurum(x), { sonuc: 'uygun' }); surumEkle(x, sonSurum(x)); });
  const veri = new Uint8Array(700000).map((_, i) => i % 251);
  await a.fotoEkle(t.id, { id: 'f1', surumId: sonSurum(t).id, ad: 'parca.jpg', uzanti: 'jpg', tip: 'image/jpeg', boyut: veri.length, kucuk: true, olusturma: '2026-01-01T10:00:00.000Z' }, veri.buffer, new Uint8Array([1, 2, 3]).buffer);
  for (const d of [a, b, a]) assert.equal((await d.esitle()).durum, 'tamam');
  for (const d of [a, b]) {
    const son = await d.proje(t.id);
    assert.equal(surumler(son).length, 2);
    assert.equal(surumler(son)[0].notlar, 'Temiz');
    assert.equal(surumler(son)[0].sonuc, 'uygun');
  }
  assert.match(k.drive.yollar()[0], /^DolfinProg\/Yıkama Testi - Örnek A KBN 1\/.*parca\.jpg$/);
  const f = dosyalar(await b.proje(t.id))[0];
  assert.deepEqual(new Uint8Array(await b.orijinal(t.id, f)), veri);
  assert.deepEqual([...new Uint8Array(await b.kucuk(t.id, f))], [1, 2, 3]);
});

test('kapının birleştirmesi uygulamanınkiyle aynıdır', () => {
  const k = sahteKapi();
  const [a, b] = [ornekKayitlar()[0], ornekKayitlar()[0]];
  b.id = a.id;
  alanYaz(a, { firma: 'X' });
  alanYaz(sonSurum(b), { notlar: null });
  assert.equal(metneCevir(JSON.parse(k.calistir(`JSON.stringify(birlestir_(${JSON.stringify(a)}, ${JSON.stringify(b)}))`))), metneCevir(birlestir(a, b)));
});

test('haftalık aktarım: tetik bir kez kurulur, Excel ve yedek yazılır, aynı gün yenilenir', async () => {
  const k = sahteKapi();
  const o = k.kur();
  const a = cihaz(k, o);
  const [x, y] = ornekKayitlar();
  alanYaz(sonSurum(x), { notlar: 'İki <satır> & "tırnak" 😀 \u0001\nson' });
  await a.projeEkle(x);
  await a.projeEkle(y);
  const silinen = kayit();
  await a.projeEkle({ ...silinen, silindi: true });
  await a.esitle();
  k.calistir('denetle(); denetle();');
  assert.deepEqual(k.tetikler, ['haftalik']);
  k.calistir('haftalik()');
  const r = k.cagir('aktar', { oturum: o });
  assert.ok(r.tamam, r.mesaj);
  assert.equal(r.aktarim.kayit, 2);
  const yollar = k.drive.yollar();
  assert.equal(yollar.length, 2);
  assert.ok(yollar.every((p) => p.startsWith('DolfinProg/Haftalık Aktarım/')));
  const [excel, yedek] = ['.xlsx', '.json'].map((u) => [...k.drive.dosyalar.values()].find((f) => f.name.endsWith(u)).veri);
  assert.equal(JSON.parse(yedek).kayitlar.length, 3);
  assert.equal(excel.subarray(0, 2).toString(), 'PK');
  if (process.env.EXCEL) writeFileSync(process.env.EXCEL, excel);
  k.drive.kopuk = true;
  assert.throws(() => k.calistir('haftalik()'), /Drive/); // hata yutulmaz: Google sahibine haber verir
});

test('yıkama kaydı: sürüm ayarları taşır sonucu taşımaz, tanklar tek tek yazılır, kopya bağımsızdır', () => {
  const [t] = ornekKayitlar();
  const kaynak = sonSurum(t);
  const s = surumEkle(t, kaynak);
  assert.equal(s.no, 3);
  assert.equal(s.sonuc, undefined);
  assert.deepEqual(s.tanklar, kaynak.tanklar);
  tankYaz(s, 0, 'sicaklik', '75');
  assert.equal(kaynak.tanklar[0].sicaklik, '60');
  tankSayisiYaz(s, 3);
  assert.equal(s.tanklar.length, 3);
  const c = testKopyasi(t, kaynak, { firma: 'Yeni' });
  assert.equal(surumler(c).length, 1);
  assert.notEqual(c.id, t.id);
  assert.ok(uyar(t, 'örnek KBN') && uyar(t, 'pas onleyici') && !uyar(t, 'yokboyle'));
});

test('depodaki dosya kimliği Git\'inkiyle aynı', async () => {
  const d = path.join(mkdtempSync(path.join(os.tmpdir(), 'dp-')), 'a');
  writeFileSync(d, metneCevir(kayit()));
  assert.equal(await gitKimligi(readFileSync(d, 'utf8')), spawnSync('git', ['hash-object', '--no-filters', d], { encoding: 'utf8' }).stdout.trim());
});

test('çevrimdışı çalışma: her program dosyası sw.js listesindedir', () => {
  const kok = path.resolve(import.meta.dirname, '..');
  const sw = readFileSync(path.join(kok, 'sw.js'), 'utf8');
  for (const k of ['js', 'css', 'assets']) for (const d of readdirSync(path.join(kok, k))) assert.ok(sw.includes(`'${k}/${d}'`), `${k}/${d} listede yok`);
});
