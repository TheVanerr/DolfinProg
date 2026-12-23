/* Yıkama testinin kaydı. Tarayıcıya bağlı değildir.
   Test  = { id, uygulama: 'yikama', firma, model, makineTipi ('Kabin' | 'Tambur' | 'Konveyör'), testTipi ('Yıkama Kalitesi' | 'Kapasitif'), olusturma, silindi, surumler: [], fotograflar: [] }
   Sürüm = { id, no, tarih ("2026-03-06T10:21"), tanklar: [{ kimyasal, sicaklik, hacim, oran, su, sure, bolge (konveyörde bölge boyu, m) }], kurutmaSicaklik, kurutmaSure, kurutmaTipi,
             tamburHz (tambur, bant), tamburDevir, vibrasyon (s), kgSaat (tambur), bantHiz (konveyör, m/dk), sepetHz, sepetDevir, basinc (kabin),
             parcaAd, parcaMalzeme, parcaGram, parcaOlcu, parcaDelik ('evet'), kir, sinirMurekkep, kusur (göz kontrolü); kir ve kusur virgüllü: js/yikamabilgi.js, hedef, yikanan (kapasitif), sonuc, murekkep, kirlilik, partikul, notlar, olusturma, silindi }
   Dosya = { id, surumId, ad, uzanti, tip, boyut, en, boy, kucuk, asama ('once' | 'sonra'), olusturma, silindi, drive, sha256 } */

import { alanYaz, dosyaKimligi, kayitKimligi, sade, simdi } from './cekirdek.js';
import { surumler_ as surumler } from './tablo.js';
import { adlari, KIR, KUSUR, MALZEME } from './yikamabilgi.js';

export { surumler };
export const MAKINE = ['Kabin', 'Tambur', 'Konveyör'];
export const TEST_TIPI = ['Yıkama Kalitesi', 'Kapasitif'];
export const TANK_EN = 6;
export const bosTank = () => ({ kimyasal: '', sicaklik: '', hacim: '', oran: '', su: 'sebeke', sure: '' });

/** Yerel saatle "2026-03-06T10:21" */
export function simdiYerel(d = new Date()) {
  const iki = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}T${iki(d.getHours())}:${iki(d.getMinutes())}`;
}

const yeniSurumKaydi = (no, alanlar) => { const an = simdi(); return { id: kayitKimligi(an), no, tarih: simdiYerel(), olusturma: an, ...alanlar }; };

export function yeniTest({ firma, model, makineTipi, testTipi, tankSayisi }) {
  return {
    id: dosyaKimligi(`${firma} ${model}`), uygulama: 'yikama', firma, model, makineTipi, testTipi, olusturma: simdi(), fotograflar: [],
    surumler: [yeniSurumKaydi(1, { tanklar: Array.from({ length: tankSayisi }, bosTank), kurutmaTipi: 'normal' })]
  };
}

/** Ayarlar kopyalanır; sonuçlar ve notlar her sürümün kendisine aittir */
const AYARLAR = ['tanklar', 'kurutmaSicaklik', 'kurutmaSure', 'kurutmaTipi', 'tamburHz', 'tamburDevir', 'sepetHz', 'sepetDevir', 'vibrasyon', 'kgSaat', 'bantHiz', 'basinc', 'hedef',
  'parcaAd', 'parcaMalzeme', 'parcaGram', 'parcaOlcu', 'parcaDelik', 'kir', 'sinirMurekkep'];
const ayarlari = (s) => structuredClone(Object.fromEntries(AYARLAR.filter((a) => s[a] !== undefined && s[a] !== null).map((a) => [a, s[a]])));

/** @returns eklenen sürüm */
export function surumEkle(test, kaynak) {
  const s = yeniSurumKaydi(Math.max(0, ...surumler(test).map((x) => x.no)) + 1, ayarlari(kaynak));
  test.surumler.push(s);
  return s;
}

/** Başka bir test olarak kopyası: yalnız o sürümün ayarları, V1 */
export function testKopyasi(test, kaynak, alanlar) {
  const t = yeniTest({ ...test, tankSayisi: 0, ...alanlar });
  t.surumler = [yeniSurumKaydi(1, ayarlari(kaynak))];
  return t;
}

/** Tek bir tankın tek alanı: öteki tanklarda başka cihazın yazdığı durur */
export function tankYaz(surum, sira, alan, deger) {
  const tanklar = structuredClone(surum.tanklar || []);
  if (!tanklar[sira] || (tanklar[sira][alan] || '') === deger) return;
  tanklar[sira][alan] = deger;
  alanYaz(surum, { tanklar });
}
export function tankSayisiYaz(surum, sayi) {
  const eski = surum.tanklar || [];
  if (eski.length !== sayi) alanYaz(surum, { tanklar: Array.from({ length: sayi }, (_, i) => structuredClone(eski[i]) || bosTank()) });
}

export const dosyalar = (test, surumId) => test.fotograflar.filter((f) => !f.silindi && (!surumId || f.surumId === surumId))
  .sort((a, b) => a.olusturma.localeCompare(b.olusturma) || a.id.localeCompare(b.id));
export const sonSurum = (test) => surumler(test).at(-1) || null;
export const sonTarih = (test) => surumler(test).reduce((son, s) => (String(s.tarih) > son ? s.tarih : son), '');

/** Aramadaki her kelime testin bilgisinde, kimyasalında ya da notunda geçmeli */
export function uyar(test, sorgu) {
  const metin = sade([test.firma, test.model, test.makineTipi, test.testTipi, ...surumler(test).flatMap((s) => [s.notlar, s.parcaAd, ...adlari(s.parcaMalzeme, MALZEME), ...adlari(s.kir, KIR), ...adlari(s.kusur, KUSUR), ...(s.tanklar || []).map((t) => t.kimyasal)])].join(' '));
  return sade(sorgu).split(/\s+/).every((k) => metin.includes(k));
}
