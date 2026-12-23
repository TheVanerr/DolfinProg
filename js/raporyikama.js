/* Yıkama testinin müşteri raporu, üç dilde. Yalnız yazılmış alanlar basılır. Düzen js/rapor.js */

import { sayici, secici } from './dil.js';
import { karisim_ as karisim } from './tablo.js';
import { KIR, KURUTMA, KUSUR, MALZEME, secili, sureHesap } from './yikamabilgi.js';
import { surumler } from './yikamaveri.js';

const SONUC = { uygun: ['Uygun', 'Passed', 'Bestanden'], kismen: ['Kısmen uygun', 'Partly passed', 'Teilweise bestanden'], degil: ['Uygun değil', 'Not passed', 'Nicht bestanden'] };
const RENK = { uygun: ['#12693a', '#e9f6ee'], kismen: ['#8a5a00', '#fff3d6'], degil: ['#b80000', '#fff1f1'] };
const SU = { sebeke: ['şebeke', 'mains', 'Stadtwasser'], aritilmis: ['arıtılmış', 'treated', 'aufbereitet'] };
const MAKINE = { Kabin: ['Kabin', 'Cabin', 'Kabine'], Tambur: ['Tambur', 'Drum', 'Trommel'], 'Konveyör': ['Konveyör', 'Conveyor', 'Förderer'] };
const TEST = { 'Yıkama Kalitesi': ['Yıkama kalitesi', 'Cleaning quality', 'Reinigungsqualität'], Kapasitif: ['Kapasite', 'Capacity', 'Kapazität'] };

