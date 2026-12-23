# DolfinProg

Günlük işleri kolaylaştıran küçük uygulamaların tek adresi (PWA): **https://thevanerr.github.io/DolfinProg/**
Uygulamalar soldaki çubuktadır. İlk uygulama **Yıkama Testi**'dir.

## Yıkama Testi

- **Yeni test:** firma, makine modeli, makine ve test tipi, tank sayısı.
- Her testin sürümleri vardır (V1, V2…). **Yeni sürüm** ayarları kopyalar, sonucu boş bırakır.
- Yazdığınız kutudan çıkınca kaydedilir, ayrıca Kaydet'e basılmaz.
- **Sonuç:** uygun / kısmen / uygun değil, mürekkep testi, kalan kir, en büyük partikül, notlar.
- **Fotoğraf, PDF, video:** düğmeyle, sürükleyerek ya da yapıştırarak; dosya başına en çok 100 MB.
- **Excel:** bütün testler ya da tek test.

**Test modu:** soldaki düğme ya da https://thevanerr.github.io/DolfinProg/?test. Ayrı veritabanıyla açılır, gerçek kayıtlara ve internete bir şey yazmaz.

## Nasıl çalışır

```
Uygulama (GitHub Pages) → Kapı (Google Apps Script) → Git    gizli DolfinProg-veri deposu: kayıtlar, küçük resimler
                                                    → Drive  "DolfinProg" klasörü: orijinal dosyalar, Haftalık Aktarım
```

- **Giriş:** tanımlı Gmail adresine gelen 6 haneli kodla. Başkalarını **Kişiler**'den yönetici ekler.
- **Haftalık aktarım:** her cuma 17:00-18:00 arasında bütün kayıtlar Drive'a Excel ve yedek (JSON) olarak yazılır. Elle: durum düğmesi → **Drive aktarımı → Şimdi aktar**.
- **İnternet yokken** kayıtlar cihazda bekler, bağlantı gelince gider.

Kurulum ve sorunlar: [kapi/KURULUM.md](kapi/KURULUM.md)

## Geliştirme

Derleme ve paket yoktur, Node.js yeter.

| İş | Komut |
|---|---|
| Testler | `node --test` |
| Yayınla | `node araclar/yayinla.js "ne değişti"` |
| Kapıyı kur ya da güncelle | `node araclar/kur.js` |

Yeni uygulama: `js/uygulamalar.js`'e bir satır, kendi ekran dosyası, `sw.js` listesine dosya adı. Haftalık Excel'e girecekse `js/tablo.js` > `tablolar_`, ardından kapı güncellenir.
