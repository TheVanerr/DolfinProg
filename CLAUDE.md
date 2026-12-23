# DolfinProg: çalışma notları

Çalışma dili Türkçe. Kullanım ve komutlar: [README.md](README.md). Kapı: [kapi/KURULUM.md](kapi/KURULUM.md).

- Bu depo HERKESE AÇIKTIR: müşteri adı, test verisi, fotoğraf, e-posta, anahtar eklenmez. Veri gizli `TheVanerr/DolfinProg-veri` deposunda ve Drive'dadır.
- Altyapı (`kapi/Kod.gs`, `js/depo.js`, `js/kapi.js`, `js/yerel.js`, `js/cekirdek.js`, `js/giris.js`) DolfinProje'den alınmıştır; orada düzeltilen bir hata burada da olabilir.
- Kayıt kalıbı ve kuralları `js/cekirdek.js` başında, yıkama alanları `js/yikamaveri.js` başında yazılıdır. Var olan kaydın alanı yalnız `alanYaz` ile değişir, kayıt silinmez (`silindi: true`).
- Birleştirme kuralı iki yerdedir: `js/cekirdek.js` > `birlestir`, `kapi/Kod.gs` > `birlestir_`. Test ikisini karşılaştırır.
- Hesap sayfaları (`js/pompahesap.js`, `js/havahesap.js`, `js/kapakhesap.js`, `js/isihesap.js`) kayıt tutmaz (kullanıcı kararı); girdiler yalnız `sessionStorage`'dadır. Rapor ve uyarı metni üç dilde (TR, EN, DE) yazılır, `test/rapor.test.js` eksik çeviriyi yakalar. Yıkama testinin iç notu müşteri raporuna kendiliğinden konmaz. Pompa eğrisi `js/pompaveri.js`'e kataloğu ve sayfası yazılmadan eklenmez.
- `js/tablo.js` kapıda da çalışır (Tablo.gs): ES2019, import yok. Değişince `node araclar/kur.js`.
- Yıkama önerileri (`js/yikamabilgi.js` > `KURALLAR`) yalnız kullanıcının denediği şeylerdir; tahminle kural eklenmez.
- Kullanıcı metni yalnız `textContent` ile yazılır (`h()`); `innerHTML` ve dış betik yok (CSP engeller).
- Görünüm kırmızı beyazdır (kullanıcı kararı).
- Drive izni `drive.file`'dır. Yeni Apps Script projesi açılmaz: yenisi eskisinin dosyalarını göremez.
