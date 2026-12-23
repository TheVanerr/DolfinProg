/* Yıkama testinin kuralları: seçenekler, sonuç önerisi, sürüm karşılaştırma, benzer test, sonraki deneme. Tarayıcıya bağlı değildir.
   Seçeneklerin adları üç dilde js/tablo.js'tedir (Excel de kullanır). Çoklu seçimler kayıtta virgüllü yazıdır: "yag,talas". */

import { alanYaz, sade } from './cekirdek.js';
import { KIR_, KURUTMA_, KUSUR_, MALZEME_, sureHesap_ as sureHesap, surumler_ as surumler } from './tablo.js';

export { KIR_ as KIR, KURUTMA_ as KURUTMA, KUSUR_ as KUSUR, MALZEME_ as MALZEME, sureHesap };
export const MUREKKEP = [30, 32, 34, 36, 38, 40, 42, 44];
export const dolu = (v) => v !== undefined && v !== null && String(v).trim() !== '';
const sayi = (v) => (dolu(v) ? Number(String(v).replace(',', '.')) : NaN);
const yaz = (v, birim = '') => (dolu(v) ? `${String(v).replace('.', ',')}${birim && ` ${birim}`}` : '–');

/* ── Çoklu seçim ── */

export const secili = (v) => String(v || '').split(',').filter(Boolean);
/** Seçime ekler ya da çıkarır; tek: ötekilerle birlikte olamayan değer ("kusur yok") */
export function secimDegistir(v, k, tek) {
  const l = secili(v);
  if (l.includes(k)) return l.filter((x) => x !== k).join(',');
  return k === tek ? k : [...l.filter((x) => x !== tek), k].join(',');
}
export const adlari = (v, liste) => secili(v).map((k) => (liste[k] ? liste[k][0] : k));

/* ── Makine ── */

const ON_EK = { VDL: 'Tambur', KNV: 'Konveyör', LYM: 'Kabin', KBN: 'Kabin', RTS: 'Kabin' };
/** Modelin adından makine tipi; tanınmıyorsa '' */
export const makineTahmini = (model) => ON_EK[String(model || '').trim().slice(0, 3).toLocaleUpperCase('en')] || '';

/* ── Kimyasal ── */

const kimyasalAnahtar = (ad) => sade(ad).replace(/[^a-z0-9]+/g, '');
/** Kayıtlardaki kimyasallar, en çok kullanılan başta; aynı ürünün farklı yazılışlarından en sık olanı */
export function kimyasallar(testler) {
  const m = new Map();
  for (const t of testler) for (const s of surumler(t)) for (const k of s.tanklar || []) {
    const ad = String(k.kimyasal || '').replace(/\s+/g, ' ').trim();
    const a = kimyasalAnahtar(ad);
    if (!/[a-z]/.test(a)) continue;
    if (!m.has(a)) m.set(a, new Map());
    m.get(a).set(ad, (m.get(a).get(ad) || 0) + 1);
  }
  const top = (x) => [...x.values()].reduce((a, b) => a + b, 0);
  return [...m.values()].sort((a, b) => top(b) - top(a)).map((x) => [...x].sort((a, b) => b[1] - a[1])[0][0]);
}
/** Yazılan ad bilinen bir ürünse onun yazılışı */
export function kimyasalAdi(ad, bilinen) {
  const temiz = String(ad || '').replace(/\s+/g, ' ').trim();
  return bilinen.find((b) => kimyasalAnahtar(b) === kimyasalAnahtar(temiz)) || temiz;
}
/** Oranda büyük olasılıkla yazım hatası */
export function oranUyari(oran) {
  const v = sayi(oran);
  if (v > 0 && v < 0.1) return `%${yaz(oran)} çok düşük görünüyor. Doğru mu?`;
  return v > 15 ? `%${yaz(oran)} çok yüksek görünüyor. Doğru mu?` : '';
}

/* ── Sonuç önerisi ── */

const AGIR = ['yag', 'capak', 'ic'];
/** Göz kontrolü ve mürekkep testinden; ikisi de yoksa null */
export function onerilenSonuc(s) {
  const k = secili(s.kusur);
  const [olcum, sinir] = [sayi(s.murekkep), sayi(s.sinirMurekkep)];
  if (olcum < sinir) return { sonuc: 'degil', neden: `mürekkep ${yaz(s.murekkep)}, istenen ${yaz(s.sinirMurekkep)} mN/m` };
  if (k.some((x) => AGIR.includes(x))) return { sonuc: 'degil', neden: adlari(s.kusur, KUSUR_).join(', ').toLocaleLowerCase('tr') };
  if (k.length && !k.includes('yok')) return { sonuc: 'kismen', neden: adlari(s.kusur, KUSUR_).join(', ').toLocaleLowerCase('tr') };
  if (sinir > 0 && Number.isNaN(olcum)) return null; // müşteri mürekkep istiyor, ölçülmemiş
  if (k.includes('yok')) return { sonuc: 'uygun', neden: sinir > 0 ? `kusur yok, mürekkep ${yaz(s.murekkep)} mN/m` : 'gözle kusur yok' };
  return olcum >= sinir ? { sonuc: 'uygun', neden: `mürekkep ${yaz(s.murekkep)}, istenen ${yaz(s.sinirMurekkep)} mN/m` } : null;
}

