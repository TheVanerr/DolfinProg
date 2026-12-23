# DolfinProg

Günlük işleri kolaylaştıran küçük uygulamaların tek adresi (PWA): **https://thevanerr.github.io/DolfinProg/**
Uygulamalar soldaki çubuktadır. **Yıkama Testi** kayıt tutar; **Pompa Hesabı**, **Hava Bıçağı**, **Kapak Pnömatik** ve **Isıtma ve Enerji** kayıtsız hesap sayfalarıdır.

## Yıkama Testi

- **Yeni test:** firma, makine modeli, makine ve test tipi, tank sayısı. Makine tipi modelden seçilir (VDL tambur, KNV konveyör, LYM, RTS, KBN kabin) ve formu belirler.
- Her testin sürümleri vardır (V1, V2…). **Yeni sürüm** parçayı ve ayarları kopyalar, sonucu boş bırakır. Sayfanın üstünde önceki sürüme göre ne değiştiği yazar; **Karşılaştır** bütün sürümleri yan yana gösterir.
- **Parça ve kir** girilince geçmişteki benzer testler çıkar; **Ayarlarını al** o testin tank, makine ve kurutma ayarlarını getirir.
- Yazdığınız kutudan çıkınca kaydedilir, ayrıca Kaydet'e basılmaz.
- **Sonuç:** gözle kontrol ve mürekkep testi girilince uygun / kısmen / uygun değil önerilir, karar sizindir. Kusur varsa **Sonraki denemede** ne denenebileceği yazar. Kurallar: `js/yikamabilgi.js`.
- **Fotoğraf, PDF, video:** düğmeyle, sürükleyerek ya da yapıştırarak; dosya başına en çok 100 MB. Yıkamadan önce ve sonra etiketli fotoğraflar raporda yan yana çıkar.
- **PDF rapor:** açık sürümün müşteri raporu, Türkçe, İngilizce, Almanca. Fotoğraflar ve öteki sürümler seçilir. Testin notu kendiliğinden girmez; rapora yazılan not çevrilmez.
- **Excel:** bütün testler ya da tek test.

## Hesap sayfaları

- Sayfa doğrudan hesapla açılır, sonuç yazarken değişir. Hiçbir şey kaydedilmez: girilenler yalnız açık sekmede durur, **Sıfırla** örnek değerlere döner.
- **PDF rapor:** Türkçe, İngilizce, Almanca ya da üç dil tek dosyada. Ad ve not eklenebilir. İnternetsiz de çalışır.
- Hesaplar kuramsaldır; gerçek makinede ölçümle karşılaştırılmadı.

### Pompa Hesabı

Tank, emiş, pompa, basma borusu, kollektör ve nozzle girilir; nozzle'daki basınç yazarken hesaplanır.

- **Pompalar:** Lowara CEA, CA, CO, e-SH, e-NSC ve Goulds NPE, 50 Hz katalog eğrileri (`js/pompaveri.js`, kaynaklarıyla). Listede olmayan pompanın eğrisi elle yazılır.
- **Bu hatta hangi pompa?** hedef basıncı tutan pompaları küçük motordan büyüğe sıralar.
- Formüller ve kabuller: `js/pompahesap.js` başında.

### Hava Bıçağı

Blower, boru ve ağız ölçüsünden ağızdaki ve parçadaki hava hızı; ya da istenen hız için gereken blower. Formüller ve kaynaklar: `js/havahesap.js` başında.

### Kapak Pnömatik

KBN kapağının ağırlığı, silindirleri, süreleri ve hortumundan regülatör basıncı (bar) ile kompresör debisi (m³/dk; hava tanksız ve tanklı). Formüller ve kabuller: `js/kapakhesap.js` başında.

### Isıtma ve Enerji

Tank, yalıtım, kabin, parça ve çalışma süresinden rezistans gücü, ısınma süresi, günlük elektrik ve maliyet. Formüller, kaynaklar ve kabuller: `js/isihesap.js` başında.

## Test modu

Soldaki düğme ya da https://thevanerr.github.io/DolfinProg/?test. Ayrı veritabanıyla açılır, gerçek kayıtlara ve internete bir şey yazmaz.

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

Yeni uygulama: `js/uygulamalar.js`'e bir satır, kendi ekran dosyası, `sw.js` listesine dosya adı. Kayıtsız hesap sayfasında satıra `hesap: true` yazılır, rapor içeriği `js/rapor<ad>.js`'tedir. Kayıtlı uygulama Excel'e girecekse `js/tablo.js` > `tablolar_`, ardından kapı güncellenir.

Rapordaki yazı tipi Inter'dir (SIL OFL): [lisans/Inter-OFL.txt](lisans/Inter-OFL.txt).