/** @param not müşteriye giden not (boşsa yok) · hepsi: öteki sürümler karşılaştırma tablosunda · fotolar: [{ veri, en, boy, asama }] JPEG */
export function yikamaRaporu({ test, surum, not = '', hepsi = false, fotolar = [] }, dil) {
  const c = secici(dil);
  const n = sayici(dil);
  const cevir = (l, v) => (l[v] ? c(...l[v]) : String(v || ''));
  const dolu = (v) => v !== undefined && v !== null && String(v).trim() !== '';
  const sayi = (v) => { const x = Number(String(v).replace(',', '.')); return Number.isFinite(x) ? n(x, 4, true) : String(v); };
  const yaz = (v, birim = '') => (dolu(v) ? `${sayi(v)}${birim && ` ${birim}`}` : '–');
  const satirlar = (l) => l.filter(([, v]) => dolu(v)).map(([ad, v, birim, hazir]) => [ad, hazir ? v : yaz(v, birim)]);
  const hepsiCevir = (l, v) => secili(v).map((k) => cevir(l, k)).join(', ');
  const makine = test.makineTipi;
  const kapasite = test.testTipi === 'Kapasitif';
  const tarih = (t) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(t || ''); return m ? (dil === 'en' ? `${m[3]}/${m[2]}/${m[1]}` : `${m[3]}.${m[2]}.${m[1]}`) : '–'; };
  const oran = kapasite && Number(surum.hedef) > 0 && dolu(surum.yikanan) ? (Number(surum.yikanan) / Number(surum.hedef)) * 100 : null;
  const AD = { murekkep: c('Mürekkep testi', 'Surface tension (test ink)', 'Oberflächenspannung (Testtinte)'), kirlilik: c('Kalan kir', 'Residual dirt', 'Restschmutz'), partikul: c('En büyük partikül', 'Largest particle', 'Größter Partikel') };
  const tanklar = surum.tanklar || [];
  const parca = satirlar([[c('Parça', 'Part', 'Teil'), surum.parcaAd, '', true], [c('Malzeme', 'Material', 'Werkstoff'), hepsiCevir(MALZEME, surum.parcaMalzeme), '', true], [c('Ağırlık', 'Weight', 'Gewicht'), surum.parcaGram, 'g'], [c('Ölçü', 'Size', 'Abmessung'), surum.parcaOlcu, '', true], [c('Kör delik', 'Blind holes', 'Sacklöcher'), surum.parcaDelik === 'evet' ? c('var', 'yes', 'ja') : '', '', true], [c('Kir', 'Contamination', 'Verschmutzung'), hepsiCevir(KIR, surum.kir), '', true]]);
  const sonuclar = satirlar([[c('Göz kontrolü', 'Visual inspection', 'Sichtprüfung'), hepsiCevir(KUSUR, surum.kusur), '', true], [AD.murekkep, surum.murekkep, 'mN/m'], [c('İstenen en az', 'Required minimum', 'Gefordertes Minimum'), surum.sinirMurekkep, 'mN/m'], [AD.kirlilik, surum.kirlilik, 'mg'], [AD.partikul, surum.partikul, 'µm'], ...(kapasite ? [[c('Hedef parça', 'Target parts', 'Zielmenge Teile'), surum.hedef], [c('Yıkanan parça', 'Parts washed', 'Gereinigte Teile'), surum.yikanan], [c('Hedefe oran', 'Share of target', 'Zielerreichung'), oran === null ? '' : `${n(oran, 0)} %`, '', true]] : [])]);
  const kurulum = satirlar([...({
    Kabin: [[c('Sepet frekansı', 'Basket drive frequency', 'Frequenz Korbantrieb'), surum.sepetHz, 'Hz'], [c('Sepet devri', 'Basket speed', 'Korbdrehzahl'), surum.sepetDevir, c('dev/dk', 'rpm', 'U/min')], [c('Püskürtme basıncı', 'Spray pressure', 'Spritzdruck'), surum.basinc, 'bar']],
    Tambur: [[c('Tambur frekansı', 'Drum drive frequency', 'Frequenz Trommelantrieb'), surum.tamburHz, 'Hz'], [c('Tambur devri', 'Drum speed', 'Trommeldrehzahl'), surum.tamburDevir, c('dev/dk', 'rpm', 'U/min')], [c('Vibrasyon süresi', 'Vibration time', 'Vibrationszeit'), surum.vibrasyon, 's'], [c('Yükleme', 'Feed rate', 'Beschickung'), surum.kgSaat, 'kg/h']],
    'Konveyör': [[c('Bant frekansı', 'Belt drive frequency', 'Frequenz Bandantrieb'), surum.tamburHz, 'Hz'], [c('Bant hızı', 'Belt speed', 'Bandgeschwindigkeit'), surum.bantHiz, c('m/dk', 'm/min', 'm/min')], [c('Yükleme', 'Feed rate', 'Beschickung'), surum.kgSaat, 'kg/h']]
  }[makine] || []),
    ...(dolu(surum.kurutmaSicaklik) || dolu(surum.kurutmaSure) ? [[c('Kurutma tipi', 'Drying type', 'Trocknungsart'), cevir(KURUTMA, surum.kurutmaTipi || 'normal'), '', true]] : []), [c('Kurutma sıcaklığı', 'Drying temperature', 'Trocknungstemperatur'), surum.kurutmaSicaklik, '°C'], [c('Kurutma süresi', 'Drying time', 'Trocknungszeit'), surum.kurutmaSure, c('dk', 'min', 'min')]]);
  const l = surumler(test);
  // Önce ve sonra yan yana: çiftler başta, eşi olmayanlar ve etiketsizler ardından
  const [once, sonra] = ['once', 'sonra'].map((a) => fotolar.filter((f) => f.asama === a));
  const cift = once.slice(0, sonra.length).flatMap((f, i) => [f, sonra[i]]);
  const sirali = [...cift, ...fotolar.filter((f) => !cift.includes(f))];
  return {
    baslik: c('Yıkama Testi Raporu', 'Washing Test Report', 'Reinigungstest-Bericht'), tarih: tarih(surum.tarih),
    altlik: c('Sonuçlar, bu testte yıkanan parçalar ve yazılı ayarlar için geçerlidir.', 'Results apply to the parts washed in this test with the settings stated.', 'Die Ergebnisse gelten für die in diesem Test gereinigten Teile und die genannten Einstellungen.'),
    bolumler: [
      { tur: 'ozet', degerler: [{ ad: c('Sonuç', 'Result', 'Ergebnis'), deger: surum.sonuc ? cevir(SONUC, surum.sonuc) : c('Girilmedi', 'Not entered', 'Nicht eingetragen'), birim: '' }], alt: '', renk: RENK[surum.sonuc] || ['#3f4550', '#f1f3f6'] },
      { tur: 'bilgi', baslik: c('Test', 'Test', 'Test'), satirlar: [[c('Firma', 'Company', 'Firma'), test.firma], [c('Makine', 'Machine', 'Maschine'), test.model], [c('Makine tipi', 'Machine type', 'Maschinentyp'), cevir(MAKINE, test.makineTipi)], [c('Test tipi', 'Test type', 'Testart'), cevir(TEST, test.testTipi)], [c('Test tarihi', 'Test date', 'Testdatum'), tarih(surum.tarih)], [c('Deneme', 'Trial', 'Versuch'), `V${surum.no}`]] },
      ...(parca.length ? [{ tur: 'bilgi', baslik: c('Parça ve kir', 'Part and contamination', 'Teil und Verschmutzung'), satirlar: parca }] : []),
      ...(sonuclar.length ? [{ tur: 'bilgi', baslik: c('Ölçümler', 'Measurements', 'Messwerte'), satirlar: sonuclar }] : []),
      ...(tanklar.length ? [{ tur: 'tablo', baslik: c('Tanklar', 'Tanks', 'Tanks'), basliklar: [c('Kimyasal', 'Chemical', 'Chemikalie'), '°C', c('Hacim (L)', 'Volume (L)', 'Volumen (L)'), c('Oran (%)', 'Conc. (%)', 'Konz. (%)'), c('Kimyasal (L)', 'Chemical (L)', 'Chemie (L)'), c('Su', 'Water', 'Wasser'), c('Süre (dk)', 'Time (min)', 'Zeit (min)')], satirlar: tanklar.map((t, i) => { const k = karisim(t); return [`${i + 1}. ${t.kimyasal || '–'}`, yaz(t.sicaklik), yaz(t.hacim), yaz(t.oran), k ? n(k.kimyasal, 2, true) : '–', cevir(SU, t.su || 'sebeke'), yaz(dolu(t.sure) ? t.sure : sureHesap(t, surum))]; }) }] : []),
      ...(kurulum.length ? [{ tur: 'bilgi', baslik: c('Makine ve kurutma', 'Machine and drying', 'Maschine und Trocknung'), satirlar: kurulum }] : []),
      ...(not.trim() ? [{ tur: 'not', baslik: c('Notlar', 'Remarks', 'Bemerkungen'), satirlar: not.trim().split('\n'), koyu: true }] : []),
      ...(hepsi && l.length > 1 ? [{ tur: 'tablo', baslik: c('Bütün denemeler', 'All trials', 'Alle Versuche'), basliklar: [c('Deneme', 'Trial', 'Versuch'), c('Sonuç', 'Result', 'Ergebnis'), c('Göz kontrolü', 'Visual inspection', 'Sichtprüfung'), `${c('Mürekkep', 'Test ink', 'Testtinte')} (mN/m)`],
        satirlar: l.map((s) => [`V${s.no} · ${tarih(s.tarih)}`, s.sonuc ? cevir(SONUC, s.sonuc) : '–', hepsiCevir(KUSUR, s.kusur) || '–', yaz(s.murekkep)]), kalin: l.findIndex((s) => s.id === surum.id) }] : []),
      ...(fotolar.length ? [{ tur: 'foto', baslik: c('Fotoğraflar', 'Photos', 'Fotos'), resimler: sirali, yazilar: sirali.map((f) => ({ once: c('Yıkamadan önce', 'Before washing', 'Vor der Reinigung'), sonra: c('Yıkamadan sonra', 'After washing', 'Nach der Reinigung') }[f.asama] || '')) }] : [])
    ]
  };
}