/* ── Karşılaştırma ── */

const SU = { sebeke: 'şebeke', aritilmis: 'arıtılmış' };
/** Sürümün satırları: { ad, deger, tur: 'parca' | 'ayar' | 'sonuc', grup }. Aynı gruptakiler tek ayar sayılır (Hz ile devir birlikte değişir) */
function satirlar(s, tankSayisi) {
  const l = [];
  const ek = (tur, ad, deger, grup) => l.push({ tur, ad, deger, grup: grup || ad });
  ek('parca', 'Parça', s.parcaAd || '–');
  ek('parca', 'Malzeme', s.parcaMalzeme ? MALZEME_[s.parcaMalzeme][0] : '–');
  ek('parca', 'Parça ağırlığı', yaz(s.parcaGram, 'g'));
  ek('parca', 'Kir', adlari(s.kir, KIR_).join(', ') || '–');
  for (let i = 0; i < tankSayisi; i += 1) {
    const t = (s.tanklar || [])[i];
    const x = t || {};
    const T = `Tank ${i + 1}`;
    ek('ayar', `${T} kimyasal`, x.kimyasal ? x.kimyasal.replace(/\s+/g, ' ').toLocaleUpperCase('tr') : '–');
    ek('ayar', `${T} oran`, dolu(x.oran) ? `%${yaz(x.oran)}` : '–');
    ek('ayar', `${T} sıcaklık`, yaz(x.sicaklik, '°C'));
    ek('ayar', `${T} süre`, yaz(dolu(x.sure) || !t ? x.sure : sureHesap(x, s), 'dk'), !dolu(x.sure) && sureHesap(x, s) ? 'Hız' : '');
    ek('ayar', `${T} su`, t ? SU[x.su || 'sebeke'] || x.su : '–');
  }
  for (const [ad, alan, birim, grup] of [['Tambur ya da bant frekansı', 'tamburHz', 'Hz', 'Hız'], ['Tambur devri', 'tamburDevir', 'dev/dk', 'Hız'], ['Bant hızı', 'bantHiz', 'm/dk', 'Hız'], ['Sepet frekansı', 'sepetHz', 'Hz', 'Hız'], ['Sepet devri', 'sepetDevir', 'dev/dk', 'Hız'], ['Püskürtme basıncı', 'basinc', 'bar'], ['Vibrasyon', 'vibrasyon', 's'], ['Yükleme', 'kgSaat', 'kg/saat'], ['Kurutma sıcaklığı', 'kurutmaSicaklik', '°C'], ['Kurutma süresi', 'kurutmaSure', 'dk']]) ek('ayar', ad, yaz(s[alan], birim), grup);
  ek('ayar', 'Kurutma tipi', (KURUTMA_[s.kurutmaTipi || 'normal'] || [s.kurutmaTipi])[0]);
  ek('sonuc', 'Göz kontrolü', adlari(s.kusur, KUSUR_).join(', ') || '–');
  ek('sonuc', 'Mürekkep testi', yaz(s.murekkep, 'mN/m'));
  ek('sonuc', 'Kalan kir', yaz(s.kirlilik, 'mg'));
  ek('sonuc', 'En büyük partikül', yaz(s.partikul, 'µm'));
  return l;
}

/** Bütün sürümler yan yana: [{ ad, tur, degerler: [yazı], farkli: [öncekinden farklı mı] }]; hiçbirinde yazılmamış satır düşer */
export function karsilastir(liste) {
  const n = Math.max(0, ...liste.map((s) => (s.tanklar || []).length));
  const l = liste.map((s) => satirlar(s, n));
  return (l[0] || []).map(({ ad, tur }, i) => { const degerler = l.map((x) => x[i].deger); return { ad, tur, degerler, farkli: degerler.map((d, j) => j > 0 && d !== degerler[j - 1]) }; }).filter((r) => r.degerler.some((d) => d !== '–'));
}

/** İki sürüm arasında ne değişti. @returns { ayar: [{ ad, once, sonra }], sayi: değişen ayrı ayar sayısı, parca: parça değişti mi } */
export function degisenler(once, sonra) {
  const n = Math.max((once.tanklar || []).length, (sonra.tanklar || []).length);
  const b = satirlar(sonra, n);
  const l = satirlar(once, n).map((x, i) => ({ ...x, once: x.deger, sonra: b[i].deger, grup: b[i].grup })).filter((x) => x.once !== x.sonra && x.tur !== 'sonuc');
  const ayar = l.filter((x) => x.tur === 'ayar');
  return { ayar: ayar.map(({ ad, once: o, sonra: s }) => ({ ad, once: o, sonra: s })), sayi: new Set(ayar.map((x) => x.grup)).size, parca: l.some((x) => x.tur === 'parca' && x.once !== '–') };
}

