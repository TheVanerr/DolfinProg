/* PDF raporları: üç dilde, her uygulamada, sınır durumlarında */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BASLANGIC as HAVA } from '../js/havahesap.js';
import { BASLANGIC as KAPAK, girdiler as kapakGirdi, hesapla as kapakHesap } from '../js/kapakhesap.js';
import { BASLANGIC as POMPA, coz, girdiler } from '../js/pompahesap.js';
import { KAYNAKLAR, POMPALAR } from '../js/pompaveri.js';
import { raporYaz } from '../js/rapor.js';
import { BASLANGIC as ISI, girdiler as isiGirdi, hesapla as isiHesap } from '../js/isihesap.js';
import { ornekKayitlar } from '../js/ornek.js';
import { havaRaporu } from '../js/raporhava.js';
import { kapakRaporu } from '../js/raporkapak.js';
import { isiRaporu } from '../js/raporisi.js';
import { yikamaRaporu } from '../js/raporyikama.js';
import { pompaRaporu } from '../js/raporpompa.js';
import { yaziTipi } from '../js/pdf.js';

const oku = (d) => new Uint8Array(readFileSync(path.resolve(import.meta.dirname, '..', d)));
const kaynak = { normal: oku('assets/rapor-normal.ttf'), kalin: oku('assets/rapor-kalin.ttf') };
const pompa = (dil, ek = {}, model = 'ESHE 32-200/30') => { const k = { ...POMPA, ...ek }; const { g } = girdiler(k); const p = POMPALAR.find((x) => x.model === model); return pompaRaporu({ g, pompa: p, r: coz(g, p), k, kaynak: KAYNAKLAR.find((x) => x.id === p.kaynak) }, dil); };
const kapak = (dil, ek = {}) => { const { g } = kapakGirdi({ ...KAPAK, ...ek }); return kapakRaporu({ g, r: kapakHesap(g) }, dil); };
const isi = (dil, ek = {}) => { const { g } = isiGirdi({ ...ISI, ...ek }); return isiRaporu({ g, r: isiHesap(g) }, dil); };
/** Örnek kaydın kendi yazıları (firma, kimyasal) çevrilmez: burada Türkçe harfsizdir */
const yikama = (dil, { sira = 0, bos, ...ek } = {}) => { const t = structuredClone(ornekKayitlar()[sira]); t.firma = 'Firma'; for (const s of t.surumler) s.parcaAd = 'M8'; for (const s of t.surumler) for (const k of s.tanklar) k.kimyasal = 'Deterjan'; const s = t.surumler.at(-1); if (bos) { for (const a of Object.keys(s)) if (!['id', 'no', 'tarih', 'tanklar'].includes(a)) delete s[a]; s.tanklar = [{}]; } return yikamaRaporu({ test: t, surum: s, ...ek }, dil); };
const YAPAN = { isi, yikama, pompa, hava: (dil, ek = {}) => havaRaporu({ ...HAVA, ...ek }, dil), kapak };
const yazilar = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(yazilar) : v && typeof v === 'object' ? Object.values(v).flatMap(yazilar) : []);

test('raporda boş, çevrilmemiş ya da çizilemeyen yazı yok', () => {
  const harf = yaziTipi(kaynak.normal).harf;
  const kalin = yaziTipi(kaynak.kalin).harf;
  const cok = { isi: [{}, { tank: '4', yuzey: 'acik', emis: '900', kalinlik: '30', fiyat: '4', guc2: '1', malzeme: 'aluminyum' }, { guc1: '1' }], yikama: [{ hepsi: true, not: 'Not' }, { sira: 1 }, { bos: true }], pompa: [{}, { sicaklik: '92', emisCap: '29.7' }], hava: [{}, { kip: 'hedef' }, { boruCap: '32', kolCap: '40', kolBoy: '1' }], kapak: [{}, { karsi: '120', baski: '500', yon: 'ceker', sureAc: '1.5' }] };
  for (const [ad, yap] of Object.entries(YAPAN)) for (const ek of cok[ad]) {
    const l = ['tr', 'en', 'de'].map((d) => yazilar(yap(d, ek)));
    assert.ok(l[0].length === l[1].length && l[1].length === l[2].length, ad);
    for (const [i, y] of l.entries()) for (const m of y) {
      assert.doesNotMatch(m, /undefined|NaN|Infinity|null|\[object/, `${ad}: ${m}`);
      for (const x of m) assert.ok(harf.has(x.codePointAt(0)) && kalin.has(x.codePointAt(0)), `${ad}: "${x}" yazı tipinde yok (${m})`);
      if (i) assert.doesNotMatch(m, /[ğışĞİŞ]/, `${ad} çevrilmemiş: ${m}`);
    }
  }
});

test('PDF yapısı: nesne adresleri doğru, her dil kendi sayfasından başlar', async () => {
  for (const yap of Object.values(YAPAN)) {
    const b = await raporYaz(['tr', 'en', 'de'].map((dil) => ({ ...yap(dil), dil, proje: 'Örnek Şti. ğüşiöçİ', not: 'Satır 1\nSatır 2' })), kaynak);
    const m = Buffer.from(b).toString('latin1');
    assert.ok(m.startsWith('%PDF-1.7') && m.endsWith('%%EOF\n'));
    const xref = Number(m.match(/startxref\n(\d+)/)[1]);
    assert.equal(m.slice(xref, xref + 4), 'xref');
    [...m.slice(xref).matchAll(/(\d{10}) 00000 n/g)].forEach(([, y], i) => assert.ok(m.startsWith(`${i + 1} 0 obj`, Number(y))));
    assert.ok(Number(m.match(/\/Count (\d+)/)[1]) >= 3);
  }
});

test('yıkama raporu: testin iç notu kendiliğinden girmez, fotoğraf bütün dillerde bir kez gömülür', async () => {
  const [t] = ornekKayitlar();
  const s = t.surumler.at(-1);
  assert.ok(s.notlar && !yazilar(yikamaRaporu({ test: t, surum: s, hepsi: true }, 'tr')).some((m) => m.includes(s.notlar)));
  const foto = { veri: new Uint8Array([255, 216, 255, 217]), en: 1400, boy: 1050, asama: 'sonra' };
  const dik = { ...foto, en: 1050, boy: 1400, asama: 'once' };
  const b = await raporYaz(['tr', 'en', 'de'].map((dil) => ({ ...yikamaRaporu({ test: t, surum: s, fotolar: [foto, dik, dik] }, dil), dil, proje: 'x'.repeat(160) })), kaynak);
  assert.equal(Buffer.from(b).toString('latin1').match(/\/Subtype\/Image/g).length, 2);
});
