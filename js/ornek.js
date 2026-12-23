/* Test modunun örnek kayıtları: hepsi uydurmadır, bu depo herkese açıktır */
import { surumEkle, sonSurum, yeniTest } from './yikamaveri.js';

export function ornekKayitlar() {
  const a = yeniTest({ firma: 'Örnek Otomotiv', model: 'KBN 1B 1500', makineTipi: 'Kabin', testTipi: 'Yıkama Kalitesi', tankSayisi: 2 });
  Object.assign(sonSurum(a), {
    tarih: '2026-01-12T10:20', tanklar: [{ kimyasal: 'Örnek Deterjan 100', sicaklik: '60', hacim: '450', oran: '2', su: 'sebeke', sure: '8' }, { kimyasal: 'Pas önleyici', sicaklik: '50', hacim: '450', oran: '0.5', su: 'aritilmis', sure: '3' }],
    parcaAd: 'Bağlantı braketi', parcaMalzeme: 'celik', parcaGram: '320', parcaDelik: 'evet', kir: 'yag,talas', sinirMurekkep: '38', kusur: 'yag', basinc: '4',
    kurutmaSicaklik: '90', kurutmaSure: '10', kurutmaTipi: 'hava', sepetHz: '30', sepetDevir: '4', sonuc: 'degil', murekkep: '34', kirlilik: '6.2', partikul: '900', notlar: 'Kör deliklerde yağ kaldı. Süre ve oran artırılacak.'
  });
  Object.assign(surumEkle(a, sonSurum(a)), { tarih: '2026-01-12T14:05', sonuc: 'uygun', kusur: 'yok', murekkep: '40', kirlilik: '1.8', partikul: '450', notlar: 'Oran %3 yapıldı, sonuç temiz.' });
  sonSurum(a).tanklar[0].oran = '3';
  const b = yeniTest({ firma: 'Deneme Civata', model: 'VDL 40 3500 2B', makineTipi: 'Tambur', testTipi: 'Kapasitif', tankSayisi: 2 });
  Object.assign(sonSurum(b), {
    tarih: '2026-02-03T09:30', tanklar: [{ kimyasal: 'Örnek Deterjan 200', sicaklik: '70', hacim: '600', oran: '1.5', su: 'sebeke', sure: '' }, { kimyasal: 'Durulama', sicaklik: '60', hacim: '600', oran: '0.5', su: 'aritilmis', sure: '' }],
    parcaAd: 'M8 cıvata', parcaMalzeme: 'celik', parcaGram: '18', kir: 'yag', kusur: 'kurumadi', vibrasyon: '3', kgSaat: '700',
    kurutmaSicaklik: '120', kurutmaSure: '15', kurutmaTipi: 'hava', tamburHz: '25', tamburDevir: '2.3', hedef: '40000', yikanan: '41200', sonuc: 'kismen', notlar: 'Hedef tutuyor, kurutma sınırda.'
  });
  return [a, b];
}