/* ── Benzer testler ── */

const ORAN = (a, b) => Math.max(a, b) / Math.min(a, b);
/** Parça bilgisine en yakın sürümler, en iyi başta. Uygun olmayan çıkmaz; bir testten en çok bir sürüm.
    @returns [{ test, surum, puan, nedenler: [yazı] }] */
export function benzerler(testler, test, s, kac = 3) {
  const kelime = [...new Set(sade(s.parcaAd).split(/[^a-z0-9]+/).filter((k) => k.length > 3))];
  const kir = secili(s.kir);
  if (!kelime.length && !kir.length && !s.parcaMalzeme) return [];
  const sonucPuani = { uygun: 2, kismen: 0.5 };
  return testler.filter((t) => t.id !== test.id && !t.silindi).map((t) => surumler(t).filter((x) => x.sonuc !== 'degil').map((x) => {
    const nedenler = [];
    let puan = 0;
    const ek = (p, neden) => { puan += p; nedenler.push(neden); };
    const metin = sade(`${x.parcaAd || ''} ${x.notlar || ''}`);
    const ortak = kelime.filter((k) => metin.includes(k));
    if (ortak.length) ek(2, `“${ortak.join(' ')}”`);
    if (s.parcaMalzeme && x.parcaMalzeme === s.parcaMalzeme) ek(2, MALZEME_[s.parcaMalzeme][0].toLocaleLowerCase('tr'));
    const ortakKir = kir.filter((k) => secili(x.kir).includes(k));
    if (ortakKir.length) ek(2 * ortakKir.length, adlari(ortakKir.join(','), KIR_).join(', ').toLocaleLowerCase('tr'));
    if (sayi(s.parcaGram) > 0 && sayi(x.parcaGram) > 0 && ORAN(sayi(s.parcaGram), sayi(x.parcaGram)) <= 2.5) ek(1, `${yaz(x.parcaGram)} g`);
    if (!puan) return null;
    if (s.parcaDelik === 'evet' && x.parcaDelik === 'evet') ek(1, 'kör delikli');
    if (t.makineTipi === test.makineTipi) ek(1, t.makineTipi.toLocaleLowerCase('tr'));
    return { test: t, surum: x, puan: puan + (sonucPuani[x.sonuc] || 0), nedenler };
  }).filter(Boolean).sort((a, b) => b.puan - a.puan || b.surum.no - a.surum.no)[0]).filter((x) => x && x.puan >= 2)
    .sort((a, b) => b.puan - a.puan || String(b.surum.tarih).localeCompare(String(a.surum.tarih))).slice(0, kac);
}

const MAKINE_AYARI = ['kurutmaSicaklik', 'kurutmaSure', 'kurutmaTipi', 'tamburHz', 'tamburDevir', 'sepetHz', 'sepetDevir', 'vibrasyon', 'bantHiz', 'basinc', 'kgSaat'];
/** Başka testin ayarları bu sürüme: parça bilgisi ve sonuçlar değişmez, kaynakta boş olan ayar dokunulmadan kalır */
export function ayarAl(surum, kaynak) {
  const v = Object.fromEntries(MAKINE_AYARI.filter((a) => dolu(kaynak[a])).map((a) => [a, kaynak[a]]));
  if ((kaynak.tanklar || []).length) v.tanklar = structuredClone(kaynak.tanklar);
  return alanYaz(surum, v);
}

/* ── Sonraki deneme ── */

/** Kullanıcının kendi testlerinden çıkan kurallar. Yeni kural eklenirken denenmiş olması aranır, tahmin yazılmaz.
    kusur: hangi kusurda · uygun(test, sürüm): bu makinede ve ayarda anlamlı mı */
const KURALLAR = [
  { kusur: ['suLekesi'], uygun: (t, s) => (s.tanklar || []).length > 0 && s.tanklar.at(-1).su !== 'aritilmis', yazi: 'Durulamayı arıtılmış suyla yapın.' },
  { kusur: ['capak', 'ic'], uygun: (t) => t.makineTipi === 'Tambur', yazi: 'Tamburu yavaşlatın. Önceki testlerinizde iç kısımlar daha iyi temizlendi.' },
  { kusur: ['yag', 'capak', 'ic'], uygun: (t, s) => (s.tanklar || []).length > 0, yazi: 'Yıkama tankında kimyasal oranını artırın. Önceki testlerinizde kaliteyi biraz artırdı.' },
  { kusur: ['yag', 'capak', 'ic'], uygun: (t, s) => (s.tanklar || []).length > 1 && dolu(s.tanklar.at(-1).kimyasal), yazi: 'Durulama tankında kimyasal oranını artırın. Önceki testlerinizde kaliteyi artırdı.' }
];
export const oneriler = (test, s) => KURALLAR.filter((k) => secili(s.kusur).some((x) => k.kusur.includes(x)) && k.uygun(test, s)).map((k) => k.yazi);
